import { COVERAGE_PRESETS } from '@chessbook/domain/settings/coverage-threshold';
import { SelectField } from '../ui/select-field';

const GLOBAL = 'global';
const CUSTOM = 'custom';

export interface CoverageDepthPickerProps {
  /** current threshold; undefined = following the global setting */
  readonly value: number | undefined;
  readonly onChange: (threshold: number | undefined) => void;
  /** offer "Use my global setting" while the value is undefined or may be reset to it */
  readonly globalThreshold?: number;
  readonly hideLabel?: boolean;
}

/**
 * Select of the coverage presets ("positions seen in 1 in N games").
 *
 * @example <CoverageDepthPicker value={settings.coverageThreshold} onChange={(t) => t && update.mutate({ coverageThreshold: t })} />
 */
export function CoverageDepthPicker({ value, onChange, globalThreshold, hideLabel }: CoverageDepthPickerProps) {
  const oneIn = value === undefined ? undefined : Math.round(1 / value);
  const isPreset = COVERAGE_PRESETS.some((preset) => preset.oneIn === oneIn);
  const options = [
    ...(globalThreshold !== undefined ? [{ id: GLOBAL, label: 'Use my global setting' }] : []),
    ...COVERAGE_PRESETS.map((preset) => ({
      id: String(preset.oneIn),
      label: `${preset.name} · 1 in ${preset.oneIn} games`,
    })),
    ...(oneIn !== undefined && !isPreset
      ? [{ id: CUSTOM, label: `Custom · 1 in ${oneIn} games`, disabled: true }]
      : []),
  ];
  return (
    <SelectField
      label="Coverage depth"
      hideLabel={hideLabel}
      options={options}
      value={oneIn === undefined ? GLOBAL : isPreset ? String(oneIn) : CUSTOM}
      onChange={(id) => onChange(id === GLOBAL ? undefined : 1 / Number(id))}
    />
  );
}
