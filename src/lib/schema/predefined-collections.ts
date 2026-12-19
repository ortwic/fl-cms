import type { EntityCollection } from "../packages/firecms_core/types/collections";

export const templates: Record<string, EntityCollection> = {
    'blog': {
        id: 'blog',
        name: 'Blog',
        path: 'blog',
        description: 'A collection of blog entries',
        properties: {
            id: {
                order: 0,
                editable: false,
                dataType: 'string',
                name: 'Id',
                readOnly: true,
                validation: {
                    required: true,
                },
            },
            title: {
                order: 1,
                validation: {
                    required: true,
                },
                dataType: 'string',
                name: 'Title',
            },
            image: {
                order: 2,
                dataType: 'file',
                name: 'Image',
                storage: {
                    storeUrl: true,
                    acceptedFiles: [
                        'image/*',
                    ],
                    storagePath: 'images/blog',
                },
                preview: 'image',
            },
            excerpt: {
                order: 3,
                dataType: 'string',
                name: 'Excerpt',
                multiline: true,
            },
            content: {
                order: 4,
                validation: {
                    required: true,
                },
                oneOf: {
                    valueField: 'value',
                    typeField: 'type',
                    properties: {
                        text: {
                            order: 0,
                            markdown: true,
                            dataType: 'string',
                            name: 'Text',
                        },
                        quote: {
                            order: 1,
                            name: 'Quote',
                            properties: {
                                cite: {
                                    order: 0,
                                    dataType: 'string',
                                    name: 'cite',
                                },
                                text: {
                                    order: 1,
                                    validation: {
                                        required: true,
                                    },
                                    multiline: true,
                                    dataType: 'string',
                                    name: 'text',
                                },
                            },
                            dataType: 'map',
                        },
                        iframe: {
                            order: 2,
                            name: 'IFrame',
                            dataType: 'map',
                            properties: {
                                src: {
                                    order: 0,
                                    dataType: 'url',
                                    validation: {
                                        required: true,
                                    },
                                    url: true,
                                    name: 'src',
                                },
                                title: {
                                    order: 1,
                                    name: 'title',
                                    dataType: 'string',
                                },
                            },
                        },
                        images: {
                            order: 3,
                            dataType: 'array',
                            of: {
                                dataType: 'file',
                                storage: {
                                    storagePath: 'images',
                                    acceptedFiles: [
                                        'image/*',
                                    ],
                                    metadata: {
                                        cacheControl: 'max-age=1000000',
                                    },
                                },
                                preview: 'image'
                            },
                            description: 'This fields allows uploading multiple images at once and reordering',
                            name: 'Images',
                        },
                    },
                },
                description: 'Content blocks for the blog entry',
                name: 'Content',
                dataType: 'set',
            },
            created_on: {
                order: 5,
                dataType: 'date',
                name: 'Created on',
                autoValue: 'on_create',
            },
            status: {
                order: 6,
                name: 'Status',
                dataType: 'string',
                defaultValue: 'draft',
                enumValues: {
                    published: {
                        label: 'Published',
                        id: 'published',
                    },
                    draft: 'Draft',
                },
                validation: {
                    required: true,
                },
            },
            publish_date: {
                order: 7,
                dataType: 'date',
                clearable: true,
                name: 'Publish date',
            },
            sticky: {
                order: 8,
                name: 'Sticky',
                dataType: 'boolean',
            },
            reviewed: {
                order: 9,
                dataType: 'boolean',
                name: 'Reviewed',
            },
            tags: {
                order: 10,
                dataType: 'array',
                of: {
                    dataType: 'string',
                    previewAsTag: true,
                },
                name: 'Tags',
                description: 'Example of generic array',
            },
        }
    },
    'list': { 
        id: 'list',
        name: 'List',
        path: 'list',
        description: 'Simple list of items',
        properties: {
            id: {
                order: 0,
                editable: false,
                dataType: 'string',
                name: 'Id',
                readOnly: true,
                validation: {
                    required: true,
                },
            },
            title: {
                order: 1,
                dataType: 'string',
                name: 'Title',
                validation: {
                    required: true,
                },
            },
            order: {
                order: 2,
                dataType: 'number',
                name: 'Order',
                validation: {
                    required: true,
                },
            },
            description: {
                order: 3,
                dataType: 'string',
                name: 'Description',
                markdown: true,
            },
        },
    },
    'page': {
        id: 'pages',
        name: 'Pages',
        path: 'pages',
        description: 'List of website pages that can be edited here',
        properties: {
            id: {
                order: 0,
                editable: false,
                dataType: 'string',
                name: 'Id',
                readOnly: true,
                validation: {
                    required: true,
                },
            },
            title: {
                order: 1,
                name: 'Page Title',
                validation: {
                    required: true,
                },
                dataType: 'string',
            },
            content: {
                order: 2,
                oneOf: {
                    properties: {
                        text: {
                            order: 0,
                            markdown: true,
                            dataType: 'string',
                            name: 'Text',
                        },
                        expand: {
                            order: 1,
                            name: 'Expandable',
                            dataType: 'map',
                            properties: {
                                description: {
                                    order: 0,
                                    description: 'Summary of the content',
                                    dataType: 'string',
                                    name: 'Description',
                                },
                                title: {
                                    order: 1,
                                    defaultValue: 'Show more',
                                    dataType: 'string',
                                    name: 'Title',
                                },
                                content: {
                                    order: 2,
                                    dataType: 'string',
                                    name: 'Content',
                                    markdown: true,
                                },
                            },
                        },
                        iframe: {
                            order: 2,
                            properties: {
                                title: {
                                    order: 0,
                                    name: 'Title',
                                    dataType: 'string',
                                },
                                src: {
                                    order: 1,
                                    url: true,
                                    name: 'Source',
                                    validation: {
                                        required: true,
                                    },
                                    dataType: 'url',
                                },
                                type: {
                                    order: 2,
                                    enumValues: [
                                        {
                                            label: 'custom',
                                            id: 'custom',
                                        },
                                        {
                                            label: 'youtube',
                                            id: 'youtube',
                                        },
                                    ],
                                    name: 'Type',
                                    dataType: 'string',
                                    defaultValue: 'custom',
                                },
                            },
                            name: 'IFrame',
                            dataType: 'map',
                        },
                        quote: {
                            order: 3,
                            name: 'Quote',
                            properties: {
                                cite: {
                                    order: 0,
                                    dataType: 'string',
                                    name: 'cite',
                                },
                                text: {
                                    order: 1,
                                    validation: {
                                        required: true,
                                    },
                                    multiline: true,
                                    dataType: 'string',
                                    name: 'text',
                                },
                            },
                            dataType: 'map',
                        },
                        section: {
                            order: 4,
                            name: 'Section',
                            properties: {
                                image: {
                                    order: 0,
                                    storage: {
                                        acceptedFiles: [
                                            'image/*',
                                        ],
                                        storagePath: 'page_sections/images',
                                    },
                                    name: 'Section Image',
                                    dataType: 'file',
                                    preview: 'image',
                                },
                                title: {
                                    order: 1,
                                    validation: {
                                        required: true,
                                    },
                                    name: 'Section Title',
                                    dataType: 'string',
                                },
                                content: {
                                    order: 2,
                                    markdown: true,
                                    name: 'Section Content',
                                    dataType: 'string',
                                },
                                link: {
                                    order: 3,
                                    dataType: 'url',
                                    name: 'Section Link',
                                    url: true,
                                },
                            },
                            dataType: 'map',
                        },
                        slider: {
                            order: 5,
                            name: 'Slider',
                            of: {
                                dataType: 'map',
                                properties: {
                                    file: {
                                        order: 0,
                                        dataType: 'file',
                                        storage: {
                                            storagePath: 'page/images/slider',
                                            storeUrl: true,
                                            acceptedFiles: [
                                                'image/*',
                                            ],
                                        },
                                        preview: 'image',
                                        name: 'File',
                                    },
                                    url: {
                                        order: 1,
                                        url: 'image',
                                        dataType: 'url',
                                        name: 'url',
                                    },
                                    title: {
                                        order: 2,
                                        validation: {
                                            required: true,
                                        },
                                        dataType: 'string',
                                        name: 'Title',
                                    },
                                },
                            },
                            dataType: 'array',
                        },
                        file: {
                            order: 6,
                            dataType: 'file',
                            storage: {
                                acceptedFiles: [
                                    'image/*',
                                ],
                                storagePath: 'page/sections/images',
                            },
                            name: 'File',
                        }
                    },
                },
                name: 'Content',
                dataType: 'set',
            },
            min_read_time: {
                order: 3,
                name: 'Min Read Time',
                description: 'Minimal read time in minutes to complete page',
                validation: {
                    required: true,
                },
                defaultValue: 5,
                dataType: 'number',
            },
            hero_section: {
                order: 4,
                name: 'Header',
                dataType: 'map',
                properties: {
                    headline: {
                        order: 0,
                        name: 'Headline',
                        dataType: 'string',
                        validation: {
                            required: true,
                        },
                    },
                    subhead: {
                        order: 1,
                        dataType: 'string',
                        name: 'Subheadline',
                    },
                    image: {
                        order: 2,
                        dataType: 'file',
                        preview: 'image',
                        name: 'Image',
                        storage: {
                            storeUrl: true,
                            acceptedFiles: [
                                'image/*',
                            ],
                            storagePath: 'page/images/hero',
                        },
                    },
                    image_info: {
                        order: 3,
                        dataType: 'string',
                        name: 'Image Info',
                    },
                    call_to_action: {
                        order: 4,
                        dataType: 'string',
                        name: 'Call to Action',
                    },
                    call_to_action_link: {
                        order: 5,
                        dataType: 'url',
                        name: 'CTA Link',
                        url: true,
                    },
                },
            },
            footer_override: {
            	order: 5,
            	name: 'Footer Override',
            	dataType: 'string',
            	markdown: true,
            },
            publish_date: {
                order: 6,
                dataType: 'date',
                validation: {
                    required: true,
                },
                autoValue: 'on_create',
                name: 'Publish Date',
            },
            last_updated: {
                order: 7,
                autoValue: 'on_update',
                dataType: 'date',
                name: 'Last Updated',
            },
            status: {
                order: 8,
                enumValues: [
                    {
                        id: 'published',
                        label: 'published',
                    },
                    {
                        label: 'draft',
                        id: 'draft',
                    },
                ],
                dataType: 'string',
                defaultValue: 'draft',
                name: 'Status',
            },
        },
    },
    'resources': {
        id: 'resources',
        name: 'Resources',
        path: 'resources',
        properties: {
            id: {
                order: 0,
                editable: false,
                dataType: 'string',
                name: 'Id',
                readOnly: true,
                validation: {
                    required: true,
                },
            },
            resources: {
                order: 1,
                name: 'Resources',
                dataType: 'map',
                keyValue: true,
            },
        }
    }
}