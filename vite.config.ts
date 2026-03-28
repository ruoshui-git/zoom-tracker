import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig } from 'vite'

import firebaseConfig from './firebase.config.js';

const vitePluginSvelteUrl = pathToFileURL(
  path.resolve(process.cwd(), 'node_modules/@sveltejs/vite-plugin-svelte/src/index.js')
).href;

const { svelte } = await import(vitePluginSvelteUrl);

const csp = 'default-src \'self\' unsafe-inline https://us-central1-zoom-tracker-backend.cloudfunctions.net/; ' +
    'img-src https://*; child-src \'none\'; ' +
    'style-src \'self\' \'unsafe-inline\' https://zoomapp-serverless-vue-01.web.app https://fonts.googleapis.com; ' +
    `connect-src  http://localhost:5001 https://* wss://*; ` +
    'font-src \'self\' https://fonts.gstatic.com https://fonts.gstatic.com'

const emulatorPath = `/${firebaseConfig.projectId}`

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    proxy: {
      [emulatorPath]: {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
      },
    },
    allowedHosts: ['.ngrok-free.app','.ngrok-free.dev'],
    hmr: false,
  },
  plugins: [svelte()],
  build: {
    // The Meeting/Main client shell currently bundles into one large chunk by
    // design. Use an explicit threshold so production builds stay warning-free
    // while we defer broader route-level splitting work.
    chunkSizeWarningLimit: 900,
  },
})
