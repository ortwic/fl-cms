import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { collection, doc, getDocFromServer, setDoc, type Firestore } from "firebase/firestore";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { SchemaStore } from './schema.service';
import { setupTestEnvironment } from "../../../tests/firebase.setup";
import type { Properties } from '../../packages/firecms_core/types/properties.simple';
import { DocumentStore } from './document.service';
import type { Collection } from '../../models/schema.type';
import { comments, posts, websites } from '../../../tests/seed.data';
import { filter, firstValueFrom, type Subscription } from 'rxjs';
import { getCurrentValue } from '../../utils/rx.helper';

describe('schema store CRUD firebase tests', () => {
    let testEnv: RulesTestEnvironment;
    let store: DocumentStore<Collection>;
    let scheme: SchemaStore;
    let listener: Subscription;

    // the first request to the emulator can take longer than the test timeout
    beforeAll(async () => {
        const env = await setupTestEnvironment('fl-cms-test-schema');
        const firestore = env.unauthenticatedContext().firestore() as unknown as Firestore;
        await getDocFromServer(doc(firestore, '__schema', 'warmup'));
        await env.cleanup();
    }, 15_000);

    beforeEach(async () => {
        testEnv = await setupTestEnvironment('fl-cms-test-schema');
        await testEnv.clearFirestore();

        const context = testEnv.unauthenticatedContext();
        const firestore = context.firestore() as unknown as Firestore;

        const schema = collection(firestore, '__schema');
        await setDoc(doc(schema, websites.id), websites);

        store = new DocumentStore<Collection>(firestore, '__schema');
        scheme = new SchemaStore(store);
        // keeps the Firestore listener open, so that getCurrentValue() sees the latest documents
        listener = scheme.collections$.subscribe();
    });

    afterEach(async () => {
        listener?.unsubscribe();

        await testEnv?.clearFirestore();
        await testEnv?.cleanup()
    });

    it('should return nothing for an unknown collection', async () => {
        const invalid = await firstValueFrom(scheme.getCollectionFromSchemaPath('invalid'));
        expect(invalid).toBeFalsy();
    });

    it('should return null from getCollectionAsync without a path', async () => {
        expect(await scheme.getCollectionAsync()).toBeNull();
    });

    it('should return null from getCollectionFromFullPath without a path', async () => {
        expect(await firstValueFrom(scheme.getCollectionFromFullPath(''))).toBeNull();
    });

    it('should get node from collection or subcollection', async () => {
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'))).toEqual(websites);    
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('websites', 'posts'))).toEqual(posts);    
        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('websites', 'posts', 'comments'))).toEqual(comments);    
    });

    it('should provide path, pathSegments and parent for all collections', async () => {
        // the listener has not delivered the seeded documents yet, the stream starts with an empty list
        const collections = await firstValueFrom(scheme.collections$.pipe(filter((c) => c.length > 0)));

        expect(collections.map((c) => c.path)).toEqual([
            'websites',
            'websites/authors',
            'websites/posts',
            'websites/posts/comments',
            'websites/posts/comments/replies',
        ]);
        expect(collections.map((c) => c.pathSegments)).toEqual([
            ['websites'],
            ['websites', 'authors'],
            ['websites', 'posts'],
            ['websites', 'posts', 'comments'],
            ['websites', 'posts', 'comments', 'replies'],
        ]);
        expect(collections.map((c) => c.parent?.path)).toEqual([
            undefined,
            'websites',
            'websites',
            'websites/posts',
            'websites/posts/comments',
        ]);
    });

    it('should sort collections by path', async () => {
        await scheme.createCollections('shops/products');

        const collections = getCurrentValue(scheme.collections$);

        expect(collections.map((c) => c.path).slice(0, 3)).toEqual(['shops', 'shops/products', 'websites']);
    });

    it('should remove initial collection and subcollections', async () => {
        // act #1
        await scheme.removeCollections('websites/posts/comments');
        let website = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'));
        let post = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites', 'posts'));
        const comment = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites', 'posts', 'comments'));

        // assert #1
        expect(website?.id).equals('websites');
        expect(post?.id).equals('posts');
        expect(comment).toBeFalsy();

        // act #2
        await scheme.removeCollections('websites/posts');
        website = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'));
        post = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites', 'posts'));

        // assert #2
        expect(website?.id).equals('websites');
        expect(post).toBeFalsy();
    });

    it('should remove a root collection', async () => {
        await scheme.removeCollections('websites');

        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'))).toBeFalsy();
    });

    it('should keep sibling subcollections when removing a subcollection', async () => {
        await scheme.removeCollections('websites/posts');

        const website = await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'));
        expect(website?.subcollections?.map((c) => c.id)).toEqual(['authors']);
    });

    it('should not change anything when removing an unknown subcollection', async () => {
        await scheme.removeCollections('websites/unknown');

        expect(await firstValueFrom(scheme.getCollectionFromSchemaPath('websites'))).toEqual(websites);
    });

    it('should create collections with subcollections', async () => {
        // act #1
        await scheme.createCollections('events');
        const event = await firstValueFrom(scheme.getCollectionFromSchemaPath('events'));

        // assert #1
        expect(event?.id).equals('events');

        // act #2
        await scheme.createCollections('shops/products/reviews');
        await scheme.createCollections('shops/reviews');
        let shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        let shopProduct = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        let shopProductReview = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products', 'reviews'));
        let shopReview = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'reviews'));
        
        // assert #2
        expect(shop?.path).equals('shops');
        expect(shopProduct?.path).equals('shops/products');
        expect(shopProductReview?.path).equals('shops/products/reviews');
        expect(shopReview?.path).equals('shops/reviews');

        // act #3
        shop = await firstValueFrom(scheme.getCollectionFromFullPath('shops'));
        shopProduct = await firstValueFrom(scheme.getCollectionFromFullPath('shops/1/products'));
        shopProductReview = await firstValueFrom(scheme.getCollectionFromFullPath('shops/2/products/3/reviews'));
        shopReview = await firstValueFrom(scheme.getCollectionFromFullPath('shops/1/reviews'));

        // assert #3
        expect(shop?.id).equals('shops');
        expect(shopProduct?.id).equals('products');
        expect(shopProductReview?.id).equals('reviews');
        expect(shopReview?.id).equals('reviews');
    });

    it('should not duplicate an existing subcollection when adding a second branch', async () => {
        await scheme.createCollections('shops/products/reviews');

        await scheme.createCollections('shops/products/orders');

        const shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        expect(shop?.subcollections?.map((c) => c.id)).toEqual(['products']);
        expect(shop?.subcollections?.[0]?.subcollections?.map((c) => c.id)).toEqual(['reviews', 'orders']);
    });

    it('should update properties without override', async () => {
        await scheme.createCollections('shops');
        const shopExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'shops');
        
        // act
        await scheme.updateProperties({ ...shopExt!, properties: { employees: { dataType: 'number' } } }, false);
        await scheme.createCollections('shops/products/reviews');

        // assert
        const shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        expect(shop?.path).equals('shops', 'shops should not be removed');
        expect((<Properties>shop?.properties)?.employees?.dataType).equals('number');

        const product = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        expect(product?.path).equals('shops/products');
        
        const review = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products', 'reviews'));
        expect(review?.path).equals('shops/products/reviews');
    });

    it('should update properties on level 1 twice', async () => {
        await scheme.createCollections('shops/products');
        const shopExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'shops');

        // act #1
        await scheme.updateProperties({ ...shopExt!, properties: { employees: { dataType: 'number' } } }, false);

        // assert #1
        let shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        expect(shop?.id).equals('shops', 'shops should still exist');
        expect(shop?.subcollections?.find(c => c.id === 'products')).toBeTruthy();
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...shop!, properties: { openedAt: { dataType: 'date' } } }, false);
        
        // assert #2
        shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        expect(shop?.id).equals('shops', 'shops should still exist');
        expect(shop?.subcollections?.find(c => c.id === 'products')).toBeTruthy();
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');
        expect((<Properties>shop?.properties).openedAt?.dataType).equals('date');
    });

    it('should update properties on level 2 twice', async () => {
        await scheme.createCollections('shops/products/reviews');
        let collections = getCurrentValue(scheme.collections$);
        let shopExt = collections.find((c) => c.path === 'shops');
        let productExt = collections.find((c) => c.path === 'shops/products');

        // act #1
        await scheme.updateProperties({ ...shopExt!, properties: { employees: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...productExt!, properties: { openedAt: { dataType: 'date' } } }, false);
        
        // assert #1
        let shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        let product = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        expect(product?.id).equals('products', 'products should still exist');
        expect(product?.subcollections?.find(c => c.id === 'reviews')).toBeTruthy();
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');
        expect((<Properties>product?.properties).openedAt?.dataType).equals('date');

        collections = getCurrentValue(scheme.collections$);
        shopExt = collections.find((c) => c.path === 'shops');
        productExt = collections.find((c) => c.path === 'shops/products');

        // act #2
        await scheme.updateProperties({ ...shopExt!, properties: { description: { dataType: 'string' } } }, false);
        await scheme.updateProperties({ ...productExt!, properties: { description: { dataType: 'string' } } }, false);
        
        // assert #2
        shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        product = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        expect(product?.id).equals('products', 'products should still exist');
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');
        expect((<Properties>shop?.properties).description?.dataType).equals('string');
        expect((<Properties>product?.properties).openedAt?.dataType).equals('date');
        expect((<Properties>product?.properties).description?.dataType).equals('string');
    });

    it('should update nested properties on level 3', async () => {
        await scheme.createCollections('shops/products/reviews');
        const collections = getCurrentValue(scheme.collections$);
        const shopExt = collections.find((c) => c.path === 'shops');
        const productExt = collections.find((c) => c.path === 'shops/products');
        const reviewExt = collections.find((c) => c.path === 'shops/products/reviews');

        // act #1
        await scheme.updateProperties({ ...shopExt!, properties: { employees: { dataType: 'number' } } }, false);

        // assert #1
        let shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        expect(shop?.id).equals('shops', 'shops should still exist');
        expect(shop?.subcollections?.find(c => c.id === 'products')).toBeTruthy();
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');

        // act #2
        await scheme.updateProperties({ ...productExt!, properties: { openedAt: { dataType: 'date' } } }, false);
        
        // assert #2
        shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        let product = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        expect(product?.id).equals('products', 'products should still exist');
        expect(product?.subcollections?.find(c => c.id === 'reviews')).toBeTruthy();
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');
        expect((<Properties>product?.properties).openedAt?.dataType).equals('date');

        // act #3
        await scheme.updateProperties({ ...reviewExt!, properties: { description: { dataType: 'string' } } }, false);
        
        // assert #3
        const docs = getCurrentValue(store.documents$);
        expect(docs.find(d => d.id === 'shops')).toBeTruthy();
        expect(docs.find(d => d.id === 'products')).toBeFalsy();
        expect(docs.find(d => d.id === 'reviews')).toBeFalsy();

        shop = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops'));
        product = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products'));
        const review = await firstValueFrom(scheme.getCollectionFromSchemaPath('shops', 'products', 'reviews'));
        expect(review?.id).equals('reviews', 'reviews should still exist');
        expect((<Properties>shop?.properties).employees?.dataType).equals('number');
        expect((<Properties>product?.properties).openedAt?.dataType).equals('date');
        expect((<Properties>review?.properties).description?.dataType).equals('string');
    });

    it('should store properties in a subcollection with the same id as its root', async () => {
        await scheme.createCollections('teams/members/teams');
        const nested = getCurrentValue(scheme.collections$).find((c) => c.path === 'teams/members/teams');

        await scheme.updateProperties({ ...nested!, properties: { name: { dataType: 'string' } } }, false);

        const team = await firstValueFrom(scheme.getCollectionFromSchemaPath('teams'));
        expect(team?.properties).toBeUndefined();
        const member = await firstValueFrom(scheme.getCollectionFromSchemaPath('teams', 'members', 'teams'));
        expect((<Properties>member?.properties)?.name?.dataType).equals('string');
    });

    // known bug #D12: the name of an existing node is reset to its id, remove `fails` once fixed
    it.fails('should keep a custom name of existing collections when adding a branch', async () => {
        await scheme.createCollections('outlets/catalog');
        const outlet = await firstValueFrom(scheme.getCollectionFromSchemaPath('outlets'));
        await store.setDocument(
            {
                ...outlet!,
                name: 'Online Outlet',
                subcollections: outlet!.subcollections!.map((c) => ({ ...c, name: 'Product Catalog' }))
            },
            false
        );

        await scheme.createCollections('outlets/catalog/items');

        const root = await firstValueFrom(scheme.getCollectionFromSchemaPath('outlets'));
        const catalog = await firstValueFrom(scheme.getCollectionFromSchemaPath('outlets', 'catalog'));
        expect(root?.name).equals('Online Outlet');
        expect(catalog?.name).equals('Product Catalog');
        expect(catalog?.subcollections?.map((c) => c.id)).toEqual(['items']);
    });

    it('should replace the definition of an existing property', async () => {
        await scheme.createCollections('venues/halls');
        const venueExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'venues');
        const hallExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'venues/halls');
        await scheme.updateProperties({ ...venueExt!, properties: { capacity: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...hallExt!, properties: { size: { dataType: 'number' }, label: { dataType: 'string' } } }, false);
        let hall = await firstValueFrom(scheme.getCollectionFromSchemaPath('venues', 'halls'));

        // act
        await scheme.updateProperties({ ...hall!, properties: { size: { dataType: 'string' } } }, false);

        // assert
        const venue = await firstValueFrom(scheme.getCollectionFromSchemaPath('venues'));
        hall = await firstValueFrom(scheme.getCollectionFromSchemaPath('venues', 'halls'));
        expect((<Properties>hall?.properties).size?.dataType).equals('string', 'size should be changed');
        expect((<Properties>hall?.properties).label?.dataType).equals('string', 'label should be kept');
        expect((<Properties>venue?.properties).capacity?.dataType).equals('number', 'parent should be untouched');
    });

    it('should remove a property that is missing in the saved collection', async () => {
        await scheme.createCollections('clubs/rooms');
        const clubExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'clubs');
        const roomExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'clubs/rooms');
        await scheme.updateProperties({ ...clubExt!, properties: { capacity: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...roomExt!, properties: { size: { dataType: 'number' }, label: { dataType: 'string' } } }, false);
        let room = await firstValueFrom(scheme.getCollectionFromSchemaPath('clubs', 'rooms'));

        // act: same call as the collection editor makes when saving
        await scheme.updateProperties({ ...room!, properties: { size: { dataType: 'number' } } }, false);

        // assert
        const club = await firstValueFrom(scheme.getCollectionFromSchemaPath('clubs'));
        room = await firstValueFrom(scheme.getCollectionFromSchemaPath('clubs', 'rooms'));
        expect((<Properties>room?.properties).size?.dataType).equals('number', 'size should be kept');
        expect((<Properties>room?.properties).label).toBeUndefined();
        expect((<Properties>club?.properties).capacity?.dataType).equals('number', 'parent should be untouched');
    });

    it('should replace all properties of a collection with mergeProps false', async () => {
        await scheme.createCollections('galleries/exhibits');
        const galleryExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'galleries');
        const exhibitExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'galleries/exhibits');
        await scheme.updateProperties({ ...galleryExt!, properties: { capacity: { dataType: 'number' } } }, false);
        await scheme.updateProperties({ ...exhibitExt!, properties: { size: { dataType: 'number' }, label: { dataType: 'string' } } }, false);
        let exhibit = await firstValueFrom(scheme.getCollectionFromSchemaPath('galleries', 'exhibits'));

        // act
        await scheme.updateProperties({ ...exhibit!, properties: { title: { dataType: 'string' } } }, false, false);

        // assert
        const gallery = await firstValueFrom(scheme.getCollectionFromSchemaPath('galleries'));
        exhibit = await firstValueFrom(scheme.getCollectionFromSchemaPath('galleries', 'exhibits'));
        expect(Object.keys(exhibit?.properties ?? {})).toEqual(['title']);
        expect((<Properties>gallery?.properties).capacity?.dataType).equals('number', 'parent should be untouched');
    });

    it('should reject updating properties of a collection without path', async () => {
        await scheme.createCollections('lounges');
        const loungeExt = getCurrentValue(scheme.collections$).find((c) => c.path === 'lounges');

        await expect(scheme.updateProperties({ ...loungeExt!, path: '' }, false)).rejects.toThrow('document has no path');
        await expect(scheme.updateProperties({ ...loungeExt!, path: '  ' }, false)).rejects.toThrow('document has no path');
    });
});
