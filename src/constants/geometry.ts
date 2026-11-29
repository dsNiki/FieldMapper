// Geometry vocabulary shared by the drawing tools, the map renderer and the database.

/** The three geometry types a field surveyor can capture. */
export const GEOMETRY_TYPES = ['point', 'line', 'polygon'] as const;

export type GeometryType = (typeof GEOMETRY_TYPES)[number];

/** Minimum number of vertices a geometry needs before it can be saved. */
export const MIN_VERTICES: Record<GeometryType, number> = {
  point: 1,
  line: 2,
  polygon: 3,
};

/** Maximum number of vertices a geometry may have (a point is a single vertex). */
export const MAX_VERTICES: Record<GeometryType, number> = {
  point: 1,
  line: Number.POSITIVE_INFINITY,
  polygon: Number.POSITIVE_INFINITY,
};

export const GEOMETRY_LABELS: Record<GeometryType, string> = {
  point: 'Point',
  line: 'Line',
  polygon: 'Polygon',
};

/** Short glyph used in list rows and marker badges. */
export const GEOMETRY_GLYPHS: Record<GeometryType, string> = {
  point: '●',
  line: '╱',
  polygon: '▰',
};

/** Stroke colour per geometry type, used consistently on every map. */
export const GEOMETRY_COLORS: Record<GeometryType, string> = {
  point: '#E53935',
  line: '#1E88E5',
  polygon: '#43A047',
};

/** Semi-transparent polygon fill derived from the polygon stroke colour. */
export const POLYGON_FILL = 'rgba(67, 160, 71, 0.25)';

/** GeoJSON geometry type for each internal geometry type. */
export const GEOJSON_TYPES: Record<GeometryType, 'Point' | 'LineString' | 'Polygon'> = {
  point: 'Point',
  line: 'LineString',
  polygon: 'Polygon',
};

export function isGeometryType(value: unknown): value is GeometryType {
  return typeof value === 'string' && (GEOMETRY_TYPES as readonly string[]).includes(value);
}
