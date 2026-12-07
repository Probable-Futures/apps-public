// Input checks for POST /data/raw. The values end up inside an Athena SQL string, so anything
// that isn't a plain identifier or number is rejected before a query is built.

export type RawDataRequest = {
  longitude: number;
  latitude: number;
  variable: string;
  warmingScenario: string;
};

export type ParseResult = { ok: true; value: RawDataRequest } | { ok: false; error: string };

// Climate variable names in the dataset are short lowercase identifiers, e.g. "tasmax".
const VARIABLE_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
// Warming scenarios are degrees as text, e.g. "0.5", "1.0", "3.0".
const SCENARIO_PATTERN = /^\d{1,2}(\.\d{1,2})?$/;
// Grid hashes come from our own database (md5 hex), checked anyway before they reach SQL.
const GRID_HASH_PATTERN = /^[0-9a-f]{32}$/;

const toCoordinate = (value: unknown, limit: number): number | null => {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
};

export function parseRawDataRequest(body: unknown): ParseResult {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const { longitude, latitude, variable, warmingScenario } = body as Record<string, unknown>;

  const lon = toCoordinate(longitude, 180);
  const lat = toCoordinate(latitude, 90);
  if (lon === null || lat === null) {
    return { ok: false, error: "longitude and latitude must be valid coordinates" };
  }

  if (typeof variable !== "string" || !VARIABLE_PATTERN.test(variable)) {
    return { ok: false, error: "variable is invalid" };
  }

  const scenario =
    typeof warmingScenario === "number" && Number.isFinite(warmingScenario)
      ? warmingScenario.toFixed(1)
      : warmingScenario;
  if (typeof scenario !== "string" || !SCENARIO_PATTERN.test(scenario)) {
    return { ok: false, error: "warmingScenario is invalid" };
  }

  return { ok: true, value: { longitude: lon, latitude: lat, variable, warmingScenario: scenario } };
}

export function isGridHash(value: unknown): value is string {
  return typeof value === "string" && GRID_HASH_PATTERN.test(value);
}
