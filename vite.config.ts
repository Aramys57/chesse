import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import paquete from './package.json' with { type: 'json' }

export default defineConfig({
  // Direcciones relativas: la app funciona en usuario.github.io/chesse/ y en cualquier otra carpeta.
  base: './',
  define: {
    __VERSION__: JSON.stringify(paquete.version),
    __CODIGO__: JSON.stringify((paquete as { homepage?: string }).homepage ?? ''),
  },
  build: { target: 'es2022' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Chesse',
        short_name: 'Chesse',
        description: 'Para aprender a pensar la partida de ajedrez.',
        lang: 'es-AR',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f1f4f2',
        theme_color: '#f1f4f2',
        categories: ['games', 'education'],
        icons: [
          { src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'iconos/icono-recortable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Todo lo que hace falta para jugar sin internet, incluido el motor.
        globPatterns: ['**/*.{js,css,html,wasm,woff2,svg,png,txt}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
