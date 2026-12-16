import type { Collection } from "../lib/models/schema.type";

export const schemeNestedSub: Collection = {
    id: 'sub11',
    path: 'root/sub1/sub11',
    name: 'Nested Sub',
    properties: {
        prop111: {
            name: 'Prop 1.1.1',
            dataType: 'string'
        }
    }
};
export const schemeSub: Collection = {
    id: 'sub1',
    path: 'root/sub1',
    name: 'Sub',
    properties: {
        prop11: {
            name: 'Prop 1.1',
            dataType: 'string'
        }
    },
    subcollections: [schemeNestedSub]
};
export const schemeRoot: Collection = {
    id: 'root',
    path: 'root',
    name: 'Root',
    properties: {
        prop1: {
            name: 'Prop 1',
            dataType: 'string'
        }
    },
    subcollections: [schemeSub]
};


// Leaves have `subcollections: []`, like the collections created by `SchemaStore.createCollections`.
export const blogs: Collection = {
    id: 'blogs',
    path: 'blogs',
    name: 'Blogs',
    properties: {
        title: { dataType: 'string' },
        language: { dataType: 'string' },
    },
    subcollections: [
        {
            id: 'authors',
            path: 'blogs/authors',
            name: 'Authors',
            properties: {
                name: { dataType: 'string' },
                email: { dataType: 'string' },
            },
            subcollections: [],
        },
        {
            id: 'posts',
            path: 'blogs/posts',
            name: 'Posts',
            properties: {
                title: { dataType: 'string' },
                content: { dataType: 'string' },
                publishedAt: { dataType: 'date' },
            },
            subcollections: [
                {
                    id: 'comments',
                    path: 'blogs/posts/comments',
                    name: 'Comments',
                    properties: {
                        text: { dataType: 'string' },
                        approved: { dataType: 'boolean' },
                    },
                    subcollections: [
                        {
                            id: 'replies',
                            path: 'blogs/posts/comments/replies',
                            name: 'Replies',
                            properties: {
                                text: { dataType: 'string' },
                                likes: { dataType: 'number' },
                            },
                            subcollections: [],
                        },
                    ],
                },
            ],
        },
    ],
};

export const users: Collection = {
    id: 'users',
    path: 'users',
    name: 'Users',
    properties: {
        name: { dataType: 'string' },
        email: { dataType: 'string' },
    },
    subcollections: [
        {
            id: 'projects',
            path: 'users/projects',
            name: 'Projects',
            properties: {
                title: { dataType: 'string' },
                deadline: { dataType: 'date' },
            },
            subcollections: [
                {
                    id: 'users',
                    path: 'users/projects/users',
                    name: 'Project users',
                    properties: {
                        role: { dataType: 'string' },
                    },
                    subcollections: [],
                },
            ],
        },
    ],
};
