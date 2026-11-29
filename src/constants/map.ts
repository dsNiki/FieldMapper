import { Region } from 'react-native-maps';

/**
 * Opening view when there is nothing to frame and no GPS fix yet.
 * Budapest, wide enough to show the surrounding region.
 */
export const FALLBACK_REGION: Region = {
  latitude: 47.4979,
  longitude: 19.0402,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

/** Tight view around a single known coordinate. */
export const FOCUS_DELTA = 0.01;

/** Padding and floor applied when framing a set of geometries. */
export const FIT_PADDING = 1.6;
export const FIT_MIN_DELTA = 0.005;

/** Framing used when zooming into a tapped cluster. */
export const CLUSTER_ZOOM_PADDING = 2;
export const CLUSTER_ZOOM_MIN_DELTA = 0.002;
