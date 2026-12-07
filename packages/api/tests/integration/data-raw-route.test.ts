/**
 * INTEGRATION TEST: POST /data/raw (src/routes/data/index.ts)
 *
 * Boots the data router in-memory with Postgres and Athena mocked. The input rules are
 * covered by tests/unit/routes/data-raw-validate.test.ts; this file covers the wiring:
 * bad input never reaches Postgres or Athena, and a query that doesn't finish cleanly
 * is cancelled rather than left running.
 */

const pgQuery = jest.fn();
const startQueryExecution = jest.fn();
const getQueryExecution = jest.fn();
const stopQueryExecution = jest.fn();
const getQueryResults = jest.fn();

const awsCall = (fn: jest.Mock) => (params: unknown) => ({ promise: () => fn(params) });

jest.mock("../../src/database", () => ({
  rootPgPool: { query: (...a: unknown[]) => pgQuery(...a) },
}));
jest.mock("aws-sdk", () => ({
  __esModule: true,
  default: {
    Athena: jest.fn().mockImplementation(() => ({
      startQueryExecution: awsCall(startQueryExecution),
      getQueryExecution: awsCall(getQueryExecution),
      stopQueryExecution: awsCall(stopQueryExecution),
      getQueryResults: awsCall(getQueryResults),
    })),
  },
}));

import express from "express";
import request from "supertest";
import dataRouter from "../../src/routes/data";

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/data", dataRouter);
  return app;
}

const validBody = { longitude: 35.5, latitude: 33.9, variable: "tasmax", warmingScenario: "1.5" };
const gridRow = { md5_hash: "0123456789abcdef0123456789abcdef", lon: 35.5, lat: 33.9 };

beforeEach(() => {
  for (const fn of [
    pgQuery,
    startQueryExecution,
    getQueryExecution,
    stopQueryExecution,
    getQueryResults,
  ]) {
    fn.mockReset();
  }
  pgQuery.mockResolvedValue({ rows: [gridRow] });
  startQueryExecution.mockResolvedValue({ QueryExecutionId: "q-1" });
  stopQueryExecution.mockResolvedValue({});
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it("rejects an injection attempt with 400 before touching Postgres or Athena", async () => {
  const res = await request(buildApp())
    .post("/data/raw")
    .send({ ...validBody, variable: "tasmax' OR '1'='1" });
  expect(res.status).toBe(400);
  expect(pgQuery).not.toHaveBeenCalled();
  expect(startQueryExecution).not.toHaveBeenCalled();
});

it("returns the data and does not cancel a query that succeeded", async () => {
  getQueryExecution.mockResolvedValue({ QueryExecution: { Status: { State: "SUCCEEDED" } } });
  getQueryResults.mockResolvedValue({
    ResultSet: { Rows: [{}, { Data: [{}, {}, {}, { VarCharValue: "[1,2,3]" }] }] },
  });
  const res = await request(buildApp()).post("/data/raw").send(validBody);
  expect(res.status).toBe(200);
  expect(res.body.count).toBe(3);
  expect(startQueryExecution.mock.calls[0][0].QueryString).toContain("variable = 'tasmax'");
  expect(stopQueryExecution).not.toHaveBeenCalled();
});

it("cancels the query when polling fails", async () => {
  getQueryExecution.mockRejectedValue(new Error("ThrottlingException"));
  const res = await request(buildApp()).post("/data/raw").send(validBody);
  expect(res.status).toBe(500);
  expect(stopQueryExecution).toHaveBeenCalledWith({ QueryExecutionId: "q-1" });
});
