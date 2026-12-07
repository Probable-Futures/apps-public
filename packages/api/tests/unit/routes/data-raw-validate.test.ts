/**
 * routes/data/validate.ts: POST /data/raw puts these values into an Athena SQL string,
 * so anything that isn't a plain identifier or number must be rejected.
 */
import { isGridHash, parseRawDataRequest } from "../../../src/routes/data/validate";

const valid = { longitude: 35.5, latitude: 33.9, variable: "tasmax", warmingScenario: "1.5" };

describe("parseRawDataRequest", () => {
  it("accepts what the factbook sends", () => {
    for (const warmingScenario of ["0.5", "1.0", "1.5", "2.0", "2.5", "3.0"]) {
      const result = parseRawDataRequest({ ...valid, warmingScenario });
      expect(result).toEqual({ ok: true, value: { ...valid, warmingScenario } });
    }
  });

  it("accepts numeric scenarios and string coordinates", () => {
    const result = parseRawDataRequest({
      longitude: "-122.4",
      latitude: "37.8",
      variable: "tasmax",
      warmingScenario: 2,
    });
    expect(result).toEqual({
      ok: true,
      value: { longitude: -122.4, latitude: 37.8, variable: "tasmax", warmingScenario: "2.0" },
    });
  });

  it.each([
    ["a quote in variable", { variable: "tasmax' OR '1'='1" }],
    ["SQL in variable", { variable: "tasmax; DROP TABLE x" }],
    ["uppercase variable", { variable: "TASMAX" }],
    ["empty variable", { variable: "" }],
    ["non-string variable", { variable: 42 }],
    ["a quote in scenario", { warmingScenario: "1.5' --" }],
    ["text scenario", { warmingScenario: "high" }],
    ["missing scenario", { warmingScenario: undefined }],
    ["longitude out of range", { longitude: 181 }],
    ["latitude out of range", { latitude: -91 }],
    ["non-numeric coordinate", { longitude: "east" }],
    ["NaN coordinate", { latitude: Number.NaN }],
  ])("rejects %s", (_label, override) => {
    expect(parseRawDataRequest({ ...valid, ...override }).ok).toBe(false);
  });

  it("rejects a non-object body", () => {
    expect(parseRawDataRequest(null).ok).toBe(false);
    expect(parseRawDataRequest("tasmax").ok).toBe(false);
  });
});

describe("isGridHash", () => {
  it("accepts a 32-character lowercase md5 hex string only", () => {
    expect(isGridHash("0123456789abcdef0123456789abcdef")).toBe(true);
    expect(isGridHash("0123456789abcdef0123456789abcde")).toBe(false);
    expect(isGridHash("0123456789abcdef0123456789abcdeg")).toBe(false);
    expect(isGridHash("x' OR '1'='1")).toBe(false);
    expect(isGridHash(undefined)).toBe(false);
  });
});
