import { describe, expect, it } from "@jest/globals";
import { utils } from "@probable-futures/lib";

import { exportMapAsHTML } from "./exportMap";

// Change maps show differences from the 0.5 °C baseline, so they have no data at 0.5 °C.
const CHANGE_MAP_ID = 40612; // Change in frequency of "1-in-100-year" storm
const LEVEL_MAP_ID = 40104; // Days above 32°C (90°F)

const base = { mapboxAccessToken: "pk.test-token", viewState: { zoom: 4 } };

const compareDegrees = (html: string) => ({
  before: /let degreesBefore = '([\d.]+)';/.exec(html)?.[1],
  after: /let degreesAfter = '([\d.]+)';/.exec(html)?.[1],
});

// The page's own handler for the levels a host sends with onDegreeChanged.
const pageCompareRule = (html: string) => {
  const match =
    /const isChangeMap = (true|false);\s*(function getCompareDegreesForMap[\s\S]*?\n {10}\})\n/.exec(
      html,
    );
  if (!match) throw Error("getCompareDegreesForMap is missing from the page.");
  return new Function(
    `const isChangeMap = ${match[1]};\n${match[2]}\nreturn getCompareDegreesForMap;`,
  )() as (before: number, after: number) => { degreeBefore: number; degreeAfter: number };
};

describe("change maps", () => {
  it("shows 1 °C in place of the 0.5 °C baseline on a comparison", async () => {
    const html = await exportMapAsHTML({
      ...base,
      datasetId: CHANGE_MAP_ID,
      compare: { scenarioBefore: 0.5, scenarioAfter: 2 },
    });
    expect(compareDegrees(html)).toEqual({ before: "1", after: "2" });
    expect(html).toContain('"dataKeyBefore":"data_1c"');
  });

  it("moves the after side to 1.5 °C when both sides would be 1 °C", async () => {
    const html = await exportMapAsHTML({
      ...base,
      datasetId: CHANGE_MAP_ID,
      compare: { scenarioBefore: 0.5, scenarioAfter: 1 },
    });
    expect(compareDegrees(html)).toEqual({ before: "1", after: "1.5" });
  });

  it("shows 1 °C in place of 0.5 °C on a simple map", async () => {
    const html = await exportMapAsHTML({ ...base, datasetId: CHANGE_MAP_ID, scenario: 0.5 });
    expect(html).toContain('"degrees":1,');
    expect(html).toContain('"dataKey":"data_1c"');
  });

  it("shows 1 °C for 0.5 °C sent with onDegreeChanged on a simple map", async () => {
    const html = await exportMapAsHTML({ ...base, datasetId: CHANGE_MAP_ID, scenario: 2 });
    const match =
      /const isChangeMap = (true|false);\s*(function getDegreesForMap[\s\S]*?\n {10}\})\n/.exec(
        html,
      );
    if (!match) throw Error("getDegreesForMap is missing from the page.");
    const pageRule = new Function(
      `const isChangeMap = ${match[1]};\n${match[2]}\nreturn getDegreesForMap;`,
    )() as (degree: number) => number;
    expect([0.5, 1, 2].map(pageRule)).toEqual([1, 1, 2]);
  });

  it("keeps 0.5 °C on a map that has it", async () => {
    const html = await exportMapAsHTML({
      ...base,
      datasetId: LEVEL_MAP_ID,
      compare: { scenarioBefore: 0.5, scenarioAfter: 1 },
    });
    expect(compareDegrees(html)).toEqual({ before: "0.5", after: "1" });
  });

  it("applies the same rule to levels sent with onDegreeChanged", async () => {
    const changeMap = await exportMapAsHTML({
      ...base,
      datasetId: CHANGE_MAP_ID,
      compare: { scenarioBefore: 1, scenarioAfter: 2 },
    });
    const levelMap = await exportMapAsHTML({
      ...base,
      datasetId: LEVEL_MAP_ID,
      compare: { scenarioBefore: 1, scenarioAfter: 2 },
    });
    const pairs: [number, number][] = [
      [0.5, 2],
      [0.5, 1],
      [1, 0.5],
      [1.5, 3],
    ];
    for (const html of [changeMap, levelMap]) {
      const dataset = { isDiff: html === changeMap, name: "" };
      for (const [before, after] of pairs) {
        const { scenarioBefore, scenarioAfter } = utils.getCompareScenariosForMap(dataset, {
          scenarioBefore: before,
          scenarioAfter: after,
        });
        expect(pageCompareRule(html)(before, after)).toEqual({
          degreeBefore: scenarioBefore,
          degreeAfter: scenarioAfter,
        });
      }
    }
  });
});
