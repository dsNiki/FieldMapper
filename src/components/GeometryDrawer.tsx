import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native';
import MapView, {
  MapPressEvent,
  Marker,
  MarkerDragStartEndEvent,
  Polygon,
  Polyline,
  PROVIDER_GOOGLE,
} from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  GEOMETRY_COLORS,
  GEOMETRY_LABELS,
  GEOMETRY_TYPES,
  GeometryType,
  MIN_VERTICES,
  POLYGON_FILL,
} from '@/constants/geometry';
import { FALLBACK_REGION, FIT_MIN_DELTA, FIT_PADDING, FOCUS_DELTA } from '@/constants/map';
import { Colors, Spacing } from '@/constants/theme';
import { DraftGeometry } from '@/context/DraftFeatureContext';
import { Vertex } from '@/db/types';
import { polygonArea, polygonPerimeter, polylineLength } from '@/services/geoService';
import { getCurrentPosition } from '@/services/locationService';
import { regionForCoordinates } from '@/services/mapService';
import { formatAccuracy, formatArea, formatCoordinate, formatLength } from '@/utils/formatGeometry';

interface GeometryDrawerProps {
  title?: string;
  /** Hides the type switch and allows only this geometry type. */
  lockedType?: GeometryType;
  /** Type selected when the drawer opens. Ignored when `lockedType` is set. */
  initialType?: GeometryType;
  /** Existing geometry to continue editing. */
  initialVertices?: Vertex[] | null;
  confirmLabel?: string;
  /** Shows the "Add GPS point" button. Off for purely on-screen selections. */
  allowGps?: boolean;
  onCancel: () => void;
  onConfirm: (_geometry: DraftGeometry) => void;
}

/**
 * The drawing surface for field geometry.
 *
 * Two ways to place a vertex, because field work needs both: tapping the map
 * for something visible but out of reach (a cliff face across a valley), and
 * "Add GPS point" for standing on the spot. GPS vertices also record the
 * accuracy of the fix, which is what makes the data defensible later.
 *
 * Rendered as a plain Stack screen rather than a modal: on Android a Google
 * Map inside a native modal container draws nothing at all.
 */
export function GeometryDrawer({
  title = 'Draw geometry',
  lockedType,
  initialType = 'point',
  initialVertices,
  confirmLabel = 'Continue',
  allowGps = true,
  onCancel,
  onConfirm,
}: GeometryDrawerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const insets = useSafeAreaInsets();

  const [type, setType] = useState<GeometryType>(lockedType ?? initialType);
  const [vertices, setVertices] = useState<Vertex[]>(initialVertices ?? []);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const mapRef = useRef<MapView | null>(null);
  const hasInitialVertices = (initialVertices?.length ?? 0) > 0;

  const initialRegion =
    initialVertices && initialVertices.length > 0
      ? regionForCoordinates(initialVertices, FALLBACK_REGION, FIT_PADDING, FIT_MIN_DELTA)
      : FALLBACK_REGION;

  // With nothing to frame, open on the surveyor's own position – in the field
  // that is almost always the area of interest.
  useEffect(() => {
    if (hasInitialVertices || !allowGps) return;

    let cancelled = false;

    getCurrentPosition().then(position => {
      if (cancelled || !position) return;

      mapRef.current?.animateToRegion(
        {
          latitude: position.latitude,
          longitude: position.longitude,
          latitudeDelta: FOCUS_DELTA,
          longitudeDelta: FOCUS_DELTA,
        },
        500,
      );
    });

    return () => {
      cancelled = true;
    };
  }, [allowGps, hasInitialVertices]);

  const color = GEOMETRY_COLORS[type];
  const required = MIN_VERTICES[type];
  const canConfirm = vertices.length >= required;

  function addVertex(vertex: Vertex) {
    // A point holds a single vertex, so a second tap moves it rather than
    // silently adding a vertex that could never be saved.
    setVertices(current => (type === 'point' ? [vertex] : [...current, vertex]));
  }

  function handleMapPress(event: MapPressEvent) {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    addVertex({ latitude, longitude, altitude: null });
  }

  function handleVertexDragEnd(index: number, event: MarkerDragStartEndEvent) {
    const { latitude, longitude } = event.nativeEvent.coordinate;

    setVertices(current =>
      current.map((vertex, position) =>
        position === index ? { latitude, longitude, altitude: null } : vertex,
      ),
    );
  }

  async function handleAddGpsPoint() {
    if (locating) return;

    setLocating(true);
    try {
      const position = await getCurrentPosition();
      if (!position) {
        Alert.alert(
          'No position available',
          'Allow location access and make sure location services are turned on.',
        );
        return;
      }

      addVertex({
        latitude: position.latitude,
        longitude: position.longitude,
        altitude: position.altitude,
      });

      // The worst fix in the geometry is the honest figure to report.
      const fix = position.accuracy;
      if (fix !== null) {
        setAccuracy(current => (current === null ? fix : Math.max(current, fix)));
      }

      mapRef.current?.animateToRegion(
        {
          latitude: position.latitude,
          longitude: position.longitude,
          latitudeDelta: FOCUS_DELTA,
          longitudeDelta: FOCUS_DELTA,
        },
        350,
      );
    } finally {
      setLocating(false);
    }
  }

  function handleTypeChange(next: GeometryType) {
    if (next === type) return;

    setType(next);
    // Switching to a point keeps only the first vertex; the map redraws
    // immediately so the change is visible rather than silent.
    if (next === 'point') setVertices(current => current.slice(0, 1));
  }

  function handleUndo() {
    setVertices(current => current.slice(0, -1));
  }

  function handleClear() {
    setVertices([]);
    setAccuracy(null);
  }

  function handleConfirm() {
    if (!canConfirm) return;
    onConfirm({ geometryType: type, vertices, accuracyMeters: accuracy });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel">
          <ThemedText type="default" style={styles.linkLabel}>
            Cancel
          </ThemedText>
        </Pressable>
        <ThemedText type="smallBold">{title}</ThemedText>
        <View style={styles.headerSpacer} />
      </View>

      {/* Geometry type switch */}
      {!lockedType && (
        <View style={[styles.typeRow, { backgroundColor: colors.backgroundElement }]}>
          {GEOMETRY_TYPES.map(option => {
            const selected = option === type;

            return (
              <Pressable
                key={option}
                style={[
                  styles.typeButton,
                  selected && { backgroundColor: GEOMETRY_COLORS[option] },
                ]}
                onPress={() => handleTypeChange(option)}
                accessibilityRole="button"
                accessibilityLabel={`Draw ${GEOMETRY_LABELS[option].toLowerCase()}`}
                accessibilityState={{ selected }}
              >
                <ThemedText
                  type="small"
                  style={[styles.typeLabel, selected && styles.typeLabelSelected]}
                >
                  {GEOMETRY_LABELS[option]}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}

      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        onPress={handleMapPress}
        showsUserLocation={allowGps}
        showsMyLocationButton={false}
        mapType="hybrid"
      >
        {vertices.map((vertex, index) => (
          <Marker
            key={`vertex-${index}`}
            coordinate={vertex}
            anchor={{ x: 0.5, y: 0.5 }}
            draggable
            onDragEnd={event => handleVertexDragEnd(index, event)}
            title={`Vertex ${index + 1}`}
            description={formatCoordinate(vertex)}
          >
            <View style={[styles.vertexBadge, { backgroundColor: color }]}>
              <ThemedText type="small" style={styles.vertexBadgeLabel}>
                {index + 1}
              </ThemedText>
            </View>
          </Marker>
        ))}

        {/* A polygon under construction shows as a line until it can close */}
        {((type === 'line' && vertices.length >= 2) ||
          (type === 'polygon' && vertices.length === 2)) && (
          <Polyline coordinates={vertices} strokeWidth={3} strokeColor={color} />
        )}

        {type === 'polygon' && vertices.length >= 3 && (
          <Polygon
            coordinates={vertices}
            strokeWidth={3}
            strokeColor={color}
            fillColor={POLYGON_FILL}
          />
        )}
      </MapView>

      {/* Live measurements, so the surveyor can sanity check the geometry */}
      <View style={[styles.readout, { backgroundColor: colors.backgroundElement }]}>
        <ThemedText type="small">{measurementLine(type, vertices)}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {hintLine(type, vertices.length, required, accuracy)}
        </ThemedText>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.two }]}>
        {allowGps && (
          <Pressable
            style={({ pressed }) => [
              styles.gpsButton,
              { backgroundColor: colors.backgroundElement },
              pressed && styles.pressed,
            ]}
            onPress={handleAddGpsPoint}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel="Add GPS point"
            accessibilityState={{ disabled: locating, busy: locating }}
          >
            {locating ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <ThemedText type="small" style={styles.actionLabel}>
                ⌖ GPS point
              </ThemedText>
            )}
          </Pressable>
        )}

        {vertices.length > 0 && (
          <>
            <Pressable
              onPress={handleUndo}
              accessibilityRole="button"
              accessibilityLabel="Undo last vertex"
            >
              <ThemedText type="small" style={styles.actionLabel}>
                Undo
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={handleClear}
              accessibilityRole="button"
              accessibilityLabel="Clear geometry"
            >
              <ThemedText type="small" style={styles.actionLabel}>
                Clear
              </ThemedText>
            </Pressable>
          </>
        )}

        <View style={styles.bottomSpacer} />

        <Pressable
          style={({ pressed }) => [
            styles.confirmButton,
            !canConfirm && styles.confirmButtonDisabled,
            pressed && canConfirm && styles.pressed,
          ]}
          onPress={handleConfirm}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel={confirmLabel}
          accessibilityState={{ disabled: !canConfirm }}
        >
          <ThemedText type="small" style={styles.confirmLabel}>
            {confirmLabel}
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

/** The measurement that matters for the current type. */
function measurementLine(type: GeometryType, vertices: Vertex[]): string {
  if (type === 'point') {
    return vertices.length > 0 ? formatCoordinate(vertices[0]) : 'No point placed yet';
  }

  if (type === 'line') {
    return `${vertices.length} vertices · ${formatLength(polylineLength(vertices))}`;
  }

  if (vertices.length < 3) {
    return `${vertices.length} vertices · no area yet`;
  }

  return (
    `${vertices.length} vertices · ${formatArea(polygonArea(vertices))} · ` +
    `${formatLength(polygonPerimeter(vertices))} perimeter`
  );
}

/** What the surveyor still has to do, or the accuracy once they are done. */
function hintLine(
  type: GeometryType,
  count: number,
  required: number,
  accuracy: number | null,
): string {
  if (count < required) {
    const missing = required - count;
    return `Tap the map or use the GPS button – ${missing} more ${
      missing === 1 ? 'vertex' : 'vertices'
    } needed`;
  }

  const parts = ['Drag a vertex to adjust it'];
  if (type !== 'point') parts.push('tap to add more');
  if (accuracy !== null) parts.push(`GPS accuracy ${formatAccuracy(accuracy)}`);

  return parts.join(' · ');
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  linkLabel: {
    color: '#208AEF',
    minWidth: 60,
  },
  headerSpacer: {
    minWidth: 60,
  },
  typeRow: {
    flexDirection: 'row',
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    borderRadius: Spacing.five,
    padding: Spacing.half,
    gap: Spacing.half,
  },
  typeButton: {
    flex: 1,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.five,
    alignItems: 'center',
  },
  typeLabel: {
    fontWeight: '600',
  },
  typeLabelSelected: {
    color: '#ffffff',
  },
  map: {
    flex: 1,
  },
  readout: {
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    gap: Spacing.half,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  bottomSpacer: {
    flex: 1,
  },
  gpsButton: {
    minWidth: 96,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
    alignItems: 'center',
  },
  actionLabel: {
    color: '#208AEF',
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
  vertexBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  vertexBadgeLabel: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12,
  },
  confirmButton: {
    backgroundColor: '#208AEF',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.five,
  },
  confirmButtonDisabled: {
    backgroundColor: '#9E9E9E',
  },
  confirmLabel: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
