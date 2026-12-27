import { env, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker, { type Env } from '../src/index';

describe('Download worker route fallback behavior', () => {
	it('keeps upload links and downloaded content out of caches', async () => {
		const upload = await SELF.fetch('https://example.com/upload', {
			method: 'POST', body: JSON.stringify({ content: 'synthetic' }),
		});
		expect(upload.status).toBe(200);
		expect(upload.headers.get('Cache-Control')).toContain('no-store');
		const { url } = await upload.json<{ url: string }>();
		const response = await SELF.fetch(url);
		expect(response.headers.get('Cache-Control')).toContain('no-store');
		expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
		expect(await response.text()).toBe('synthetic');
	});

	it('rejects expired data even when KV still returns the file', async () => {
		await (env as unknown as Env).FILE_KV.put('expired', JSON.stringify({
			files: [{ content: 'private' }], expiresAt: Date.now() - 1,
		}));
		const response = await SELF.fetch('https://example.com/download?id=expired');
		expect(response.status).toBe(404);
		expect(response.headers.get('Cache-Control')).toContain('no-store');
		expect(await response.text()).not.toContain('private');
	});

	it('returns structured JSON 404 for unknown API routes (unit style)', async () => {
		const request = new Request('http://example.com/unknown');
		const response = await worker.fetch(request, env as unknown as Env);

		expect(response.status).toBe(404);
		expect(await response.text()).toMatchInlineSnapshot(`"{\"error\":\"ROUTE_NOT_FOUND\",\"message\":\"No route matches this path.\"}"`);
	});

	it('returns structured JSON 404 for unknown API routes (integration style)', async () => {
		const response = await SELF.fetch('https://example.com/unknown');
		expect(response.status).toBe(404);
		expect(await response.text()).toMatchInlineSnapshot(`"{\"error\":\"ROUTE_NOT_FOUND\",\"message\":\"No route matches this path.\"}"`);
	});
});
