import { LINE_DEPTH_PRESETS } from '@chessbook/domain/settings/line-depth';
import { RadioList } from '../ui/radio-list';

export interface LineDepthPickerProps {
  /** current depth; undefined = following the global setting */
  readonly value: number | undefined;
  readonly onChange: (lineDepth: number | undefined) => void;
  /** offer "Use my global setting" with this depth */
  readonly globalLineDepth?: number;
}

/**
 * Radio list of the line depth presets.
 *
 * @example <LineDepthPicker value={settings.lineDepth} onChange={(d) => d && save({ lineDepth: d })} />
 */
export function LineDepthPicker({ value, onChange }: LineDepthPickerProps) {
  return (
    <RadioList
      label="Line depth"
      options={LINE_DEPTH_PRESETS.map((preset) => ({ id: String(preset.moves), title: preset.name }))}
      value={value === undefined ? undefined : String(value)}
      onChange={(id) => onChange(Number(id))}
    />
  );
}
