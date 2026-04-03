// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://docs.attendflow.org',
	integrations: [
		starlight({
			title: 'AttendFlow Docs',
			logo: {
				light: './src/assets/icon-light.png',
				dark: './src/assets/icon-dark.png',
				// alt: 'AttendFlow Logo',
			},
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/ruoshui/zoom-tracker' }],
			sidebar: [
				{
					label: 'Zoom Guide',
					items: [
						{ label: 'Install, Use, and Remove', slug: 'zoom/install-use-remove' },
						{ label: 'Support', slug: 'zoom/support' },
					],
				},
				{
					label: 'Product Notes',
					items: [{ label: 'Data and Privacy Summary', slug: 'product/data-and-privacy' }],
				},
			],
		}),
	],
});
