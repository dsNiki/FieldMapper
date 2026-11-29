import { formatDate, formatDateTime, localTimestamp, MISSING } from '@/utils/formatDate';

describe('formatDate', () => {
  it('returns MISSING for null input', () => {
    expect(formatDate(null)).toBe(MISSING);
  });

  it('returns MISSING for an unparseable value', () => {
    expect(formatDate('not a date')).toBe(MISSING);
  });

  it('formats an ISO date as YYYY-MM-DD', () => {
    expect(formatDate('2024-06-15T14:32:00')).toBe('2024-06-15');
  });
});

describe('formatDateTime', () => {
  it('appends the local time', () => {
    expect(formatDateTime('2024-06-15T14:32:00')).toBe('2024-06-15 14:32');
  });
});

describe('localTimestamp', () => {
  it('formats a date as the recorded-time field expects', () => {
    expect(localTimestamp(new Date(2024, 5, 15, 14, 32, 5))).toBe('2024-06-15T14:32:05');
  });
});
