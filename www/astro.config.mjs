// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.attendflow.org',
  i18n: {
    locales: ['en', 'zh-cn'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  security: {
    csp: true,
  },
});
