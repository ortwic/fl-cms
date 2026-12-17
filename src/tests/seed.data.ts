import type { Collection } from "../lib/models/schema.type";

// The id of `websites` has to sort after `foo`: tests in schema.service.test.ts read their collections by index.
// Leaves have `subcollections: []`, like the collections created by `SchemaStore.createCollections`.
export const websites: Collection = {
    id: 'websites',
    path: 'websites',
    name: 'Websites',
    properties: {
        title: { dataType: 'string' },
        language: { dataType: 'string' },
    },
    subcollections: [
        {
            id: 'authors',
            path: 'websites/authors',
            name: 'Authors',
            properties: {
                name: { dataType: 'string' },
                email: { dataType: 'string' },
            },
            subcollections: [],
        },
        {
            id: 'posts',
            path: 'websites/posts',
            name: 'Posts',
            properties: {
                title: { dataType: 'string' },
                content: { dataType: 'string' },
                publishedAt: { dataType: 'date' },
            },
            subcollections: [
                {
                    id: 'comments',
                    path: 'websites/posts/comments',
                    name: 'Comments',
                    properties: {
                        text: { dataType: 'string' },
                        approved: { dataType: 'boolean' },
                    },
                    subcollections: [
                        {
                            id: 'replies',
                            path: 'websites/posts/comments/replies',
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

export const posts = websites.subcollections![1]!;
export const comments = posts.subcollections![0]!;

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
