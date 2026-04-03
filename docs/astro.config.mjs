// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://docs.attendflow.org',
	integrations: [
		starlight({
			title: 'AttendFlow Docs',
			locales: {
				root: {
					label: 'English',
					lang: 'en'
				},
				zh: {
					label: '中文',
					lang: 'zh-CN'
				}
			},
			logo: {
				light: './src/assets/icon-light.png',
				dark: './src/assets/icon-dark.png',
				// alt: 'AttendFlow Logo',
			},
			sidebar: [
				{
					label: 'Zoom Guide',
					items: [
						{ label: 'Install, Use, and Remove', slug: 'zoom/install-use-remove' },
						{ label: 'Support', slug: 'zoom/support' },
					],
				},
				{
					label: 'Reference',
					items: [
						{ label: 'Live Statuses', slug: 'reference/live-statuses' },
						{ label: 'Meeting Surface Features', slug: 'reference/meeting-features' },
						{ label: 'Client Surface Features', slug: 'reference/client-features' },
						{ label: 'Export and Import Formats', slug: 'reference/export-import' },
					],
				},
			],
		}),
	],
});
