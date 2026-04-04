import { env, SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker, { type Env } from '../src/index';

describe('Download worker route fallback behavior', () => {
	it('returns structured JSON 404 for unknown API routes (unit style)', async () => {
		const request = new Request('http://example.com/unknown');
		const response = await worker.fetch(request, env as unknown as Env);

		expect(response.status).toBe(404);
		expect(await response.text()).toMatchInlineSnapshot(
			`"{\"error\":\"ROUTE_NOT_FOUND\",\"message\":\"No route matches this path.\"}"`,
		);
	});

	it('returns structured JSON 404 for unknown API routes (integration style)', async () => {
		const response = await SELF.fetch('https://example.com/unknown');
		expect(response.status).toBe(404);
		expect(await response.text()).toMatchInlineSnapshot(
			`"{\"error\":\"ROUTE_NOT_FOUND\",\"message\":\"No route matches this path.\"}"`,
		);
	});
});
