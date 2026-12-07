import { createHash } from "crypto";

import * as types from "./types";
import { redisClient } from "../../database";
import { request } from "./request";

const debug = require("debug")("api-users");

// v2: entries are keyed by client ID plus a hash of the secret and audience, so a cached
// token is only ever returned to a caller who presents the same secret.
const KEY = "api-users-v2";

type Auth0TokenResponse = {
  access_token?: string;
  scope: string;
  expires_in: number;
  token_type: string;
  error?: string;
  error_description?: string;
};

// Auth0 error codes that mean the client ID or secret is wrong.
const CREDENTIAL_ERRORS = new Set(["access_denied", "invalid_client", "unauthorized_client"]);

export class InvalidClientError extends Error {
  constructor() {
    super("Invalid client credentials");
    this.name = "InvalidClientError";
  }
}

/**
 * Fetch a fresh token from Auth0 with the client-credentials grant. Never cached.
 * Throws InvalidClientError when Auth0 doesn't return a token (for example, a wrong secret).
 */
export async function fetchToken(
  clientId: string,
  clientSecret: string,
  audience: string,
): Promise<types.ApiUser> {
  const postData = JSON.stringify({
    client_id: clientId,
    client_secret: clientSecret,
    audience: audience,
    grant_type: "client_credentials",
  });

  const result = await request<Auth0TokenResponse>("/oauth/token", "POST", postData);
  if (!result.access_token) {
    debug("Auth0 returned no token for %o: %o", clientId, result.error);
    // Only a credentials problem is the caller's fault. Anything else (rate limiting, an
    // Auth0 outage) is a server error, so callers with good credentials know to retry.
    if (result.error && CREDENTIAL_ERRORS.has(result.error)) {
      throw new InvalidClientError();
    }
    throw new Error(`Auth0 token request failed: ${result.error ?? "no access_token returned"}`);
  }
  return {
    access_token: result.access_token,
    scope: result.scope,
    token_type: result.token_type,
    expires_at: new Date(new Date().getTime() + result.expires_in * 1000),
  };
}

export function cacheKey(clientId: string, clientSecret: string, audience: string): string {
  const digest = createHash("sha256").update(`${clientSecret}\n${audience}`).digest("hex");
  return `${clientId}-${digest}`;
}

/**
 * Return a token for an API client, reusing a cached one only when the caller presented
 * the same client ID, secret and audience that produced it.
 */
export async function verify(
  clientId: string,
  clientSecret: string,
  audience: string,
): Promise<types.ApiUser> {
  debug("Input: %o", clientId);

  const field = cacheKey(clientId, clientSecret, audience);
  const cached = await redisClient.HGET(KEY, field);

  if (cached) {
    const results = JSON.parse(cached) as types.ApiUser;
    if (
      results.access_token &&
      results.expires_at !== null &&
      new Date(results.expires_at) > new Date()
    ) {
      debug("Output (cached) for %o", clientId);
      return { ...results };
    }
  }

  const results = await fetchToken(clientId, clientSecret, audience);
  await redisClient.HSET(KEY, field, JSON.stringify(results));

  debug("Output (fresh) for %o", clientId);
  return { ...results };
}
