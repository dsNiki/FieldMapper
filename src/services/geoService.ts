// geoService – geodesic measurements and point-in-polygon tests on WGS84 coordinates.

import { Feature, Vertex } from '@/db/types';

/** A WGS84 coordinate pair. The canonical coordinate type of the app. */
export interface Coordinate {
  latitude: number;
  longitude: number;
}

/** Axis-aligned bounding box in degrees. */
export interface Bounds {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
}

/** Mean Earth radius (metres), the usual sphere approximation for field work. */
const EARTH_RADIUS_M = 6371000;

const EPSILON = 1e-9;

/**
 * Great-circle distance between two coordinates in metres.
 * Spherical Earth, which is well inside GPS accuracy at field survey scales.
 */
export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const deltaPhi = toRadians(lat2 - lat1);
  const deltaLambda = toRadians(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distance between two coordinate objects, in metres. */
export function distanceBetween(a: Coordinate, b: Coordinate): number {
  return haversineDistance(a.latitude, a.longitude, b.latitude, b.longitude);
}

/**
 * Total length of an open polyline in metres.
 * Fewer than two vertices means no length.
 */
export function polylineLength(vertices: Coordinate[]): number {
  let total = 0;
  for (let i = 1; i < vertices.length; i++) {
    total += distanceBetween(vertices[i - 1], vertices[i]);
  }
  return total;
}

/**
 * Perimeter of a closed ring in metres: the polyline length plus the
 * closing segment from the last vertex back to the first.
 */
export function polygonPerimeter(vertices: Coordinate[]): number {
  if (vertices.length < 3) return polylineLength(vertices);
  return polylineLength(vertices) + distanceBetween(vertices[vertices.length - 1], vertices[0]);
}

/**
 * Geodesic area of a polygon in square metres.
 *
 * Uses the spherical-excess sum over the ring's edges (Chamberlain & Duquette),
 * which stays accurate for the small, irregular polygons drawn in the field and
 * does not need a projected coordinate system. The ring is treated as closed,
 * and the result is unsigned so winding order does not matter.
 */
export function polygonArea(vertices: Coordinate[]): number {
  const count = vertices.length;
  if (count < 3) return 0;

  let sum = 0;
  for (let i = 0; i < count; i++) {
    const current = vertices[i];
    const next = vertices[(i + 1) % count];

    sum +=
      toRadians(next.longitude - current.longitude) *
      (2 + Math.sin(toRadians(current.latitude)) + Math.sin(toRadians(next.latitude)));
  }

  return Math.abs((sum * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

/**
 * Arithmetic mean of the vertices – the label anchor for a line or polygon.
 * Returns null for an empty geometry.
 */
export function centroid(vertices: Coordinate[]): Coordinate | null {
  if (vertices.length === 0) return null;

  let latitude = 0;
  let longitude = 0;
  for (const vertex of vertices) {
    latitude += vertex.latitude;
    longitude += vertex.longitude;
  }

  return { latitude: latitude / vertices.length, longitude: longitude / vertices.length };
}

/** Bounding box of a set of coordinates, or null when there are none. */
export function boundsOf(vertices: Coordinate[]): Bounds | null {
  if (vertices.length === 0) return null;

  let minLatitude = Infinity;
  let maxLatitude = -Infinity;
  let minLongitude = Infinity;
  let maxLongitude = -Infinity;

  for (const vertex of vertices) {
    if (vertex.latitude < minLatitude) minLatitude = vertex.latitude;
    if (vertex.latitude > maxLatitude) maxLatitude = vertex.latitude;
    if (vertex.longitude < minLongitude) minLongitude = vertex.longitude;
    if (vertex.longitude > maxLongitude) maxLongitude = vertex.longitude;
  }

  return { minLatitude, maxLatitude, minLongitude, maxLongitude };
}

/** Every vertex of every given feature, flattened. */
export function allVertices(features: Feature[]): Vertex[] {
  return features.flatMap(feature => feature.vertices);
}

/**
 * The single coordinate that represents a feature on the map and in exports:
 * the vertex itself for a point, the centroid otherwise.
 */
export function representativePoint(feature: Feature): Coordinate | null {
  if (feature.geometry_type === 'point') {
    const [vertex] = feature.vertices;
    return vertex ? { latitude: vertex.latitude, longitude: vertex.longitude } : null;
  }
  return centroid(feature.vertices);
}

/**
 * Length of a line feature, or perimeter of a polygon feature, in metres.
 * Points have no extent, so they measure zero.
 */
export function featureLength(feature: Feature): number {
  if (feature.geometry_type === 'polygon') return polygonPerimeter(feature.vertices);
  if (feature.geometry_type === 'line') return polylineLength(feature.vertices);
  return 0;
}

/** Area of a polygon feature in square metres; zero for points and lines. */
export function featureArea(feature: Feature): number {
  return feature.geometry_type === 'polygon' ? polygonArea(feature.vertices) : 0;
}

/**
 * Ray-casting point-in-polygon test, with an explicit edge and vertex check so
 * that a point lying exactly on the boundary counts as inside.
 * A ring of fewer than three vertices contains nothing.
 */
export function isPointInPolygon(point: Coordinate, polygon: Coordinate[]): boolean {
  if (polygon.length < 3) return false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    if (isOnSegment(point, polygon[j], polygon[i])) return true;
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const yi = polygon[i].latitude;
    const xi = polygon[i].longitude;
    const yj = polygon[j].latitude;
    const xj = polygon[j].longitude;

    const intersects =
      yi > point.latitude !== yj > point.latitude &&
      point.longitude < ((xj - xi) * (point.latitude - yi)) / (yj - yi) + xi;

    if (intersects) inside = !inside;
  }

  return inside;
}

/**
 * Features with at least one vertex within `radiusMeters` of `center`.
 *
 * Any-vertex matching keeps the behaviour intuitive for extended geometries:
 * a traverse line that passes through the circle is a hit even when its
 * centroid falls outside.
 */
export function filterByRadius(
  features: Feature[],
  center: Coordinate,
  radiusMeters: number,
): Feature[] {
  return features.filter(feature =>
    feature.vertices.some(vertex => distanceBetween(center, vertex) <= radiusMeters),
  );
}

/** Features with at least one vertex inside the given ring. */
export function filterByPolygon(features: Feature[], polygon: Coordinate[]): Feature[] {
  if (polygon.length < 3) return [];

  return features.filter(feature =>
    feature.vertices.some(vertex => isPointInPolygon(vertex, polygon)),
  );
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function isOnSegment(point: Coordinate, a: Coordinate, b: Coordinate): boolean {
  const cross =
    (b.longitude - a.longitude) * (point.latitude - a.latitude) -
    (b.latitude - a.latitude) * (point.longitude - a.longitude);

  if (Math.abs(cross) > EPSILON) return false;

  const withinLat =
    point.latitude >= Math.min(a.latitude, b.latitude) - EPSILON &&
    point.latitude <= Math.max(a.latitude, b.latitude) + EPSILON;
  const withinLon =
    point.longitude >= Math.min(a.longitude, b.longitude) - EPSILON &&
    point.longitude <= Math.max(a.longitude, b.longitude) + EPSILON;

  return withinLat && withinLon;
}
