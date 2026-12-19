import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Gemeinsam Stark',
        short_name: 'Gemeinsam Stark',
        description: 'Dein Netzwerk. Dein Wissen. Deine Gemeinschaft.',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        background_color: '#f5f8fa',
        theme_color: '#12355b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Nur die App-Hülle wird zwischengespeichert – niemals Nachrichten,
        // Profile oder API-Antworten (Schutz sensibler Daten auf dem Gerät).
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [],
      },
    }),
  ],
  server: { port: 5173 },
});
