import path from 'node:path';
import { pathToFileURL } from 'node:url';

const vitePluginSvelteUrl = pathToFileURL(
  path.resolve(
    process.cwd(),
    'node_modules/@sveltejs/vite-plugin-svelte/src/index.js'
  )
).href;

const { vitePreprocess } = await import(vitePluginSvelteUrl);

export default {
  // Consult https://svelte.dev/docs#compile-time-svelte-preprocess
  // for more information about preprocessors
  preprocess: vitePreprocess(),
};
