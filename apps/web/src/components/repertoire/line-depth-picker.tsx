import { LINE_DEPTH_PRESETS } from '@chessbook/domain/settings/line-depth';
import { RadioList, type RadioOption } from '../ui/radio-list';

const GLOBAL = 'global';
const CUSTOM = 'custom';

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
export function LineDepthPicker({ value, onChange, globalLineDepth }: LineDepthPickerProps) {
  const isPreset = LINE_DEPTH_PRESETS.some((preset) => preset.moves === value);
  const options: RadioOption<string>[] = [
    ...(globalLineDepth !== undefined
      ? [{ id: GLOBAL, title: 'Use my global setting', detail: depthLabel(globalLineDepth) }]
      : []),
    ...LINE_DEPTH_PRESETS.map((preset) => ({ id: String(preset.moves), title: preset.name })),
    ...(value !== undefined && !isPreset ? [{ id: CUSTOM, title: `Custom — ${depthLabel(value)}` }] : []),
  ];
  const selected = value === undefined ? GLOBAL : isPreset ? String(value) : CUSTOM;
  return (
    <RadioList
      label="Line depth"
      options={options}
      value={selected}
      onChange={(id) => {
        if (id === CUSTOM) return;
        onChange(id === GLOBAL ? undefined : Number(id));
      }}
    />
  );
}

function depthLabel(moves: number): string {
  return LINE_DEPTH_PRESETS.find((preset) => preset.moves === moves)?.name ?? `${moves} moves`;
}
