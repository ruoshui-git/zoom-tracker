/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

// export default {
// 	async fetch(request, env, ctx): Promise<Response> {
// 		return new Response('Hello World!');
// 	},
// } satisfies ExportedHandler<Env>;

export interface Env {
	FILE_KV: KVNamespace;
	ALLOWED_ORIGINS?: string;
}

type FileItem = {
	content: string;
	filename: string;
	type: string;
};

type UploadRequest =
	| {
			content: string;
			filename?: string;
			type?: string;
	  }
	| {
			files: FileItem[];
	  };

type StoredPayload = {
	files: FileItem[];
	expiresAt?: number;
};

const ttlSeconds = 300;

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		const origin = request.headers.get('Origin');
		const corsHeaders = buildCorsHeaders(origin, env.ALLOWED_ORIGINS);

		try {
			if (origin && !corsHeaders['Access-Control-Allow-Origin']) {
				return errorResponse(request, 403, 'ORIGIN_NOT_ALLOWED', 'Origin not allowed.', corsHeaders);
			}

			if (request.method === 'OPTIONS') {
				return new Response(null, { status: 200, headers: corsHeaders });
			}

			if (request.method !== 'GET' && request.method !== 'POST') {
				return errorResponse(request, 405, 'METHOD_NOT_ALLOWED', 'Only GET and POST methods are supported on this API.', corsHeaders);
			}

			// =========================
			// POST /upload
			// =========================
			if (request.method === 'POST' && url.pathname === '/upload') {
				try {
					const body = (await request.json()) as UploadRequest;

					let files: FileItem[];

					if ('files' in body) {
						files = body.files;
					} else {
						files = [
							{
								content: body.content,
								filename: body.filename ?? 'file.txt',
								type: body.type ?? 'text/plain',
							},
						];
					}

					const id = crypto.randomUUID();
					const payload: StoredPayload = { files, expiresAt: Date.now() + ttlSeconds * 1000 };

					await env.FILE_KV.put(id, JSON.stringify(payload), {
						expirationTtl: ttlSeconds,
					});

					return jsonResponse(
						{
							url: `${url.origin}/download?id=${id}`,
						},
						200,
						corsHeaders,
					);
				} catch {
					return errorResponse(request, 400, 'INVALID_REQUEST_BODY', 'Request body must be valid JSON upload payload.', corsHeaders);
				}
			}

			// =========================
			// GET /download?id=...
			// =========================
			if (request.method === 'GET' && url.pathname === '/download') {
				const id = url.searchParams.get('id');

				if (!id) {
					return errorResponse(request, 400, 'MISSING_ID', 'Missing required query parameter: id.', corsHeaders);
				}

				const data = (await env.FILE_KV.get(id, 'json')) as StoredPayload | null;

				if (!data || (data.expiresAt !== undefined && Date.now() >= data.expiresAt)) {
					return errorResponse(request, 404, 'EXPIRED_OR_INVALID', 'This download link is expired or invalid.', corsHeaders);
				}

				const files = data.files;

				if (files.length === 1) {
					const file = files[0];

					return new Response(file.content, {
						headers: {
							'Content-Type': `${file.type}; charset=utf-8`,
							'Content-Disposition': `attachment; filename="${file.filename}"`,
							...corsHeaders,
						},
					});
				}

				return errorResponse(request, 501, 'MULTI_FILE_NOT_IMPLEMENTED', 'Multiple file download is not implemented yet.', corsHeaders);
			}

			return errorResponse(request, 404, 'ROUTE_NOT_FOUND', 'No route matches this path.', corsHeaders);
		} catch {
			return errorResponse(request, 500, 'UNEXPECTED_ERROR', 'Unexpected worker error. Please retry or contact support.', corsHeaders);
		}
	},
};

// =========================
// Helpers
// =========================

function jsonResponse(data: unknown, status = 200, additionalHeaders: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			'Content-Type': 'application/json',
			...additionalHeaders,
		},
	});
}

function prefersHtmlResponse(request: Request): boolean {
	const accept = request.headers.get('Accept') ?? '';
	if (accept.includes('text/html')) {
		return true;
	}

	const secFetchDest = request.headers.get('Sec-Fetch-Dest') ?? '';
	if (secFetchDest === 'document') {
		return true;
	}

	const userAgent = request.headers.get('User-Agent') ?? '';
	return userAgent.includes('Mozilla/');
}

function renderStatusHtml(args: { status: number; code: string; message: string }): string {
	const mood = args.status === 404 ? '(._.)' : '(o_o)';
	return `<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>${args.status} ${args.code}</title>
		<style>
			:root {
				--haven-bg: #ffffff;
				--haven-surface: #f8fafc;
				--haven-text: #1a1a2e;
				--haven-text-secondary: #3d3d56;
				--haven-primary: #1e3a5f;
				--haven-danger-bg: #fef2f2;
				--haven-danger-border: #fca5a5;
				--haven-danger: #b91c1c;
			}
			body {
				margin: 0;
				min-height: 100vh;
				display: grid;
				place-items: center;
				padding: 24px;
				background: radial-gradient(circle at top left, rgba(30, 58, 95, 0.08), transparent 38%), var(--haven-bg);
				color: var(--haven-text);
				font-family: "Segoe UI", "Noto Sans", system-ui, sans-serif;
			}
			main {
				width: min(640px, 100%);
				background: var(--haven-danger-bg);
				border: 1px solid var(--haven-danger-border);
				border-radius: 14px;
				padding: 20px;
				box-shadow: 0 12px 28px rgba(26, 26, 46, 0.08);
			}
			h1 {
				margin: 0;
				color: var(--haven-danger);
				font-size: 28px;
			}
			p {
				margin: 12px 0 0;
				color: var(--haven-text-secondary);
				line-height: 1.6;
			}
			.hint {
				margin-top: 14px;
				border: 1px solid rgba(30, 58, 95, 0.16);
				background: var(--haven-surface);
				color: var(--haven-primary);
				border-radius: 10px;
				padding: 10px 12px;
				font-size: 14px;
			}
		</style>
	</head>
	<body>
		<main>
			<h1>${args.status} ${args.code} ${mood}</h1>
			<p>${args.message}</p>
			<p class="hint">This endpoint is for API file transfer routes only: /upload and /download.</p>
		</main>
	</body>
</html>`;
}

function errorResponse(
	request: Request,
	status: number,
	code: string,
	message: string,
	additionalHeaders: Record<string, string> = {},
): Response {
	if (prefersHtmlResponse(request)) {
		return new Response(renderStatusHtml({ status, code, message }), {
			status,
			headers: {
				'Content-Type': 'text/html; charset=utf-8',
				...additionalHeaders,
			},
		});
	}

	return jsonResponse(
		{
			error: code,
			message,
		},
		status,
		additionalHeaders,
	);
}

function buildCorsHeaders(origin: string | null, allowedOriginsRaw?: string): Record<string, string> {
	const allowedOrigins = (allowedOriginsRaw ?? '')
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean);

	const allowOrigin = origin && allowedOrigins.includes(origin) ? origin : '';

	const headers: Record<string, string> = {
		'Cache-Control': 'private, no-store',
		'Referrer-Policy': 'no-referrer',
		'X-Content-Type-Options': 'nosniff',
		'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
		'Access-Control-Allow-Headers': 'Content-Type',
		'Access-Control-Max-Age': '86400',
		Vary: 'Origin',
	};

	if (allowOrigin) {
		headers['Access-Control-Allow-Origin'] = allowOrigin;
	}

	return headers;
}
