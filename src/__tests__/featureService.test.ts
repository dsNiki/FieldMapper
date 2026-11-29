// featureService unit tests – the pure validation helpers

import { Vertex } from '@/db/types';
import {
  parseAttributes,
  parseRecordedAt,
  validateGeometry,
  ValidationError,
} from '@/services/featureService';

const vertex = (latitude: number, longitude: number): Vertex => ({
  latitude,
  longitude,
  altitude: null,
});

describe('parseAttributes', () => {
  it('returns an empty list for no rows', () => {
    expect(parseAttributes([])).toEqual([]);
  });

  it('trims keys and values', () => {
    expect(parseAttributes([{ key: '  Dip  ', value: '  32  ' }])).toEqual([
      { key: 'Dip', value: '32' },
    ]);
  });

  it('drops rows that are entirely blank', () => {
    const rows = [
      { key: 'Dip', value: '32' },
      { key: '   ', value: '  ' },
      { key: '', value: '' },
    ];

    expect(parseAttributes(rows)).toEqual([{ key: 'Dip', value: '32' }]);
  });

  it('keeps a key with an empty value', () => {
    expect(parseAttributes([{ key: 'Sample ID', value: '' }])).toEqual([
      { key: 'Sample ID', value: '' },
    ]);
  });

  it('rejects a value without a key', () => {
    expect(() => parseAttributes([{ key: '  ', value: '32' }])).toThrow(ValidationError);
  });

  it('rejects duplicate keys regardless of case', () => {
    const rows = [
      { key: 'Dip', value: '32' },
      { key: 'dip', value: '78' },
    ];

    expect(() => parseAttributes(rows)).toThrow(ValidationError);
  });

  it('preserves the order the surveyor entered', () => {
    const rows = [
      { key: 'Strike', value: '120' },
      { key: 'Dip', value: '32' },
    ];

    expect(parseAttributes(rows).map(row => row.key)).toEqual(['Strike', 'Dip']);
  });
});

describe('parseRecordedAt', () => {
  it('maps empty input to null', () => {
    expect(parseRecordedAt('')).toBeNull();
    expect(parseRecordedAt('   ')).toBeNull();
  });

  it('returns a valid timestamp unchanged', () => {
    expect(parseRecordedAt('2024-06-15T14:32:00')).toBe('2024-06-15T14:32:00');
  });

  it('trims surrounding whitespace', () => {
    expect(parseRecordedAt('  2024-06-15T14:32:00  ')).toBe('2024-06-15T14:32:00');
  });

  it('rejects an unparseable timestamp', () => {
    expect(() => parseRecordedAt('yesterday afternoon')).toThrow(ValidationError);
  });
});

describe('validateGeometry', () => {
  it('accepts a point with exactly one vertex', () => {
    expect(() => validateGeometry('point', [vertex(47.5, 19.05)])).not.toThrow();
  });

  it('rejects a point with no vertex', () => {
    expect(() => validateGeometry('point', [])).toThrow(ValidationError);
  });

  it('rejects a point with more than one vertex', () => {
    expect(() => validateGeometry('point', [vertex(0, 0), vertex(1, 1)])).toThrow(ValidationError);
  });

  it('requires two vertices for a line', () => {
    expect(() => validateGeometry('line', [vertex(0, 0)])).toThrow(ValidationError);
    expect(() => validateGeometry('line', [vertex(0, 0), vertex(1, 1)])).not.toThrow();
  });

  it('requires three vertices for a polygon', () => {
    expect(() => validateGeometry('polygon', [vertex(0, 0), vertex(1, 1)])).toThrow(
      ValidationError,
    );
    expect(() =>
      validateGeometry('polygon', [vertex(0, 0), vertex(1, 1), vertex(1, 0)]),
    ).not.toThrow();
  });

  it('rejects an out-of-range latitude', () => {
    expect(() => validateGeometry('point', [vertex(91, 0)])).toThrow(ValidationError);
  });

  it('rejects an out-of-range longitude', () => {
    expect(() => validateGeometry('point', [vertex(0, 181)])).toThrow(ValidationError);
  });

  it('rejects a non-finite coordinate', () => {
    expect(() => validateGeometry('point', [vertex(Number.NaN, 0)])).toThrow(ValidationError);
  });
});
