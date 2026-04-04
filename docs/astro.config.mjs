// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://docs.attendflow.org',
	integrations: [
		starlight({
			title: 'AttendFlow Docs',
			defaultLocale: 'root',
			logo: {
				light: './src/assets/icon-light.png',
				dark: './src/assets/icon-dark.png',
				// alt: 'AttendFlow Logo',
			},
			sidebar: [
				{
					label: 'Getting Started',
					items: [
						{ label: 'Overview', slug: 'getting-started/overview' },
						{ label: 'Install and Launch', slug: 'getting-started/install-and-launch' },
						{ label: 'Global Settings', slug: 'getting-started/global-settings' },
						{ label: 'Key Concepts', slug: 'getting-started/key-concepts' },
						{ label: 'First Meeting Quick Run', slug: 'getting-started/first-meeting-quick-run' },
						{ label: 'Uninstalling AttendFlow', slug: 'getting-started/uninstalling' },
					],
				},
				{
					label: 'Meeting Panel',
					items: [
						{ label: 'Overview', slug: 'meeting-panel/overview' },
						{ label: 'Auto Attendance', slug: 'meeting-panel/auto-attendance' },
						{ label: 'Manual Attendance', slug: 'meeting-panel/manual-attendance' },
						{ label: 'Entry/Exit', slug: 'meeting-panel/entry-and-exit-log' },
						{ label: 'Raise Hand', slug: 'meeting-panel/raise-hand' },
						{ label: 'Troubleshooting', slug: 'meeting-panel/troubleshooting' },
					],
				},
				{
					label: 'Settings Panel',
					items: [
						{ label: 'Overview', slug: 'settings-panel/overview' },
						{ label: 'Roster Management', slug: 'settings-panel/roster-management' },
						{ label: 'Meeting Profiles', slug: 'settings-panel/meeting-profiles' },
						{ label: 'Name Matching', slug: 'settings-panel/name-matching' },
						{ label: 'Attendance Records', slug: 'settings-panel/attendance-records' },
						{ label: 'Import Attendance Records', slug: 'settings-panel/import-attendance-records' },
						{ label: 'Export Attendance Records', slug: 'settings-panel/export-attendance-records' },
						{ label: 'Global Settings', slug: 'settings-panel/global-settings' },
						{ label: 'Troubleshooting', slug: 'settings-panel/troubleshooting' },
					],
				},
				{
					label: 'Workflows',
					items: [
						{ label: 'First-Time Setup', slug: 'workflows/first-time-setup' },
						{ label: 'Generic Mode Workflow', slug: 'workflows/generic-mode-workflow' },
						{ label: 'Roster Mode Workflow', slug: 'workflows/roster-mode-workflow' },
						{ label: 'Name Matching Workflow', slug: 'workflows/name-matching-workflow' },
						{ label: 'Attendance Records Export Workflow', slug: 'workflows/attendance-records-export-workflow' },
						{ label: 'Attendance Records Import Workflow', slug: 'workflows/attendance-records-import-workflow' },
						{ label: 'Bulk Cleanup Workflow', slug: 'workflows/bulk-cleanup-workflow' },
					],
				},
				{
					label: 'Reference',
					items: [
						{ label: 'Glossary', slug: 'reference/glossary' },
						{ label: 'FAQ', slug: 'reference/faq' },
						{ label: 'Feature Matrix', slug: 'reference/feature-matrix' },
						{ label: 'Role Requirements', slug: 'reference/role-requirements' },
						{ label: 'Support', slug: 'reference/support' },
					],
				},
				{
					label: 'Technical Reference',
					items: [
						{ label: 'Attendance Records JSON Fields', slug: 'technical-reference/attendance-records-json-fields' },
						{ label: 'Attendance Records CSV Columns', slug: 'technical-reference/attendance-records-csv-columns' },
						{ label: 'Roster Import Fields', slug: 'technical-reference/roster-import-fields' },
						{ label: 'Name Matching Import Fields', slug: 'technical-reference/name-matching-import-fields' },
						{ label: 'Import and Export Behavior', slug: 'technical-reference/import-and-export-behavior' },
					],
				},
			],
		}),
	],
});
