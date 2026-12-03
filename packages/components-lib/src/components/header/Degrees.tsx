import styled from "styled-components";
import {
  colors,
  degreesOptions,
  DescKeys,
  TourProps,
  WarmingScenarioDescs,
} from "@probable-futures/lib";

import TourBox from "../TourBox";
import {
  Button,
  ButtonAndSeparator,
  ButtonContainer,
  ButtonContainerProps,
  ButtonProps,
} from "../../styles/warmingScenarioStyles";
import { useTheme } from "../../contexts";
import { ReactComponent as InfoIcon } from "../../assets/icons/info.svg";

type Props = {
  degrees?: number;
  degrees2?: number;
  pendingDegrees?: number;
  warmingScenarioDescs: WarmingScenarioDescs;
  showBaselineModal: boolean;
  tourProps?: TourProps;
  translatedHeader?: any;
  /** Highest selectable level. Anything above it is disabled — e.g. ERA5 stops at 1°C. */
  maxDegrees?: number;
  /** Lowest selectable level. Anything below it is disabled — a change map has no 0.5°C. */
  minDegrees?: number;
  /** Explains a narrowed range, shown under the buttons. */
  hint?: string;
  showAboutMapLink?: boolean;
  onAboutMapClick?: () => void;
  onWarmingScenarioClick?: (value: number, hasDescription: boolean) => void;
};

const Container = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid ${colors.grey};
  border-radius: 6px;
  color: ${colors.dimBlack};
`;

const ButtonWrapper = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
`;

const Label = styled.span`
  font-size: 13px;
  font-weight: 400;
  color: ${colors.dimBlack};
  opacity: 0.8;
`;

const StyledButton = styled(Button)`
  gap: 4px;
  border-right: 1px solid ${colors.grey};
  position: relative;
  height: 50px;

  span.label-number {
    position: relative;
    margin-top: 10px;
  }

  &:focus-visible span.label-number::after {
    content: "";
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: -6px;
    right: -6px;
    border: 1px solid ${colors.purple};
  }

  ${({ isLast }: ButtonProps) => isLast && `border-right: 1px solid transparent;`}

  ${({ partialBorder }: ButtonProps) =>
    partialBorder
      ? `
        &::before {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: ${colors.grey};
          z-index: 0;
        }`
      : `border-top: 1px solid ${colors.grey};`}
`;

type StyledButtonContainerProps = ButtonContainerProps & { isPending?: boolean };

const StyledButtonContainer = styled(ButtonContainer)`
  flex: 1;

  ${({ isActive, isPending }: StyledButtonContainerProps) =>
    isActive
      ? `background-color: ${colors.lightPurple};`
      : isPending
      ? `background-color: ${colors.lightPurpleWithOpacity};`
      : ""};
`;

const AboutThisMap = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  font-weight: 400;
  font-size: 13px;
  gap: 10px;
  line-height: 12px;

  svg {
    width: 21px;
    height: 20px;
    scale: 0.75;
  }

  &:hover {
    color: ${colors.purple};
    svg {
      path {
        fill: ${colors.purple};
      }
    }
  }

  span {
    text-decoration: underline;
  }
`;

const DegreesHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px;
`;

const YearLabel = styled.span`
  color: ${({ selected }: { selected: boolean }) => (selected ? "inherit" : colors.lightGrey2)};

  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 11px;
  pointer-events: none;
  min-height: 11px;
  position: absolute;
  z-index: 1;
  padding: 0 8px;
  border-radius: 3px;
  padding-bottom: 2px;
  top: 4px;
`;

const Hint = styled.p`
  margin: 0;
  padding: 8px 10px;
  border-top: 1px solid ${colors.grey};
  color: ${colors.dimBlack};
  font-size: 11px;
  font-weight: 400;
  line-height: 14px;
  opacity: 0.8;
`;

const Degrees = ({
  degrees,
  degrees2,
  pendingDegrees,
  warmingScenarioDescs,
  showBaselineModal,
  tourProps,
  translatedHeader,
  maxDegrees,
  minDegrees,
  hint,
  showAboutMapLink = true,
  onWarmingScenarioClick,
  onAboutMapClick,
}: Props) => {
  const { color, backgroundColor } = useTheme();

  const isOutOfRange = (value: number) =>
    (maxDegrees !== undefined && value > maxDegrees) ||
    (minDegrees !== undefined && value < minDegrees);

  const renderButton = (
    value: number,
    index: number,
    year: string,
    label: string,
    isSelected: boolean,
    descKey: DescKeys,
  ) => {
    const showYearLabel = !showBaselineModal;
    return (
      <StyledButton
        disabled={(showBaselineModal && value === 0.5) || isOutOfRange(value)}
        onClick={() =>
          onWarmingScenarioClick && onWarmingScenarioClick(value, !!warmingScenarioDescs[descKey])
        }
        style={{ color }}
        partialBorder={false}
        selected={isSelected}
        isLast={index === degreesOptions.length - 1}
      >
        {showYearLabel && (
          <YearLabel selected={isSelected}>
            {translatedHeader ? translatedHeader["yearLabel" + index] : year}
          </YearLabel>
        )}
        <span className="label-number">{label}</span>
      </StyledButton>
    );
  };

  return (
    <Container style={{ color, backgroundColor }}>
      <DegreesHeader>
        <Label>
          {translatedHeader ? translatedHeader.warmingScenariosTitle : "Select a warming scenario"}
        </Label>
        {showAboutMapLink && (
          <AboutThisMap onClick={onAboutMapClick}>
            <span>{translatedHeader?.aboutThisMap || "About this map"} </span>
            <InfoIcon />
          </AboutThisMap>
        )}
      </DegreesHeader>
      <ButtonWrapper>
        {degreesOptions.map(({ label, value, descKey, year }, index) => {
          const isPending = !showBaselineModal && pendingDegrees === value;
          const isSelected =
            !isOutOfRange(value) &&
            (showBaselineModal
              ? value === 0.5
              : !isPending && (degrees === value || degrees2 === value));
          return (
            <ButtonAndSeparator key={label}>
              <StyledButtonContainer isActive={isSelected} isPending={isPending}>
                {value === 1.5 && tourProps ? (
                  <TourBox
                    show={tourProps.isTourActive && tourProps.step === 2}
                    position="bottom"
                    {...tourProps}
                  >
                    {renderButton(value, index, year, label, isSelected, descKey)}
                  </TourBox>
                ) : (
                  renderButton(value, index, year, label, isSelected, descKey)
                )}
              </StyledButtonContainer>
            </ButtonAndSeparator>
          );
        })}
      </ButtonWrapper>
      {hint && <Hint>{hint}</Hint>}
    </Container>
  );
};

export default Degrees;
