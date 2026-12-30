import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

const demo = process.env.VITE_DEMO === '1';

export default defineConfig({
  // Demo: relative Pfade, damit sie in jedem Unterordner läuft
  base: demo ? './' : '/',
  // Die Demo-Daten werden nur in die Demo-Version eingebaut, nie in die echte App
  resolve: { alias: { '@demo': fileURLToPath(new URL(demo ? './src/demo' : './src/demo-aus', import.meta.url)) } },
  plugins: [
    // Nur in der Demo: Titel und Kurzbeschreibung kennzeichnen sie als Demo
    demo && {
      name: 'demo-kennzeichnung',
      transformIndexHtml: (html: string) => html
        .replace('<title>Gemeinsam Stark</title>', '<title>Gemeinsam Stark – Demo</title>\n    <meta name="claude:search" content="Klickbare Demo der Community-App Gemeinsam Stark für Selbsthilfegruppen: Gruppenchats, Ankündigungen, Suche, Wissensbereich und Verwaltung für Gründer und Moderation. Alle Personen und Inhalte sind erfunden, ein nachgebildeter Server läuft im Browser, nichts wird gespeichert. Ähnlich einer Messenger- oder Forum-App, im Stil einer mobilen Web-App." />'),
    },
    react(),
    VitePWA({
      disable: demo,
      // Neue Versionen werden automatisch übernommen (sonst bleibt die installierte App auf dem alten Stand).
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'favicon.png', 'apple-touch-icon.png'],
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
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Nur die App-Hülle wird zwischengespeichert – niemals Nachrichten,
        // Profile oder API-Antworten (Schutz sensibler Daten auf dem Gerät).
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [],
      },
    }),
  ],
  server: { port: 5173 },
});
