import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { collection, doc, setDoc, type Firestore } from "firebase/firestore";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { SchemaStore } from './schema.service';
import { setupTestEnvironment } from "../../../tests/firebase.setup";
import type { Properties } from '../../packages/firecms_core/types/properties.simple';
import { DocumentStore } from './document.service';
import type { Collection } from '../../models/schema.type';
import { blogs, schemeNestedSub, schemeRoot, schemeSub } from '../../../tests/seed.data';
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

    it('should get node from collection or subcollection', async () => {
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('root'))).toEqual(schemeRoot);    
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('root', 'sub1'))).toEqual(schemeSub);    
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('root', 'sub1', 'sub11'))).toEqual(schemeNestedSub);    
    });

    it('should remove initial collection and subcollections', async () => {
        // act #1
        await scheme.removeCollections('root/sub1/sub11');
        let init = await firstValueFrom(scheme.getCollectionFromSchemaPath('root'));
        let sub1 = await firstValueFrom(scheme.getCollectionFromSchemaPath('root', 'sub1'));
        const sub11 = await firstValueFrom(scheme.getCollectionFromSchemaPath('root', 'sub1', 'sub11'));

        // assert #1
        expect(init?.id).equals('root');
        expect(sub1?.id).equals('sub1');
        expect(sub11).toBeFalsy();

        // act #2
        await scheme.removeCollections('root/sub1');
        init = await firstValueFrom(scheme.getCollectionFromSchemaPath('root'));
        sub1 = await firstValueFrom(scheme.getCollectionFromSchemaPath('root', 'sub1'));

        // assert #2
        expect(init?.id).equals('root');
        expect(sub1).toBeFalsy();
    });

    it('should create collections with subcollections', async () => {
        // act #1
        await scheme.createCollections('single');
        const single = await firstValueFrom(scheme.getCollectionFromSchemaPath('single'));

        // assert #1
        expect(single?.id).equals('single');

        // act #2
        await scheme.createCollections('foo/bar/baz');
        await scheme.createCollections('foo/baz');
        let foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        let foobar = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar'));
        let foobarbaz = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar', 'baz'));
        let foobaz = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'baz'));
        
        // assert #2
        expect(foo?.path).equals('foo');
        expect(foobar?.path).equals('foo/bar');
        expect(foobarbaz?.path).equals('foo/bar/baz');
        expect(foobaz?.path).equals('foo/baz');

        // act #3
        foo = await firstValueFrom(scheme.getCollectionFromFullPath('foo'));
        foobar = await firstValueFrom(scheme.getCollectionFromFullPath('foo/1/bar'));
        foobarbaz = await firstValueFrom(scheme.getCollectionFromFullPath('foo/2/bar/3/baz'));
        foobaz = await firstValueFrom(scheme.getCollectionFromFullPath('foo/1/baz'));

        // assert #3
        expect(foo?.id).equals('foo');
        expect(foobar?.id).equals('bar');
        expect(foobarbaz?.id).equals('baz');
        expect(foobaz?.id).equals('baz');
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
        await scheme.createCollections('foo');
        const [fooExt] = getCurrentValue(scheme.collections$);
        
        // act
        await scheme.updateProperties({ ...fooExt!, properties: { num: { dataType: 'number' } } }, false);
        await scheme.createCollections('foo/bar/baz');

        // assert
        const foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        expect(foo?.path).equals('foo', 'foo should not be removed');
        expect((<Properties>foo?.properties)?.num?.dataType).equals('number');

        const bar = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar'));
        expect(bar?.path).equals('foo/bar');
        
        const baz = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar', 'baz'));
        expect(baz?.path).equals('foo/bar/baz');
    });

    it('should update properties on level 1 twice', async () => {
        await scheme.createCollections('foo/bar');
        const [fooExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...fooExt!, properties: { foo: { dataType: 'number' } } }, false);

        // assert #1
        let foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        expect(foo?.id).equals('foo', 'foo should still exist');
        expect(foo?.subcollections?.find(c => c.id === 'bar')).toBeTruthy();
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...foo!, properties: { bar: { dataType: 'date' } } }, false);
        
        // assert #2
        foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        expect(foo?.id).equals('foo', 'foo should still exist');
        expect(foo?.subcollections?.find(c => c.id === 'bar')).toBeTruthy();
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');
        expect((<Properties>foo?.properties).bar?.dataType).equals('date');
    });

    it('should update properties on level 2 twice', async () => {
        await scheme.createCollections('foo/bar/baz');
        let [fooExt, barExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...fooExt!, properties: { foo: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...barExt!, properties: { bar: { dataType: 'date' } } }, false);
        
        // assert #1
        let foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        let bar = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar'));
        expect(bar?.id).equals('bar', 'bar should still exist');
        expect(bar?.subcollections?.find(c => c.id === 'baz')).toBeTruthy();
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');
        expect((<Properties>bar?.properties).bar?.dataType).equals('date');

        [fooExt, barExt] = getCurrentValue(scheme.collections$);

        // act #2
        await scheme.updateProperties({ ...fooExt!, properties: { baz: { dataType: 'string' } } }, false);
        await scheme.updateProperties({ ...barExt!, properties: { baz: { dataType: 'string' } } }, false);
        
        // assert #2
        foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        bar = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar'));
        expect(bar?.id).equals('bar', 'bar should still exist');
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');
        expect((<Properties>foo?.properties).baz?.dataType).equals('string');
        expect((<Properties>bar?.properties).bar?.dataType).equals('date');
        expect((<Properties>bar?.properties).baz?.dataType).equals('string');
    });

    it('should update nested properties on level 3', async () => {
        await scheme.createCollections('foo/bar/baz');
        const [fooExt, barExt, bazExt] = getCurrentValue(scheme.collections$);

        // act #1
        await scheme.updateProperties({ ...fooExt!, properties: { foo: { dataType: 'number' } } }, false);

        // assert #2
        const foo = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo'));
        expect(foo?.id).equals('foo', 'foo should still exist');
        expect(foo?.subcollections?.find(c => c.id === 'bar')).toBeTruthy();
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...barExt!, properties: { bar: { dataType: 'date' } } }, false);
        
        // assert #2
        const bar = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar'));
        expect(bar?.id).equals('bar', 'bar should still exist');
        expect(bar?.subcollections?.find(c => c.id === 'baz')).toBeTruthy();
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');
        expect((<Properties>bar?.properties).bar?.dataType).equals('date');

        // act #3
        await scheme.updateProperties({ ...bazExt!, properties: { baz: { dataType: 'string' } } }, false);
        
        // assert #3
        const docs = getCurrentValue(store.documents$);
        expect(docs.find(d => d.id === 'foo')).toBeTruthy();
        expect(docs.find(d => d.id === 'bar')).toBeFalsy();
        expect(docs.find(d => d.id === 'baz')).toBeFalsy();

        const baz = await firstValueFrom(scheme.getCollectionFromSchemaPath('foo', 'bar', 'baz'));
        expect(baz?.id).equals('baz', 'baz should still exist');
        expect((<Properties>foo?.properties).foo?.dataType).equals('number');
        expect((<Properties>bar?.properties).bar?.dataType).equals('date');
        expect((<Properties>baz?.properties).baz?.dataType).equals('string');
    });
});
