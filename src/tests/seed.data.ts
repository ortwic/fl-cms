import { GeoPoint } from "firebase/firestore";
import { HELPER_ID } from "../lib/models/content.type";
import type { Collection } from "../lib/models/schema.type";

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

// A collection with every property type the document view shows, and a document for it.
// The values are unique, so a test finds each of them by what is shown.
const text = { dataType: 'string' } as const;
const storage = { storagePath: '/' };

export const showcase = {
    id: 'showcase',
    path: 'showcase',
    name: 'Showcase',
    properties: {
        title: text,
        intro: { dataType: 'string', markdown: true },
        // the forms of `enumValues`: texts, `id` and `label`, `id: label` and `id: { label }`
        status: { dataType: 'string', enumValues: ['draft', 'public'] },
        priority: { dataType: 'string', enumValues: [{ id: 'low', label: 'Low' }, { id: 'high', label: 'High' }] },
        language: { dataType: 'string', enumValues: { de: 'German', en: 'English' } },
        audience: { dataType: 'string', enumValues: { all: { label: 'Everyone' }, team: { label: 'Team only' } } },
        // no value in the document
        subtitle: text,
        notes: { dataType: 'string', multiline: true },
        // both forms of an entry in one record, like the blog template
        state: { dataType: 'string', enumValues: { published: { id: 'published', label: 'Published' }, draft: 'Draft' } },
        // a map with image and link, like the header of the page template
        hero: { dataType: 'map', properties: { heroImage: { dataType: 'file', preview: 'image', storage }, heroLink: { dataType: 'url', url: true } } },
        homepage: { dataType: 'url', url: true },
        rating: { dataType: 'number' },
        location: { dataType: 'geopoint' },
        // of a subcollection, chosen through its website
        editor: { dataType: 'reference', path: 'websites/authors', previewProperties: ['name'] },
        // any collection of the schema
        related: { dataType: 'array', of: { dataType: 'reference' } },
        visible: { dataType: 'boolean' },
        published: { dataType: 'date' },
        cover: { dataType: 'file', preview: 'image', storage },
        meta: {
            dataType: 'map',
            properties: {
                author: text,
                source: { dataType: 'map', properties: { publisher: text } },
                captions: { dataType: 'map', keyValue: ['de', 'en'] },
            },
        },
        // one value per key, and string resources with a column per language
        labels: { dataType: 'map', keyValue: true },
        resources: { dataType: 'map', keyValue: ['de', 'en', 'el'] },
        tags: { dataType: 'array', of: text },
        // a normal set, a list of typed items with ids. The set `content` below is the content area.
        extras: { dataType: 'set', oneOf: { properties: { note: text, address: { dataType: 'url', url: true } } } },
        links: { dataType: 'array', of: { dataType: 'map', properties: { label: text } } },
        content: {
            dataType: 'set',
            oneOf: {
                properties: {
                    text,
                    longText: { dataType: 'string', multiline: true },
                    markdown: { dataType: 'string', markdown: true },
                    address: { dataType: 'url', url: true },
                    picture: { dataType: 'file', preview: 'image', storage },
                    box: { dataType: 'map', properties: { caption: text } },
                    words: { dataType: 'array', of: text, sortable: true },
                    rows: { dataType: 'array', of: { dataType: 'map', properties: { cell: text } } },
                    choice: { dataType: 'string', enumValues: ['first', 'second'] },
                    amount: { dataType: 'number' },
                    moment: { dataType: 'date' },
                    toggle: { dataType: 'boolean' },
                    terms: { dataType: 'map', keyValue: true },
                    attachment: { dataType: 'file', storage },
                    // blocks as in the templates of `predefined-collections.ts`
                    quote: { dataType: 'map', properties: { cite: text, saying: { dataType: 'string', multiline: true } } },
                    frame: {
                        dataType: 'map',
                        properties: {
                            src: { dataType: 'url', url: true },
                            kind: { dataType: 'string', enumValues: [{ id: 'custom', label: 'Custom' }, { id: 'youtube', label: 'YouTube' }] },
                        },
                    },
                    teaser: {
                        dataType: 'map',
                        properties: {
                            banner: { dataType: 'file', preview: 'image', storage },
                            body: { dataType: 'string', markdown: true },
                        },
                    },
                    images: { dataType: 'array', of: { dataType: 'file', preview: 'image', storage } },
                    slides: {
                        dataType: 'array',
                        of: {
                            dataType: 'map',
                            properties: {
                                slide: { dataType: 'file', preview: 'image', storage },
                                address: { dataType: 'url', url: 'image' },
                                caption: text,
                            },
                        },
                    },
                },
            },
        },
    },
    subcollections: [],
} as unknown as Collection;

export const showcaseDocument = {
    id: 'demo',
    title: 'A title',
    intro: 'An **intro**',
    status: 'public',
    notes: 'A long note',
    state: 'published',
    hero: { heroImage: 'https://example.com/hero.png', heroLink: 'https://example.com/more' },
    priority: 'high',
    language: 'en',
    audience: 'team',
    homepage: 'https://example.com/home',
    rating: 42,
    location: new GeoPoint(37.98, 23.72),
    // plain paths, a test has no database to create references with
    editor: 'websites/main/authors/ada',
    related: ['users/grace'],
    visible: true,
    published: { seconds: 1_800_000_000, nanoseconds: 0 },
    cover: 'https://example.com/cover.png',
    meta: {
        author: 'An author',
        source: { publisher: 'A publisher' },
        captions: { logo: { de: 'Zeichen', en: 'Mark' } },
    },
    labels: { color: 'red' },
    resources: {
        greeting: { de: 'Hallo', en: 'Hello', el: 'Γεια' },
        // a language without a translation yet
        farewell: { de: 'Tschüss', en: 'Bye' },
    },
    tags: ['first tag'],
    extras: [
        { type: 'note', value: 'A note', [HELPER_ID]: 101 },
        { type: 'address', value: 'https://example.com/extra', [HELPER_ID]: 102 },
    ],
    links: [{ label: 'A link' }],
    content: [
        { type: 'text', value: 'A text block', [HELPER_ID]: 1 },
        { type: 'longText', value: 'A long text block', [HELPER_ID]: 2 },
        { type: 'markdown', value: 'A _markdown_ block', [HELPER_ID]: 3 },
        { type: 'address', value: 'https://example.com/block', [HELPER_ID]: 4 },
        { type: 'picture', value: 'https://example.com/picture.png', [HELPER_ID]: 5 },
        { type: 'box', value: { caption: 'A caption' }, [HELPER_ID]: 6 },
        { type: 'words', value: ['A word'], [HELPER_ID]: 7 },
        { type: 'rows', value: [{ cell: 'A cell' }], [HELPER_ID]: 8 },
        { type: 'choice', value: 'second', [HELPER_ID]: 9 },
        { type: 'amount', value: 99, [HELPER_ID]: 10 },
        { type: 'moment', value: { seconds: 1_800_000_000, nanoseconds: 0 }, [HELPER_ID]: 11 },
        { type: 'toggle', value: true, [HELPER_ID]: 12 },
        { type: 'terms', value: { term: 'A definition' }, [HELPER_ID]: 13 },
        { type: 'attachment', value: 'https://example.com/file.pdf', [HELPER_ID]: 14 },
        { type: 'quote', value: { cite: 'A source', saying: 'A saying' }, [HELPER_ID]: 15 },
        { type: 'frame', value: { src: 'https://example.com/video', kind: 'youtube' }, [HELPER_ID]: 16 },
        { type: 'teaser', value: { banner: 'https://example.com/banner.png', body: 'A **teaser** body' }, [HELPER_ID]: 17 },
        { type: 'images', value: ['https://example.com/one.png', 'https://example.com/two.png'], [HELPER_ID]: 18 },
        {
            type: 'slides',
            value: [{ slide: 'https://example.com/slide.png', address: 'https://example.com/target.png', caption: 'A slide' }],
            [HELPER_ID]: 19,
        },
    ],
};

/** Documents of the collections above, the references of the showcase lead to them. */
export const referencedDocuments: Record<string, Record<string, unknown>> = {
    'websites/main': { title: 'Main website', language: 'en' },
    'websites/main/authors/ada': { name: 'Ada Lovelace', email: 'ada@example.com' },
    'websites/main/authors/alan': { name: 'Alan Turing', email: 'alan@example.com' },
    'users/grace': { name: 'Grace Hopper', email: 'grace@example.com' },
};
