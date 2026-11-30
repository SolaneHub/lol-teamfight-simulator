import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  base: '/lol-teamfight-simulator/',
  plugins: [
    vue(),
    vueDevTools(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'LoL Teamfight Simulator',
        short_name: 'LoL Teamfight Sim',
        description: 'Simulator for League of Legends teamfights',
        theme_color: '#020617',
        background_color: '#020617',
        display: 'standalone',
        icons: [
          {
            src: 'favicon.ico',
            sizes: '48x48 32x32 16x16',
            type: 'image/x-icon',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: [
          'assets/**/*.{js,css}',
          'index.html',
          'favicon.ico',
          'manifest.webmanifest',
          'ddragon/latest.json',
        ],
        globIgnores: ['cdragon/**', 'ddragon/1*/**', 'data/spellFormulas*.json'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^\/lol-teamfight-simulator\/ddragon\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'local-ddragon-assets',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 Days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^\/lol-teamfight-simulator\/cdragon\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'local-cdragon-assets',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 Days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/ddragon\.leagueoflegends\.com\/cdn\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'riot-ddragon-cdn',
              expiration: {
                maxEntries: 1000,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 Days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
