import { describe, expect, it } from 'vitest';
import { AUTO_SYNC_OPTIONS, toAutoSyncMinutes } from './auto-sync-options';

describe('auto sync options', () => {
  it('should label each interval and parse it back', () => {
    expect({
      options: AUTO_SYNC_OPTIONS,
      parsed: AUTO_SYNC_OPTIONS.map((option) => toAutoSyncMinutes(option.id)),
    }).toEqual({
      options: [
        { id: '0', label: 'Off' },
        { id: '15', label: '15 min' },
        { id: '30', label: '30 min' },
        { id: '60', label: '1 h' },
        { id: '180', label: '3 h' },
        { id: '360', label: '6 h' },
      ],
      parsed: [0, 15, 30, 60, 180, 360],
    });
  });

  it('should fail to parse an interval that is not offered', () => {
    expect(() => toAutoSyncMinutes('45')).toThrow();
  });
});
