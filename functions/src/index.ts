import * as functions from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import axios, { type AxiosError } from 'axios';
import * as crypto from 'crypto';
import { URL } from 'url';
import {
  HttpsError,
  onCall,
  onRequest,
  type CallableRequest,
  type Request,
} from 'firebase-functions/v2/https';

const DEFAULT_ZOOM_OAUTH_BASE_URL = 'https://zoom.us';
const DEFAULT_ZOOM_API_BASE_URL = 'https://api.zoom.us';
const STATE_TTL_MS = 15 * 60 * 1000;

initializeApp();

const firestore = getFirestore();

type BrowserResponse = {
  redirectUrl?: string;
  statusCode?: number;
  html?: string;
};

type BrowserResponseWriter = {
  status(code: number): BrowserResponseWriter;
  set(field: string, value: string): BrowserResponseWriter;
  contentType(contentType: string): BrowserResponseWriter;
  send(body: string): void;
};

type StoredInstallState = {
  state: string;
  verifier: string;
  createdAt: number;
};

type FirestoreDocSnapshotLike = {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
};

type FirestoreDocRefLike = {
  get(): Promise<FirestoreDocSnapshotLike>;
  set(data: StoredInstallState): Promise<unknown>;
  delete(): Promise<unknown>;
};

type FirestoreLike = {
  collection(name: string): {
    doc(id: string): FirestoreDocRefLike;
  };
};

type LoggerLike = {
  error(message: string, data?: Record<string, unknown>): void;
};

type RedirectDeps = {
  firestoreDb: FirestoreLike;
  exchangeCodeForToken: (code: string, verifier: string) => Promise<string>;
  exchangeCodeForTokenStateless: (code: string) => Promise<string>;
  fetchDeeplink: (token: string) => Promise<string>;
  logger: LoggerLike;
  now: () => number;
};

const rand = (fmt: BufferEncoding | undefined, depth = 32) =>
  crypto.randomBytes(depth).toString(fmt);

export const base64URL = (buffer: Buffer) =>
  buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

export const createCodeChallenge = (verifier: string) =>
  base64URL(crypto.createHash('sha256').update(verifier).digest());

const getZoomBaseUrls = () => ({
  oauthBaseUrl: process.env.ZM_OAUTH_BASE_URL || DEFAULT_ZOOM_OAUTH_BASE_URL,
  apiBaseUrl: process.env.ZM_API_BASE_URL || DEFAULT_ZOOM_API_BASE_URL,
});

const requireEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable "${name}"`);
  }
  return value;
};

const getConfig = () => {
  const { oauthBaseUrl, apiBaseUrl } = getZoomBaseUrls();
  return {
    oauthBaseUrl,
    apiBaseUrl,
    clientId: requireEnv('ZM_CLIENT_ID'),
    clientSecret: requireEnv('ZM_CLIENT_SECRET'),
    redirectUrl: requireEnv('ZM_REDIRECT_URL'),
  };
};

const getDeeplink = async (token: string) => {
  const { apiBaseUrl } = getConfig();
  const { data } = await axios({
    method: 'POST',
    baseURL: apiBaseUrl,
    url: '/v2/zoomapp/deeplink',
    data: {
      action: JSON.stringify({
        url: '/',
        role_name: 'Owner',
        verified: 1,
        role_id: 0,
      }),
    },
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!data?.deeplink || typeof data.deeplink !== 'string') {
    throw new Error('Zoom deeplink response did not include a deeplink URL.');
  }

  return data.deeplink;
};

const getToken = async (code: string, verifier: string) => {
  const { oauthBaseUrl, redirectUrl, clientId, clientSecret } = getConfig();
  const { data } = await axios({
    method: 'POST',
    baseURL: oauthBaseUrl,
    url: '/oauth/token',
    data: new URLSearchParams({
      code,
      redirect_uri: redirectUrl,
      code_verifier: verifier,
      grant_type: 'authorization_code',
    }).toString(),
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    auth: {
      username: clientId,
      password: clientSecret,
    },
  });

  if (!data?.access_token || typeof data.access_token !== 'string') {
    throw new Error('Zoom token response did not include an access token.');
  }

  return data.access_token;
};

// Used when no code_challenge was sent in the authorization URL (stateless/direct URL flow).
const getTokenStateless = async (code: string) => {
  const { oauthBaseUrl, redirectUrl, clientId, clientSecret } = getConfig();
  const { data } = await axios({
    method: 'POST',
    baseURL: oauthBaseUrl,
    url: '/oauth/token',
    data: new URLSearchParams({
      code,
      redirect_uri: redirectUrl,
      grant_type: 'authorization_code',
    }).toString(),
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    auth: {
      username: clientId,
      password: clientSecret,
    },
  });

  if (!data?.access_token || typeof data.access_token !== 'string') {
    throw new Error('Zoom token response did not include an access token.');
  }

  return data.access_token;
};

const getQueryString = (value: unknown) =>
  typeof value === 'string' ? value : null;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderHtmlPage = (title: string, body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 0; background: #f7f9fc; color: #1f2937; }
      main { max-width: 560px; margin: 8vh auto; background: white; padding: 32px; border-radius: 16px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08); }
      h1 { margin-top: 0; }
      p { line-height: 1.5; }
      a { color: #0f6cbd; }
    </style>
  </head>
  <body>
    <main>
      ${body}
    </main>
  </body>
</html>`;

const renderStatusPage = (args: {
  statusCode: number;
  title: string;
  message: string;
  hint: string;
}) => {
  const moodEmoji = args.statusCode === 404 ? '(=^.^=)' : '(>_<)';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(`${args.statusCode} ${args.title}`)}</title>
    <style>
      :root {
        --haven-bg: #ffffff;
        --haven-surface: #f8fafc;
        --haven-text: #1a1a2e;
        --haven-text-secondary: #3d3d56;
        --haven-primary: #1e3a5f;
        --haven-danger: #b91c1c;
        --haven-danger-bg: #fef2f2;
        --haven-danger-border: #fca5a5;
        --haven-radius-lg: 14px;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
        font-family: "Segoe UI", "Noto Sans", system-ui, sans-serif;
        background: radial-gradient(circle at top right, rgba(30, 58, 95, 0.08), transparent 40%), var(--haven-bg);
        color: var(--haven-text);
      }
      .card {
        width: min(680px, 100%);
        border-radius: var(--haven-radius-lg);
        border: 1px solid var(--haven-danger-border);
        background: var(--haven-danger-bg);
        box-shadow: 0 14px 32px rgba(26, 26, 46, 0.08);
        overflow: hidden;
      }
      .header {
        padding: 20px 24px;
        border-bottom: 1px solid rgba(252, 165, 165, 0.6);
        background: rgba(255, 255, 255, 0.66);
      }
      .status {
        margin: 0;
        color: var(--haven-danger);
        font-size: 32px;
        line-height: 1.1;
      }
      .body {
        padding: 20px 24px 24px;
      }
      .message {
        margin: 0;
        color: var(--haven-text-secondary);
        line-height: 1.6;
        font-size: 16px;
      }
      .hint {
        margin-top: 14px;
        padding: 12px 14px;
        border-radius: 10px;
        border: 1px solid rgba(30, 58, 95, 0.16);
        background: var(--haven-surface);
        color: var(--haven-primary);
        font-size: 14px;
      }
      .footer {
        margin-top: 14px;
        font-size: 14px;
        color: var(--haven-text-secondary);
      }
      code {
        background: rgba(30, 58, 95, 0.08);
        padding: 0 6px;
        border-radius: 6px;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <header class="header">
        <h1 class="status">${args.statusCode} ${escapeHtml(args.title)} ${moodEmoji}</h1>
      </header>
      <section class="body">
        <p class="message">${escapeHtml(args.message)}</p>
        <p class="hint">${escapeHtml(args.hint)}</p>
        <p class="footer">Try <code>/install</code> or <code>/redirectURL</code> if you are testing valid install flow endpoints.</p>
      </section>
    </main>
  </body>
</html>`;
};

const htmlError = (
  statusCode: number,
  title: string,
  message: string
): BrowserResponse => ({
  statusCode,
  html: renderHtmlPage(
    title,
    `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>`
  ),
});

const htmlZoomLaunchFallback = (deeplink: string): BrowserResponse => ({
  html: renderHtmlPage(
    'Opening Zoom',
    `<h1>Opening Zoom</h1><p>If Zoom did not open automatically, use this link:</p><p><a href="${escapeHtml(deeplink)}">Open in Zoom</a></p>`
  ),
});

const htmlInstallApiStatus = (
  statusCode: 403 | 404,
  title: string,
  message: string,
  hint: string
): BrowserResponse => ({
  statusCode,
  html: renderStatusPage({
    statusCode,
    title,
    message,
    hint,
  }),
});

const parseStateUid = (stateQuery: string) => {
  const separatorIndex = stateQuery.lastIndexOf(':');
  if (separatorIndex <= 0 || separatorIndex === stateQuery.length - 1) {
    return null;
  }

  return {
    state: stateQuery,
    uid: stateQuery.slice(separatorIndex + 1),
  };
};

const validateStoredState = (
  data: Record<string, unknown> | undefined,
  stateQuery: string,
  now: number
): BrowserResponse | { verifier: string } => {
  if (!data) {
    return htmlError(
      400,
      'Authentication Error',
      'Install state was not found.'
    );
  }

  const state = typeof data.state === 'string' ? data.state : null;
  const verifier = typeof data.verifier === 'string' ? data.verifier : null;
  const createdAt = typeof data.createdAt === 'number' ? data.createdAt : null;

  if (!state || state !== stateQuery) {
    return htmlError(401, 'Authentication Error', 'State validation failed.');
  }

  if (!verifier) {
    return htmlError(
      400,
      'Authentication Error',
      'Code verifier was missing for this install attempt.'
    );
  }

  if (createdAt !== null && now - createdAt > STATE_TTL_MS) {
    return htmlError(
      401,
      'Authentication Error',
      'This install attempt expired. Please start the Zoom app install again.'
    );
  }

  return { verifier };
};

const isBrowserResponse = (
  value: BrowserResponse | { verifier: string }
): value is BrowserResponse =>
  'redirectUrl' in value || 'statusCode' in value || 'html' in value;

const serializeAxiosError = (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    return {
      message: error instanceof Error ? error.message : String(error),
    };
  }

  const axiosError = error as AxiosError;
  return {
    message: axiosError.message,
    code: axiosError.code,
    status: axiosError.response?.status,
    statusText: axiosError.response?.statusText,
    data: axiosError.response?.data,
    url: axiosError.config?.url,
    method: axiosError.config?.method,
    baseURL: axiosError.config?.baseURL,
  };
};

export const buildInstallUrl = (args: {
  uid: string;
  clientId: string;
  redirectUrl: string;
  oauthBaseUrl: string;
  stateToken: string;
  verifier: string;
}) => {
  const state = `${args.stateToken}:${args.uid}`;
  const url = new URL('/oauth/authorize', args.oauthBaseUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', args.clientId);
  url.searchParams.set('redirect_uri', args.redirectUrl);
  url.searchParams.set('code_challenge', createCodeChallenge(args.verifier));
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('state', state);

  return {
    url: url.href,
    state,
    verifier: args.verifier,
  };
};

export const createRedirectHandler = (deps: RedirectDeps) => {
  return async (req: Request): Promise<BrowserResponse> => {
    const code = getQueryString(req.query.code);
    const stateQuery = getQueryString(req.query.state);

    if (!code) {
      return htmlError(
        400,
        'Authentication Error',
        'Missing query parameter "code".'
      );
    }

    // Stateless path: no state parameter means the authorization URL was used
    // directly without going through the install() callable. No PKCE or CSRF
    // validation is possible, but this is acceptable since the user controlled
    // the entire browser flow themselves.
    if (!stateQuery) {
      try {
        const accessToken = await deps.exchangeCodeForTokenStateless(code);
        const deeplink = await deps.fetchDeeplink(accessToken);
        return { redirectUrl: deeplink };
      } catch (error) {
        deps.logger.error(
          'Zoom OAuth redirect failed (stateless)',
          serializeAxiosError(error)
        );
        const fallbackMessage =
          'Zoom completed the install, but the app launch handoff failed. Please try again or review the function logs for the upstream Zoom error.';
        return htmlError(502, 'Unable To Open Zoom', fallbackMessage);
      }
    }

    const parsedState = parseStateUid(stateQuery);
    if (!parsedState) {
      return htmlError(
        400,
        'Authentication Error',
        'Firebase UID was not found in the state parameter.'
      );
    }

    const userDoc = await deps.firestoreDb
      .collection('users')
      .doc(parsedState.uid)
      .get();
    if (!userDoc.exists) {
      return htmlError(
        400,
        'Authentication Error',
        'Install state was not found.'
      );
    }

    const stateCheck = validateStoredState(
      userDoc.data(),
      stateQuery,
      deps.now()
    );
    if (isBrowserResponse(stateCheck)) {
      return stateCheck;
    }

    try {
      const accessToken = await deps.exchangeCodeForToken(
        code,
        stateCheck.verifier
      );
      const deeplink = await deps.fetchDeeplink(accessToken);

      await deps.firestoreDb.collection('users').doc(parsedState.uid).delete();

      return {
        redirectUrl: deeplink,
      };
    } catch (error) {
      deps.logger.error(
        'Zoom OAuth redirect failed',
        serializeAxiosError(error)
      );

      const fallbackMessage =
        'Zoom completed the install, but the app launch handoff failed. Please try again or review the function logs for the upstream Zoom error.';
      return htmlError(502, 'Unable To Open Zoom', fallbackMessage);
    }
  };
};

const sendBrowserResponse = (
  browserResponse: BrowserResponse,
  res: BrowserResponseWriter
) => {
  if (browserResponse.redirectUrl) {
    res
      .status(303)
      .set('Location', browserResponse.redirectUrl)
      .send(htmlZoomLaunchFallback(browserResponse.redirectUrl).html || '');
    return;
  }

  res
    .status(browserResponse.statusCode || 200)
    .contentType('text/html; charset=utf-8')
    .send(browserResponse.html || '');
};

export const install = onCall(async (req: CallableRequest) => {
  if (!req.auth?.uid) {
    throw new HttpsError(
      'unauthenticated',
      'A signed-in Firebase user is required.'
    );
  }

  const { clientId, redirectUrl, oauthBaseUrl } = getConfig();
  const verifier = rand('ascii');
  const installRequest = buildInstallUrl({
    uid: req.auth.uid,
    clientId,
    redirectUrl,
    oauthBaseUrl,
    stateToken: rand('base64'),
    verifier,
  });

  const payload: StoredInstallState = {
    state: installRequest.state,
    verifier: installRequest.verifier,
    createdAt: Date.now(),
  };

  await firestore.collection('users').doc(req.auth.uid).set(payload);

  functions.logger.info('Generated Zoom install URL', {
    uid: req.auth.uid,
    redirectUrl,
    oauthBaseUrl,
  });

  return installRequest.url;
});

const redirectHandler = createRedirectHandler({
  firestoreDb: firestore as FirestoreLike,
  exchangeCodeForToken: getToken,
  exchangeCodeForTokenStateless: getTokenStateless,
  fetchDeeplink: getDeeplink,
  logger: functions.logger,
  now: () => Date.now(),
});

export const redirectURL = onRequest({ cors: true }, async (req, res) => {
  const browserResponse = await redirectHandler(req);
  sendBrowserResponse(browserResponse, res);
});

export const installApiFallback = onRequest(async (req, res) => {
  const pathname = req.path || req.url || '/';
  const isForbiddenPath =
    pathname.startsWith('/internal') || pathname.startsWith('/admin');

  if (isForbiddenPath) {
    sendBrowserResponse(
      htmlInstallApiStatus(
        403,
        'Forbidden',
        'You found a locked hallway in the install API dungeon.',
        'Only approved install routes are accessible from the public internet.'
      ),
      res
    );
    return;
  }

  sendBrowserResponse(
    htmlInstallApiStatus(
      404,
      'Not Found',
      'This install-api route does not exist.',
      'Double-check the URL. If you came from an old bookmark, update it and try again.'
    ),
    res
  );
});
