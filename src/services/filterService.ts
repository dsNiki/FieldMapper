// filterService – text, class, geometry type and date filtering of features.

import { GeometryType } from '@/constants/geometry';
import { Feature } from '@/db/types';

/** The filter criteria applied to both the map and the list. */
export interface FilterCriteria {
  query: string;
  categoryId: number | null;
  geometryType: GeometryType | null;
  dateFrom: string | null;
  dateTo: string | null;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Full-text search over everything the surveyor typed or attached: name,
 * description, every attribute key and value, and every photo file name.
 *
 * All words must match (AND), each in any one of those places (OR), so
 * "fault 32" finds a feature named "Fault" with a dip attribute of 32.
 */
export function filterByText(features: Feature[], query: string): Feature[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return features;

  return features.filter(feature => {
    const fields = [
      feature.name ?? '',
      feature.description ?? '',
      ...feature.attributes.flatMap(attribute => [attribute.key, attribute.value ?? '']),
      ...feature.photos.map(photo => photo.file_name),
    ].map(field => field.toLowerCase());

    return words.every(word => fields.some(field => field.includes(word)));
  });
}

export function filterByCategory(features: Feature[], categoryId: number | null): Feature[] {
  if (categoryId === null) return features;
  return features.filter(feature => feature.category_id === categoryId);
}

export function filterByGeometryType(
  features: Feature[],
  geometryType: GeometryType | null,
): Feature[] {
  if (geometryType === null) return features;
  return features.filter(feature => feature.geometry_type === geometryType);
}

/**
 * Filters on the recorded time, falling back to the creation time when the
 * surveyor left the recorded time empty, so no feature silently drops out of
 * a date range it belongs in.
 *
 * A bare `YYYY-MM-DD` bound covers the whole local day.
 */
export function filterByDateRange(
  features: Feature[],
  from: string | null,
  to: string | null,
): Feature[] {
  if (from === null && to === null) return features;

  const fromMs = from === null ? null : parseBound(from, false);
  const toMs = to === null ? null : parseBound(to, true);

  return features.filter(feature => {
    const time = Date.parse(feature.recorded_at ?? feature.created_at);
    if (Number.isNaN(time)) return false;
    if (fromMs !== null && time < fromMs) return false;
    if (toMs !== null && time > toMs) return false;
    return true;
  });
}

/** Cheapest filters first, free-text search last. */
export function applyFilters(features: Feature[], criteria: FilterCriteria): Feature[] {
  const byType = filterByGeometryType(features, criteria.geometryType);
  const byCategory = filterByCategory(byType, criteria.categoryId);
  const byDate = filterByDateRange(byCategory, criteria.dateFrom, criteria.dateTo);
  return filterByText(byDate, criteria.query);
}

function parseBound(value: string, endOfDay: boolean): number {
  if (value.length === 10 && DATE_ONLY.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return endOfDay
      ? new Date(year, month - 1, day, 23, 59, 59, 999).getTime()
      : new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  }
  return Date.parse(value);
}
