import { LINE_DEPTH_PRESETS } from '@chessbook/domain/settings/line-depth';
import { SelectField } from '../ui/select-field';

const GLOBAL = 'global';
const CUSTOM = 'custom';

export interface LineDepthPickerProps {
  /** current depth; undefined = following the global setting */
  readonly value: number | undefined;
  readonly onChange: (lineDepth: number | undefined) => void;
  /** offer "Use my global setting" */
  readonly globalLineDepth?: number;
  readonly hideLabel?: boolean;
}

/**
 * Select of the line depth presets.
 *
 * @example <LineDepthPicker value={settings.lineDepth} onChange={(d) => d && save({ lineDepth: d })} />
 */
export function LineDepthPicker({ value, onChange, globalLineDepth, hideLabel }: LineDepthPickerProps) {
  const isPreset = LINE_DEPTH_PRESETS.some((preset) => preset.moves === value);
  const options = [
    ...(globalLineDepth !== undefined ? [{ id: GLOBAL, label: 'Use my global setting' }] : []),
    ...LINE_DEPTH_PRESETS.map((preset) => ({ id: String(preset.moves), label: preset.name })),
    ...(value !== undefined && !isPreset ? [{ id: CUSTOM, label: `Custom · ${value} moves`, disabled: true }] : []),
  ];
  return (
    <SelectField
      label="Line depth"
      hideLabel={hideLabel}
      options={options}
      value={value === undefined ? GLOBAL : isPreset ? String(value) : CUSTOM}
      onChange={(id) => onChange(id === GLOBAL ? undefined : Number(id))}
    />
  );
}
