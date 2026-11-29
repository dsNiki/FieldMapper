// mapService – turns stored features into what the map actually renders.

import { Region } from 'react-native-maps';

import { Feature } from '@/db/types';
import { allVertices, boundsOf, centroid, Coordinate } from '@/services/geoService';

/** A single point feature shown as its own marker. */
export interface FeatureMarkerData {
  type: 'feature';
  key: string;
  latitude: number;
  longitude: number;
  feature: Feature;
}

/** Several nearby point features collapsed into one marker. */
export interface ClusterMarkerData {
  type: 'cluster';
  key: string;
  latitude: number;
  longitude: number;
  count: number;
  features: Feature[];
}

export type MarkerData = FeatureMarkerData | ClusterMarkerData;

/** A line or polygon feature with the coordinates to draw and a label anchor. */
export interface ShapeData {
  key: string;
  feature: Feature;
  coordinates: Coordinate[];
  /** Centroid – where the tappable label marker sits. */
  anchor: Coordinate;
}

const GRID_CELLS = 8;
const MIN_CELL_SIZE = 0.00001;
const DEFAULT_PADDING = 1.6;
const DEFAULT_MIN_DELTA = 0.005;

interface LocatedFeature {
  feature: Feature;
  latitude: number;
  longitude: number;
}

/** Point features that actually have their vertex. */
function locatedPoints(features: Feature[]): LocatedFeature[] {
  const result: LocatedFeature[] = [];

  for (const feature of features) {
    if (feature.geometry_type !== 'point') continue;
    const [vertex] = feature.vertices;
    if (!vertex) continue;

    result.push({ feature, latitude: vertex.latitude, longitude: vertex.longitude });
  }
  return result;
}

/**
 * Groups point features into markers and clusters for the current region.
 *
 * Grid clustering: the visible span is cut into GRID_CELLS × GRID_CELLS cells
 * and everything in one cell collapses into a single marker, so the marker
 * count stays bounded however far the map is zoomed out.
 *
 * Lines and polygons are deliberately excluded – an extended geometry has to
 * stay visible as a shape instead of hiding inside a cluster bubble. Pass them
 * to `prepareShapes` instead.
 */
export function prepareMarkers(features: Feature[], region: Region): MarkerData[] {
  const located = locatedPoints(features);
  if (located.length === 0) return [];

  const cellLatitude = Math.max(region.latitudeDelta / GRID_CELLS, MIN_CELL_SIZE);
  const cellLongitude = Math.max(region.longitudeDelta / GRID_CELLS, MIN_CELL_SIZE);

  const groups = new Map<string, LocatedFeature[]>();

  for (const item of located) {
    const row = Math.floor(item.latitude / cellLatitude);
    const column = Math.floor(item.longitude / cellLongitude);
    const cellKey = `${row}:${column}`;

    const group = groups.get(cellKey);
    if (group) group.push(item);
    else groups.set(cellKey, [item]);
  }

  const markers: MarkerData[] = [];

  for (const [cellKey, group] of groups) {
    if (group.length === 1) {
      const single = group[0];
      markers.push({
        type: 'feature',
        key: `feature-${single.feature.id}`,
        latitude: single.latitude,
        longitude: single.longitude,
        feature: single.feature,
      });
      continue;
    }

    markers.push({
      type: 'cluster',
      key: `cluster-${cellKey}-${group.length}`,
      latitude: average(group.map(item => item.latitude)),
      longitude: average(group.map(item => item.longitude)),
      count: group.length,
      features: group.map(item => item.feature),
    });
  }

  return markers;
}

/**
 * Line and polygon features ready to render, with the centroid each label
 * marker hangs off. Geometries too short to draw are skipped.
 */
export function prepareShapes(features: Feature[]): ShapeData[] {
  const shapes: ShapeData[] = [];

  for (const feature of features) {
    if (feature.geometry_type === 'point') continue;

    const minimum = feature.geometry_type === 'line' ? 2 : 3;
    if (feature.vertices.length < minimum) continue;

    const anchor = centroid(feature.vertices);
    if (!anchor) continue;

    shapes.push({
      key: `shape-${feature.id}`,
      feature,
      coordinates: feature.vertices.map(vertex => ({
        latitude: vertex.latitude,
        longitude: vertex.longitude,
      })),
      anchor,
    });
  }

  return shapes;
}

/**
 * The region that frames every vertex of the given features, padded so the
 * outermost geometry is not glued to the screen edge. Falls back when there is
 * nothing to frame.
 */
export function boundsRegion(
  features: Feature[],
  fallback: Region,
  padding = DEFAULT_PADDING,
  minDelta = DEFAULT_MIN_DELTA,
): Region {
  return regionForCoordinates(allVertices(features), fallback, padding, minDelta);
}

/** Same framing as `boundsRegion`, for a bare list of coordinates. */
export function regionForCoordinates(
  coordinates: Coordinate[],
  fallback: Region,
  padding = DEFAULT_PADDING,
  minDelta = DEFAULT_MIN_DELTA,
): Region {
  const bounds = boundsOf(coordinates);
  if (!bounds) return fallback;

  return {
    latitude: (bounds.minLatitude + bounds.maxLatitude) / 2,
    longitude: (bounds.minLongitude + bounds.maxLongitude) / 2,
    latitudeDelta: Math.max((bounds.maxLatitude - bounds.minLatitude) * padding, minDelta),
    longitudeDelta: Math.max((bounds.maxLongitude - bounds.minLongitude) * padding, minDelta),
  };
}

/** Features that have at least one vertex, so they can appear on the map. */
export function mappableFeatures(features: Feature[]): Feature[] {
  return features.filter(feature => feature.vertices.length > 0);
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
