import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  // Keep the local IndexedDB origin stable when other Vite projects are running.
  server: { host: '127.0.0.1', port: 56143, strictPort: true },
  preview: { host: '127.0.0.1', port: 56144, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      manifest: false,
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,woff2,svg,png,webp,webmanifest}'] },
    }),
  ],
})
