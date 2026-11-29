// formatDate – date formatting helpers.

/** Uniform marker for a missing or invalid value across the UI. */
export const MISSING = '—';

/**
 * ISO 8601 → "YYYY-MM-DD".
 * Missing or unparseable input renders as MISSING.
 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return MISSING;

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return MISSING;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * ISO 8601 → "YYYY-MM-DD HH:MM" in the device's local time zone.
 * Missing or unparseable input renders as MISSING.
 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return MISSING;

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return MISSING;

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${formatDate(iso)} ${hours}:${minutes}`;
}

/**
 * Current local time as "YYYY-MM-DDTHH:MM:SS", the format the recorded-time
 * field expects. Local rather than UTC: a field note is read in the time zone
 * it was written in.
 */
export function localTimestamp(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
