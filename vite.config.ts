import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// https://vitejs.dev/config/
export default defineConfig({
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    utils: ['rxjs', 'rxfire', 'luxon', 'nanoid', 'object-hash', 'json5'],
                    firebase: ['firebase/app', 'firebase/auth', 'firebase/analytics'],
                    firestore: ['firebase/firestore'],
                    tabulator: ['tabulator-tables'],
                    codemirror: [
                        'codemirror',
                        '@codemirror/view',
                        '@codemirror/state',
                        '@codemirror/lang-yaml',
                        '@codemirror/theme-one-dark',
                    ],
                    bytemd: ['bytemd'],
                },
            },
        },
    },
    plugins: [
        svelte({}),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: [],
            manifest: {
                name: 'Lighter CMS',
                short_name: 'Lighter CMS',
                start_url: '/',
                description: 'Simple Firebase Content Management System.',
                display: 'fullscreen',
                background_color: '#303030',
                theme_color: '#80c0ff',
                lang: 'en',
                scope: '/',
                categories: ['CMS', 'productivity', 'utilities'],
                icons: [
                    {
                        src: 'icons/icon-192.png',
                        sizes: '192x192',
                        type: 'image/png',
                        purpose: 'any',
                    },
                    {
                        src: 'icons/icon-512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable',
                    },
                    {
                        src: 'icons/icon-192-mono.png',
                        sizes: '192x192',
                        type: 'image/png',
                        purpose: 'monochrome',
                    },
                    {
                        src: 'icons/icon-512-mono.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'monochrome',
                    },
                ],
                screenshots: [],
                display_override: ['window-controls-overlay'],
                orientation: 'any',
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
                globIgnores: ['**/node_modules/**/*'],
            },
            // No service worker on the dev server: it serves cached files, so changes do not show up while testing.
            // Set to true only to test the PWA behaviour locally.
            devOptions: { enabled: false },
            selfDestroying: false,
        }),
    ],
    server: {
        port: 5000,
    },
});
