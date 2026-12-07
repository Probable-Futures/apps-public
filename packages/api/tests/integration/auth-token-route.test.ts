/**
 * INTEGRATION TEST: GET /auth/token (src/routes/auth)
 *
 * Boots the auth router in-memory with the token service mocked. The cache rules are
 * covered by tests/unit/services/auth-token.test.ts; this file covers the route: bad
 * credentials get 401, other failures get a 500 with a fixed message (no error details).
 */

const verify = jest.fn();

jest.mock("../../src/services/auth/token", () => {
  const actual = jest.requireActual("../../src/services/auth/token");
  return { ...actual, verify: (...a: unknown[]) => verify(...a) };
});

import express from "express";
import request from "supertest";
import authRouter from "../../src/routes/auth";
import { InvalidClientError } from "../../src/services/auth/token";

function buildApp() {
  const app = express();
  app.use("/auth", authRouter);
  return app;
}

const basic = (id: string, secret: string) =>
  "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");

beforeEach(() => {
  verify.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it("returns 201 with the token for valid credentials", async () => {
  verify.mockResolvedValue({
    access_token: "t",
    token_type: "Bearer",
    scope: "",
    expires_at: null,
  });
  const res = await request(buildApp()).get("/auth/token").set("Authorization", basic("id", "s"));
  expect(res.status).toBe(201);
  expect(res.body.access_token).toBe("t");
});

it("returns 401 for wrong credentials", async () => {
  verify.mockRejectedValue(new InvalidClientError());
  const res = await request(buildApp())
    .get("/auth/token")
    .set("Authorization", basic("id", "wrong"));
  expect(res.status).toBe(401);
  expect(res.text).not.toContain("access_token");
});

it("returns 500 with a fixed message for other failures", async () => {
  verify.mockRejectedValue(new Error("Auth0 token request failed: too_many_requests"));
  const res = await request(buildApp()).get("/auth/token").set("Authorization", basic("id", "s"));
  expect(res.status).toBe(500);
  expect(res.text).toBe("Could not generate a token.");
});

it("returns 401 without a Basic auth header", async () => {
  const res = await request(buildApp()).get("/auth/token");
  expect(res.status).toBe(401);
  expect(verify).not.toHaveBeenCalled();
});
