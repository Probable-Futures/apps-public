import { ClimateZoneSubGroup, DatasetDescriptionResponse, Map as PfMap } from "../types";

export function getLabelByValue(
  value: number,
  binningType: string,
  binningLabels: string[],
  stops: number[],
) {
  if (binningType === "range") {
    let labelIdx = -1;
    stops.forEach((stop, index) => {
      if (labelIdx === -1) {
        if (index === 0 && value < stop) {
          labelIdx = 0;
        } else {
          const range = [stops[index - 1], stop];
          if (value >= range[0] && value < range[1]) {
            labelIdx = index;
          }
        }
      }
    });
    if (labelIdx === -1 && value >= stops[stops.length - 1]) {
      labelIdx = stops.length;
    }
    return binningLabels[labelIdx];
  } else if (binningType === "number") {
    let labelIdx = 0;
    stops.forEach((stop, index) => {
      if (stop === value) {
        labelIdx = index + 1;
      }
    });
    return binningLabels[labelIdx];
  }
}

export function getClimateZoneByValue(
  datasetDescriptionResponse: DatasetDescriptionResponse,
  midValue: number,
) {
  let climateZoneSubGroup: ClimateZoneSubGroup | undefined;
  datasetDescriptionResponse.climate_zones?.forEach((climateZonesDescription) => {
    climateZonesDescription.list.forEach((climateZone) => {
      if (parseInt(climateZone.value) === midValue) {
        climateZoneSubGroup = climateZone;
      }
    });
  });
  return climateZoneSubGroup;
}

/** The warming scenario of the recent climate, the baseline the other scenarios are compared with. */
const BASELINE_DEGREES = 0.5;

/** The first warming scenario a change map has data for. */
export const FIRST_CHANGE_MAP_DEGREES = 1;

type CompareScenarios = { scenarioBefore: number; scenarioAfter: number };

/**
 * Whether a map is a change map ("Change in total annual precipitation"): its values are
 * differences from the 0.5 °C baseline, so it has no data at 0.5 °C.
 */
export function isChangeMap(dataset: Pick<PfMap, "isDiff" | "name">): boolean {
  return dataset.isDiff || dataset.name.toLowerCase().startsWith("change");
}

/** The warming scenario a map can show: a change map shows 1 °C in place of 0.5 °C. */
export function getScenarioForMap(
  dataset: Pick<PfMap, "isDiff" | "name">,
  scenario: number,
): number {
  return scenario === BASELINE_DEGREES && isChangeMap(dataset)
    ? FIRST_CHANGE_MAP_DEGREES
    : scenario;
}

/**
 * The two warming scenarios a comparison map can show. A change map shows 1 °C in place of
 * 0.5 °C, and when that puts 1 °C on both sides, the after side moves to 1.5 °C.
 */
export function getCompareScenariosForMap(
  dataset: Pick<PfMap, "isDiff" | "name">,
  { scenarioBefore, scenarioAfter }: CompareScenarios,
): CompareScenarios {
  const before = getScenarioForMap(dataset, scenarioBefore);
  const after = getScenarioForMap(dataset, scenarioAfter);
  return {
    scenarioBefore: before,
    scenarioAfter: after === before && scenarioAfter !== scenarioBefore ? after + 0.5 : after,
  };
}
