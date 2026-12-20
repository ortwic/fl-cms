<script lang="ts" generics="T">
    import type { Extension } from '@codemirror/state';
    import { codemirror, type EditorHandle } from '../../directives/schemaEditor';
    import { colorScheme } from '../../stores/media.store';

    const anyJsonSchema = {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        $id: 'https://example.com/json-value.schema.json',
        title: 'Any JSON Value',
        description: 'A schema that allows any valid JSON value.',
        type: ['object', 'array', 'string', 'number', 'boolean', 'null'],
        properties: {},
        additionalProperties: true,
        items: {},
    };

    interface Props {
        value?: T;
        debounceInMs?: number;
        extensions?: Extension[];
        schema?: {};
        onchanged?: (value: T) => void;
        onerror?: (error: string) => void;
        onready?: (editor: EditorHandle) => void;
    }

    let {
        value = {} as T,
        debounceInMs = 500,
        extensions = [],
        schema = anyJsonSchema,
        onchanged,
        onerror,
        onready,
    }: Props = $props();

    function onChanged(value: T) {
        onchanged?.(value);
    }

    function onError(error: string) {
        onerror?.(error);
    }

    function onReady(editor: EditorHandle) {
        onready?.(editor);
    }
</script>

<div
    use:codemirror={{
        value,
        theme: $colorScheme,
        schema,
        extensions,
        debounceInMs,
        onChanged,
        onError,
        onReady,
    }}
></div>
