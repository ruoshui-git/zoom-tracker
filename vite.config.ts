import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

import firebaseConfig from './firebase.config.js';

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
        target: 'https://localhost:5001',
        // changeOrigin: true,
        // secure: false,
      },
    },
  },
  plugins: [svelte()],
})
