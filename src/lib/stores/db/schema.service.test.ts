import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { collection, doc, setDoc, type Firestore } from "firebase/firestore";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { SchemaStore } from './schema.service';
import { setupTestEnvironment } from "../../../tests/firebase.setup";
import type { Properties } from '../../packages/firecms_core/types/properties.simple';
import { DocumentStore } from './document.service';
import type { Collection } from '../../models/schema.type';
import { blogs, schemeRoot } from '../../../tests/seed.data';
import { firstValueFrom, type Subscription } from 'rxjs';
import { getCurrentValue } from '../../utils/rx.helper';

describe('schema store CRUD firebase tests', () => {
    let testEnv: RulesTestEnvironment | null;
    let store: DocumentStore<Collection>;
    let scheme: SchemaStore;
    let listener: Subscription;

    beforeEach(async () => {
        testEnv = await setupTestEnvironment('fl-cms-test');
        if (testEnv) {
            const context = testEnv.unauthenticatedContext();
            const firestore = context.firestore() as unknown as Firestore;
    
            const schema = collection(firestore, '__schema');
            await setDoc(doc(schema, schemeRoot.id), schemeRoot);

            store = new DocumentStore<Collection>(firestore, '__schema');
        } 
        scheme = new SchemaStore(store);
        // keeps the Firestore listener open, so that getCurrentValue() sees the latest documents
        listener = scheme.collections$.subscribe();
    });

    afterEach(async () => {
        listener?.unsubscribe();

        await testEnv?.clearFirestore();
        await testEnv?.cleanup()
    });

    it('should prevent timeouts by warming up firestore for very first test', async () => {
        const invalid = await firstValueFrom(scheme.getCollectionFromSchemaPath('invalid'));
        expect(invalid).toBeFalsy();
    });

    describe('reading', () => {
        const posts = blogs.subcollections![1]!;
        const comments = posts.subcollections![0]!;
        const replies = comments.subcollections![0]!;

        beforeEach(async () => {
            await store.setDocument(structuredClone(blogs), false);
        });

        it.each([blogs, posts, comments, replies])('returns $path by its schema path', async (expected) => {
            const result = await firstValueFrom(scheme.getCollectionFromSchemaPath(...expected.path.split('/')));

            expect(result).toEqual(expected);
        });

        it.each([
            ['blogs', blogs],
            ['blogs/b1/posts', posts],
            ['blogs/b1/posts/p1/comments', comments],
            ['blogs/b1/posts/p1/comments/c1/replies', replies],
        ])('resolves the full path %s', async (fullPath, expected) => {
            expect(await scheme.getCollectionAsync(fullPath)).toEqual(expected);
        });
    });

    describe('removing', () => {
        const get = (path: string) => firstValueFrom(scheme.getCollectionFromSchemaPath(...path.split('/')));

        beforeEach(async () => {
            await store.setDocument(structuredClone(blogs), false);
        });

        it.each([
            'blogs',
            'blogs/posts',
            'blogs/posts/comments',
            'blogs/posts/comments/replies',
        ])('removes %s', async (path) => {
            await scheme.removeCollections(path);

            expect(await get(path)).toBeFalsy();
        });

        it('keeps the parent of a removed subcollection', async () => {
            const posts = blogs.subcollections![1]!;
            const comments = posts.subcollections![0]!;

            await scheme.removeCollections('blogs/posts/comments/replies');

            expect(await get('blogs/posts/comments')).toEqual({ ...comments, subcollections: [] });
        });

        it('keeps the siblings of a removed subcollection', async () => {
            const authors = blogs.subcollections![0]!;

            await scheme.removeCollections('blogs/posts');

            expect((await get('blogs'))?.subcollections).toEqual([authors]);
        });
    });

    describe('creating', () => {
        const get = (path: string) => firstValueFrom(scheme.getCollectionFromSchemaPath(...path.split('/')));

        it('creates a root collection', async () => {
            await scheme.createCollections('users');

            expect((await get('users'))?.path).toBe('users');
        });

        it.each([
            'blogs',
            'blogs/posts',
            'blogs/posts/comments',
            'blogs/posts/comments/replies',
        ])('creates %s as part of a nested path', async (path) => {
            await scheme.createCollections('blogs/posts/comments/replies');

            expect((await get(path))?.path).toBe(path);
        });

        it('adds a second subcollection next to an existing one', async () => {
            await scheme.createCollections('blogs/posts');

            await scheme.createCollections('blogs/authors');

            const subcollections = (await get('blogs'))?.subcollections;
            expect(subcollections?.map((c) => c.path)).toEqual(['blogs/posts', 'blogs/authors']);
        });
    });

    it('should update properties without override', async () => {
        await scheme.createCollections('blogs');
        const [blogExt] = getCurrentValue(scheme.collections$);
        
        // act
        await scheme.updateProperties({ ...blogExt!, properties: { postCount: { dataType: 'number' } } }, false);
        await scheme.createCollections('blogs/posts/comments');

        // assert
        const blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        expect(blog?.path).equals('blogs', 'blogs should not be removed');
        expect((<Properties>blog?.properties)?.postCount?.dataType).equals('number');

        const post = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts'));
        expect(post?.path).equals('blogs/posts');
        
        const comment = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts', 'comments'));
        expect(comment?.path).equals('blogs/posts/comments');
    });

    it('should update properties on level 1 twice', async () => {
        await scheme.createCollections('blogs/posts');
        const [blogExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...blogExt!, properties: { postCount: { dataType: 'number' } } }, false);

        // assert #1
        let blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        expect(blog?.id).equals('blogs', 'blogs should still exist');
        expect(blog?.subcollections?.find(c => c.id === 'posts')).toBeTruthy();
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...blog!, properties: { launchedAt: { dataType: 'date' } } }, false);
        
        // assert #2
        blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        expect(blog?.id).equals('blogs', 'blogs should still exist');
        expect(blog?.subcollections?.find(c => c.id === 'posts')).toBeTruthy();
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');
        expect((<Properties>blog?.properties).launchedAt?.dataType).equals('date');
    });

    it('should update properties on level 2 twice', async () => {
        await scheme.createCollections('blogs/posts/comments');
        let [blogExt, postExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...blogExt!, properties: { postCount: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...postExt!, properties: { publishedAt: { dataType: 'date' } } }, false);
        
        // assert #1
        let blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        let post = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts'));
        expect(post?.id).equals('posts', 'posts should still exist');
        expect(post?.subcollections?.find(c => c.id === 'comments')).toBeTruthy();
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');
        expect((<Properties>post?.properties).publishedAt?.dataType).equals('date');

        [blogExt, postExt] = getCurrentValue(scheme.collections$);

        // act #2
        await scheme.updateProperties({ ...blogExt!, properties: { description: { dataType: 'string' } } }, false);
        await scheme.updateProperties({ ...postExt!, properties: { description: { dataType: 'string' } } }, false);
        
        // assert #2
        blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        post = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts'));
        expect(post?.id).equals('posts', 'posts should still exist');
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');
        expect((<Properties>blog?.properties).description?.dataType).equals('string');
        expect((<Properties>post?.properties).publishedAt?.dataType).equals('date');
        expect((<Properties>post?.properties).description?.dataType).equals('string');
    });

    it('should update nested properties on level 3', async () => {
        await scheme.createCollections('blogs/posts/comments');
        const [blogExt, postExt, commentExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...blogExt!, properties: { postCount: { dataType: 'number' } } }, false);

        // assert #2
        const blog = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs'));
        expect(blog?.id).equals('blogs', 'blogs should still exist');
        expect(blog?.subcollections?.find(c => c.id === 'posts')).toBeTruthy();
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...postExt!, properties: { publishedAt: { dataType: 'date' } } }, false);
        
        // assert #2
        const post = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts'));
        expect(post?.id).equals('posts', 'posts should still exist');
        expect(post?.subcollections?.find(c => c.id === 'comments')).toBeTruthy();
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');
        expect((<Properties>post?.properties).publishedAt?.dataType).equals('date');

        // act #3
        await scheme.updateProperties({ ...commentExt!, properties: { text: { dataType: 'string' } } }, false);
        
        // assert #3
        const docs = getCurrentValue(store.documents$);
        expect(docs.find(d => d.id === 'blogs')).toBeTruthy();
        expect(docs.find(d => d.id === 'posts')).toBeFalsy();
        expect(docs.find(d => d.id === 'comments')).toBeFalsy();

        const comment = await firstValueFrom(scheme.getCollectionFromSchemaPath('blogs', 'posts', 'comments'));
        expect(comment?.id).equals('comments', 'comments should still exist');
        expect((<Properties>blog?.properties).postCount?.dataType).equals('number');
        expect((<Properties>post?.properties).publishedAt?.dataType).equals('date');
        expect((<Properties>comment?.properties).text?.dataType).equals('string');
    });
});
