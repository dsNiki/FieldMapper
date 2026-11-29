// formatGeometry – human readable measurements for the field UI.

import { GeometryType } from '@/constants/geometry';
import { Coordinate } from '@/services/geoService';
import { MISSING } from '@/utils/formatDate';

/**
 * Distance in metres → "84 m", "1.47 km".
 * Switches to kilometres at 1 km, which is where metres stop being readable.
 */
export function formatLength(meters: number): string {
  if (!Number.isFinite(meters)) return MISSING;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Area in square metres → "640 m²", "3.21 ha", "12.4 km²".
 * Hectares are the working unit for mapped outcrops and quarry faces.
 */
export function formatArea(squareMeters: number): string {
  if (!Number.isFinite(squareMeters)) return MISSING;
  if (squareMeters < 10000) return `${Math.round(squareMeters)} m²`;
  if (squareMeters < 1000000) return `${(squareMeters / 10000).toFixed(2)} ha`;
  return `${(squareMeters / 1000000).toFixed(2)} km²`;
}

/** Coordinate pair with six decimals, roughly 0.1 m of precision. */
export function formatCoordinate(coordinate: Coordinate | null): string {
  if (!coordinate) return MISSING;
  return `${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}`;
}

/** GPS accuracy in metres → "± 4 m". */
export function formatAccuracy(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return MISSING;
  return `± ${Math.round(meters)} m`;
}

/** Vertex count with the right noun: "1 vertex", "6 vertices". */
export function formatVertexCount(count: number): string {
  return `${count} ${count === 1 ? 'vertex' : 'vertices'}`;
}

/**
 * One-line geometry summary for list rows and detail headers:
 * "Point", "Line · 6 vertices · 412 m", "Polygon · 4 vertices · 1.24 ha".
 */
export function formatGeometrySummary(
  type: GeometryType,
  vertexCount: number,
  lengthMeters: number,
  areaSquareMeters: number,
): string {
  if (type === 'point') return 'Point';

  const parts = ['', formatVertexCount(vertexCount)];
  parts[0] = type === 'line' ? 'Line' : 'Polygon';

  if (type === 'line') {
    parts.push(formatLength(lengthMeters));
  } else {
    parts.push(formatArea(areaSquareMeters));
    parts.push(`${formatLength(lengthMeters)} perimeter`);
  }

  return parts.join(' · ');
}
