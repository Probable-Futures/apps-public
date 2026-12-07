import { consts, types, utils, DatasetDescriptionResponse } from "@probable-futures/lib";
import { climateZonesDescriptions, datasets } from "@probable-futures/lib";

export type ExportProps = {
  datasetId?: number;
  dataset?: types.Map;
  mapboxAccessToken: string;
  mapStyleUrl?: string;
  tempUnit?: "°C" | "°F";
  scenario?: number;
  viewState: Partial<{ longitude: number; latitude: number; zoom: number }>;
  compare?: {
    scenarioBefore: number;
    scenarioAfter: number;
  };
  datasetDescriptionResponse?: DatasetDescriptionResponse;
  precipitationUnit?: types.PrecipitationUnit;
  showBorders?: boolean;
  showPopupOnFirstLoad?: boolean;
  popupLocation?: { latitude: number; longitude: number };
  overrideUIStyles?: { selector: string; styles: any }[];
  hideTitle?: boolean;
  hideControls?: boolean;
  hideMapLegend?: boolean;
  hideResetMapButton?: boolean;
};

export const exportMapAsHTML = async ({
  datasetId,
  dataset,
  mapboxAccessToken,
  mapStyleUrl,
  tempUnit = "°C",
  viewState,
  compare: compareFromProps,
  scenario: scenarioFromProps = 1,
  datasetDescriptionResponse = climateZonesDescriptions,
  precipitationUnit = "mm",
  showBorders,
  showPopupOnFirstLoad,
  popupLocation,
  overrideUIStyles,
  hideControls,
  hideMapLegend,
  hideTitle,
  hideResetMapButton,
}: ExportProps) => {
  const selectedDataset =
    dataset ??
    (datasets.find((dataset) => dataset.dataset.id === datasetId && dataset.isLatest) as
      | types.Map
      | undefined);
  if (!selectedDataset) {
    throw Error("Either the dataset or datasetId fields must be valid.");
  }
  if (!mapboxAccessToken) {
    throw Error("A valid mapboxAccessToken must be provided.");
  }

  // Change maps have no data at 0.5 °C, their baseline, so they show 1 °C instead.
  const scenario = utils.getScenarioForMap(selectedDataset, scenarioFromProps);
  const compare =
    compareFromProps && utils.getCompareScenariosForMap(selectedDataset, compareFromProps);

  const mapStyleLink =
    mapStyleUrl ?? `mapbox://styles/probablefutures/${selectedDataset.mapStyleId}`;

  const isCompare = compare?.scenarioAfter !== undefined && compare?.scenarioBefore !== undefined;

  const [{ dataKey }] = consts.degreesOptions.filter((d) => d.value === scenario);
  const compareObj = isCompare
    ? {
        show: true,
        dataKeyBefore: consts.degreesOptions.filter((d) => d.value === compare?.scenarioBefore)[0]
          .dataKey,
        dataKeyAfter: consts.degreesOptions.filter((d) => d.value === compare?.scenarioAfter)[0]
          .dataKey,
        dataLayerPaintPropertiesBefore: utils.getMapLayerColors(
          selectedDataset.binHexColors || [],
          selectedDataset.stops || [],
          compare?.scenarioBefore,
        ),
        dataLayerPaintPropertiesAfter: utils.getMapLayerColors(
          selectedDataset.binHexColors || [],
          selectedDataset.stops || [],
          compare?.scenarioAfter,
        ),
        degreesBefore: compare?.scenarioBefore === 0 ? 0.5 : compare?.scenarioBefore,
        degreesAfter: compare?.scenarioAfter === 0 ? 0.5 : compare?.scenarioAfter,
      }
    : undefined;
  const data = {
    mapboxAccessToken,
    mapStyle: mapStyleLink,
    mapStyleConfigs: {
      dataLayerPaintProperties: utils.getMapLayerColors(
        selectedDataset.binHexColors || [],
        selectedDataset.stops || [],
        scenario,
      ),
      tempUnit,
      degrees: scenario,
      dataKey,
      precipitationUnit,
    },
    dataset: selectedDataset,
    viewState,
    compare: compareObj,
    datasetDescriptionResponse,
    showBorders,
    showPopupOnFirstLoad,
    popupLocation,
    overrideUIStyles,
    hideControls,
    hideMapLegend,
    hideTitle,
    hideResetMapButton,
  };

  return isCompare ? consts.exportCompareMapToHTML(data) : consts.exportSimpleMapToHTML(data);
};
