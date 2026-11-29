// exportService – hands collected features to desktop GIS as GeoJSON or CSV.

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { GEOJSON_TYPES } from '@/constants/geometry';
import { Feature } from '@/db/types';
import { featureArea, featureLength } from '@/services/geoService';

export type ExportFormat = 'geojson' | 'csv';

/**
 * Property names the exporter fills in itself. A manual attribute using one of
 * these names is suffixed with `_attr` so it cannot shadow a computed value.
 */
const RESERVED_PROPERTIES = new Set([
  'id',
  'name',
  'description',
  'category',
  'geometry_type',
  'recorded_at',
  'created_at',
  'accuracy_m',
  'vertex_count',
  'length_m',
  'area_m2',
  'photos',
  'photo_count',
]);

const CSV_BASE_COLUMNS = [
  'id',
  'geometry_type',
  'name',
  'category',
  'recorded_at',
  'created_at',
  'accuracy_m',
  'vertex_count',
  'length_m',
  'area_m2',
  'photos',
  'description',
  'wkt',
] as const;

/** Lookup from category id to name, since features only store the id. */
export type CategoryNames = Map<number, string>;

/**
 * Builds an RFC 7946 FeatureCollection.
 *
 * Coordinates are `[longitude, latitude]` – GeoJSON axis order, the reverse of
 * how they are stored and displayed. Polygon rings are explicitly closed, and
 * altitude becomes the optional third ordinate when the GPS supplied it.
 */
export function toGeoJSON(features: Feature[], categoryNames: CategoryNames): string {
  const collection = {
    type: 'FeatureCollection',
    features: features.map(feature => ({
      type: 'Feature',
      id: feature.id,
      geometry: geometryOf(feature),
      properties: propertiesOf(feature, categoryNames),
    })),
  };

  return JSON.stringify(collection, null, 2);
}

/**
 * Builds a CSV with one row per feature.
 *
 * Every manual attribute key found anywhere in the export becomes its own
 * column, so the table stays readable in a spreadsheet instead of hiding the
 * attributes inside one packed cell. The `wkt` column lets QGIS and friends
 * rebuild the geometry from the CSV alone.
 */
export function toCSV(features: Feature[], categoryNames: CategoryNames): string {
  const attributeKeys = collectAttributeKeys(features);
  const header = [...CSV_BASE_COLUMNS, ...attributeKeys];

  const rows = features.map(feature => {
    const properties = propertiesOf(feature, categoryNames);

    const base = CSV_BASE_COLUMNS.map(column =>
      column === 'wkt' ? toWKT(feature) : stringifyCell(properties[column]),
    );
    const extra = attributeKeys.map(key => stringifyCell(properties[key]));

    return [...base, ...extra].map(escapeCSV).join(',');
  });

  // CRLF per RFC 4180; Excel is the most likely first reader of this file.
  return [header.map(escapeCSV).join(','), ...rows].join('\r\n');
}

/**
 * Well-known text for the geometry, in `longitude latitude` order.
 * An empty geometry yields the typed EMPTY literal.
 */
export function toWKT(feature: Feature): string {
  const pairs = feature.vertices.map(v => `${v.longitude} ${v.latitude}`);

  if (feature.geometry_type === 'point') {
    return pairs.length === 0 ? 'POINT EMPTY' : `POINT (${pairs[0]})`;
  }

  if (feature.geometry_type === 'line') {
    return pairs.length === 0 ? 'LINESTRING EMPTY' : `LINESTRING (${pairs.join(', ')})`;
  }

  if (pairs.length === 0) return 'POLYGON EMPTY';
  return `POLYGON ((${closeRing(pairs).join(', ')}))`;
}

/**
 * Writes the export to the cache directory and opens the system share sheet.
 *
 * The cache directory is the right home for it: the file only needs to survive
 * until the user has sent it somewhere, and the system may reclaim it after.
 *
 * @returns The URI of the written file.
 * @throws Error when sharing is unavailable on the device.
 */
export async function shareExport(
  features: Feature[],
  categoryNames: CategoryNames,
  format: ExportFormat,
): Promise<string> {
  const isGeoJson = format === 'geojson';
  const contents = isGeoJson ? toGeoJSON(features, categoryNames) : toCSV(features, categoryNames);

  const file = new File(Paths.cache, exportFileName(format));
  file.create({ overwrite: true, intermediates: true });
  file.write(contents);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: isGeoJson ? 'application/geo+json' : 'text/csv',
    dialogTitle: isGeoJson ? 'Export as GeoJSON' : 'Export as CSV',
    UTI: isGeoJson ? 'public.json' : 'public.comma-separated-values-text',
  });

  return file.uri;
}

/** Timestamped name so repeated exports do not overwrite each other. */
export function exportFileName(format: ExportFormat, now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}`;

  return `fieldmapper-${stamp}.${format}`;
}

function geometryOf(feature: Feature) {
  const coordinates = feature.vertices.map(vertex =>
    vertex.altitude === null
      ? [vertex.longitude, vertex.latitude]
      : [vertex.longitude, vertex.latitude, vertex.altitude],
  );

  if (feature.geometry_type === 'point') {
    return { type: GEOJSON_TYPES.point, coordinates: coordinates[0] ?? [] };
  }

  if (feature.geometry_type === 'line') {
    return { type: GEOJSON_TYPES.line, coordinates };
  }

  return { type: GEOJSON_TYPES.polygon, coordinates: [closeRing(coordinates)] };
}

function propertiesOf(
  feature: Feature,
  categoryNames: CategoryNames,
): Record<string, string | number | null> {
  const properties: Record<string, string | number | null> = {
    name: feature.name,
    description: feature.description,
    category:
      feature.category_id === null ? null : (categoryNames.get(feature.category_id) ?? null),
    geometry_type: feature.geometry_type,
    recorded_at: feature.recorded_at,
    created_at: feature.created_at,
    accuracy_m: feature.accuracy_m,
    vertex_count: feature.vertices.length,
    length_m: round(featureLength(feature)),
    area_m2: round(featureArea(feature)),
    // The photo file names, which is how a photo is an attribute of a feature.
    photos: feature.photos.map(photo => photo.file_name).join('; '),
    photo_count: feature.photos.length,
  };

  for (const attribute of feature.attributes) {
    const key = RESERVED_PROPERTIES.has(attribute.key) ? `${attribute.key}_attr` : attribute.key;
    properties[key] = attribute.value;
  }

  return properties;
}

function collectAttributeKeys(features: Feature[]): string[] {
  const keys = new Set<string>();

  for (const feature of features) {
    for (const attribute of feature.attributes) {
      keys.add(RESERVED_PROPERTIES.has(attribute.key) ? `${attribute.key}_attr` : attribute.key);
    }
  }

  return [...keys].sort((a, b) => a.localeCompare(b));
}

function closeRing<T>(ring: T[]): T[] {
  if (ring.length === 0) return ring;

  const first = ring[0];
  const last = ring[ring.length - 1];

  // Compared as JSON so both coordinate arrays and WKT strings work.
  return JSON.stringify(first) === JSON.stringify(last) ? ring : [...ring, first];
}

function stringifyCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function escapeCSV(value: string): string {
  if (!/[",\r\n]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
