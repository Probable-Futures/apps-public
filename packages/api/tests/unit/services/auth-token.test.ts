/**
 * services/auth/token.ts: the token cache must only hand a cached token back to a caller
 * who presents the same client secret (and audience) that produced it.
 */
const store = new Map<string, Map<string, string>>();
const redisClient = {
  HGET: jest.fn(async (key: string, field: string) => store.get(key)?.get(field)),
  HSET: jest.fn(async (key: string, field: string, value: string) => {
    if (!store.has(key)) store.set(key, new Map());
    store.get(key)!.set(field, value);
    return 1;
  }),
};
jest.mock("../../../src/database", () => ({ redisClient }));

const request = jest.fn();
jest.mock("../../../src/services/auth/request", () => ({
  request: (...a: unknown[]) => request(...a),
}));

import { cacheKey, fetchToken, InvalidClientError, verify } from "../../../src/services/auth/token";

const AUDIENCE = "https://graphql.example.test";
const okToken = (token: string) => ({
  access_token: token,
  scope: "statistics:read",
  token_type: "Bearer",
  expires_in: 3600,
});

beforeEach(() => {
  store.clear();
  request.mockReset();
  redisClient.HGET.mockClear();
  redisClient.HSET.mockClear();
});

describe("cacheKey", () => {
  it("differs when the secret or audience differs", () => {
    const base = cacheKey("client-a", "secret-1", AUDIENCE);
    expect(cacheKey("client-a", "secret-2", AUDIENCE)).not.toBe(base);
    expect(cacheKey("client-a", "secret-1", "https://other.test")).not.toBe(base);
    expect(base).toMatch(/^client-a-[0-9a-f]{64}$/);
    expect(base).not.toContain("secret-1");
  });
});

describe("fetchToken", () => {
  it("throws InvalidClientError when Auth0 returns no token", async () => {
    request.mockResolvedValue({ error: "access_denied", error_description: "Unauthorized" });
    await expect(fetchToken("client-a", "wrong", AUDIENCE)).rejects.toBeInstanceOf(
      InvalidClientError,
    );
  });
});

describe("fetchToken on other Auth0 errors", () => {
  it("throws a plain error (not InvalidClientError) when Auth0 is rate limiting", async () => {
    request.mockResolvedValue({ error: "too_many_requests" });
    const err = await fetchToken("client-a", "secret", AUDIENCE).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(InvalidClientError);
    expect(String(err.message)).toContain("too_many_requests");
  });
});

describe("verify", () => {
  it("reuses a cached token only for the same secret", async () => {
    request.mockResolvedValueOnce(okToken("token-for-real-secret"));
    const first = await verify("client-a", "real-secret", AUDIENCE);
    expect(first.access_token).toBe("token-for-real-secret");

    // Same secret: served from cache, no second Auth0 call.
    const again = await verify("client-a", "real-secret", AUDIENCE);
    expect(again.access_token).toBe("token-for-real-secret");
    expect(request).toHaveBeenCalledTimes(1);

    // Wrong secret: never sees the cached token; Auth0 is asked and refuses.
    request.mockResolvedValueOnce({ error: "access_denied" });
    await expect(verify("client-a", "guess", AUDIENCE)).rejects.toBeInstanceOf(InvalidClientError);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not cache a failed lookup", async () => {
    request.mockResolvedValueOnce({ error: "access_denied" });
    await expect(verify("client-b", "guess", AUDIENCE)).rejects.toBeInstanceOf(InvalidClientError);
    expect(redisClient.HSET).not.toHaveBeenCalled();
  });

  it("fetches a new token when the cached one has expired", async () => {
    const field = cacheKey("client-c", "s", AUDIENCE);
    store.set(
      "api-users-v2",
      new Map([
        [
          field,
          JSON.stringify({
            access_token: "old",
            scope: "",
            token_type: "Bearer",
            expires_at: new Date(Date.now() - 1000),
          }),
        ],
      ]),
    );
    request.mockResolvedValueOnce(okToken("new"));
    const result = await verify("client-c", "s", AUDIENCE);
    expect(result.access_token).toBe("new");
  });
});
