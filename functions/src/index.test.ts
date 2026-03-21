import assert from "node:assert/strict";

import { buildInstallUrl, createCodeChallenge, createRedirectHandler } from "./index";

type StoredDoc = {
  exists: boolean;
  data?: Record<string, unknown>;
  deleted?: boolean;
};

const createFirestoreMock = (docs: Record<string, StoredDoc>) => ({
  collection: (name: string) => {
    assert.equal(name, "users");
    return {
      doc: (id: string) => ({
        async get() {
          const doc = docs[id];
          return {
            exists: Boolean(doc?.exists),
            data: () => doc?.data,
          };
        },
        async set(data: Record<string, unknown>) {
          docs[id] = { exists: true, data };
        },
        async delete() {
          if (docs[id]) {
            docs[id].deleted = true;
          }
        },
      }),
    };
  },
});

const createLogger = () => ({
  errorCalls: [] as Array<Record<string, unknown> | undefined>,
  error(_message: string, data?: Record<string, unknown>) {
    this.errorCalls.push(data);
  },
});

const run = async (name: string, fn: () => Promise<void> | void) => {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

const main = async () => {
  await run("createCodeChallenge matches the PKCE S256 example", () => {
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    assert.equal(
      createCodeChallenge(verifier),
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  await run("buildInstallUrl includes the expected Zoom OAuth parameters", () => {
    const result = buildInstallUrl({
      uid: "user-123",
      clientId: "client-123",
      redirectUrl: "https://example.com/redirectURL",
      oauthBaseUrl: "https://zoom.us",
      stateToken: "state-token",
      verifier: "verifier-value",
    });

    const url = new URL(result.url);
    assert.equal(url.origin, "https://zoom.us");
    assert.equal(url.pathname, "/oauth/authorize");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("client_id"), "client-123");
    assert.equal(
      url.searchParams.get("redirect_uri"),
      "https://example.com/redirectURL",
    );
    assert.equal(
      url.searchParams.get("code_challenge"),
      createCodeChallenge("verifier-value"),
    );
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("state"), "state-token:user-123");
  });

  await run("redirect handler rejects a missing code query parameter", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({}),
      exchangeCodeForToken: async () => "token",
      fetchDeeplink: async () => "https://example.com",
      logger,
      now: () => 1_700_000_000_000,
    });

    const response = await handler({
      query: { state: "abc:user-1" },
    } as never);

    assert.equal(response.statusCode, 400);
    assert.match(response.html ?? "", /Missing query parameter &quot;code&quot;/);
  });

  await run("redirect handler rejects malformed state", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({}),
      exchangeCodeForToken: async () => "token",
      fetchDeeplink: async () => "https://example.com",
      logger,
      now: () => 1_700_000_000_000,
    });

    const response = await handler({
      query: { code: "auth-code", state: "badstate" },
    } as never);

    assert.equal(response.statusCode, 400);
    assert.match(response.html ?? "", /Firebase UID was not found/);
  });

  await run("redirect handler rejects unknown user docs", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({}),
      exchangeCodeForToken: async () => "token",
      fetchDeeplink: async () => "https://example.com",
      logger,
      now: () => 1_700_000_000_000,
    });

    const response = await handler({
      query: { code: "auth-code", state: "state-token:user-1" },
    } as never);

    assert.equal(response.statusCode, 400);
    assert.match(response.html ?? "", /Install state was not found/);
  });

  await run("redirect handler rejects mismatched stored state", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({
        "user-1": {
          exists: true,
          data: {
            state: "different-state:user-1",
            verifier: "verifier",
            createdAt: 1_700_000_000_000,
          },
        },
      }),
      exchangeCodeForToken: async () => "token",
      fetchDeeplink: async () => "https://example.com",
      logger,
      now: () => 1_700_000_000_100,
    });

    const response = await handler({
      query: { code: "auth-code", state: "state-token:user-1" },
    } as never);

    assert.equal(response.statusCode, 401);
    assert.match(response.html ?? "", /State validation failed/);
  });

  await run("redirect handler rejects missing verifier", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({
        "user-1": {
          exists: true,
          data: {
            state: "state-token:user-1",
            createdAt: 1_700_000_000_000,
          },
        },
      }),
      exchangeCodeForToken: async () => "token",
      fetchDeeplink: async () => "https://example.com",
      logger,
      now: () => 1_700_000_000_100,
    });

    const response = await handler({
      query: { code: "auth-code", state: "state-token:user-1" },
    } as never);

    assert.equal(response.statusCode, 400);
    assert.match(response.html ?? "", /Code verifier was missing/);
  });

  await run("redirect handler exchanges the code and redirects to the deeplink", async () => {
    const logger = createLogger();
    const docs: Record<string, StoredDoc> = {
      "user-1": {
        exists: true,
        data: {
          state: "state-token:user-1",
          verifier: "stored-verifier",
          createdAt: 1_700_000_000_000,
        },
      },
    };

    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock(docs),
      exchangeCodeForToken: async (code, verifier) => {
        assert.equal(code, "auth-code");
        assert.equal(verifier, "stored-verifier");
        return "access-token";
      },
      fetchDeeplink: async (token) => {
        assert.equal(token, "access-token");
        return "https://zoom.us/launch/zoomapp/some-app";
      },
      logger,
      now: () => 1_700_000_000_100,
    });

    const response = await handler({
      query: { code: "auth-code", state: "state-token:user-1" },
    } as never);

    assert.equal(response.redirectUrl, "https://zoom.us/launch/zoomapp/some-app");
    assert.equal(docs["user-1"].deleted, true);
  });

  await run("redirect handler returns a browser-visible error when Zoom fails", async () => {
    const logger = createLogger();
    const handler = createRedirectHandler({
      firestoreDb: createFirestoreMock({
        "user-1": {
          exists: true,
          data: {
            state: "state-token:user-1",
            verifier: "stored-verifier",
            createdAt: 1_700_000_000_000,
          },
        },
      }),
      exchangeCodeForToken: async () => {
        throw new Error("token exchange failed");
      },
      fetchDeeplink: async () => "https://zoom.us/launch/zoomapp/some-app",
      logger,
      now: () => 1_700_000_000_100,
    });

    const response = await handler({
      query: { code: "auth-code", state: "state-token:user-1" },
    } as never);

    assert.equal(response.statusCode, 502);
    assert.match(response.html ?? "", /Unable To Open Zoom/);
    assert.equal(logger.errorCalls.length, 1);
  });
};

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
