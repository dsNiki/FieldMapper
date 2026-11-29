import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import MapView, { MapType, Polygon, Polyline, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClusterMarker } from '@/components/ClusterMarker';
import { FeatureMarker } from '@/components/FeatureMarker';
import { FilterPanel } from '@/components/FilterPanel';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ViewToggle } from '@/components/ViewToggle';
import { GEOMETRY_COLORS, POLYGON_FILL } from '@/constants/geometry';
import {
  CLUSTER_ZOOM_MIN_DELTA,
  CLUSTER_ZOOM_PADDING,
  FALLBACK_REGION,
  FOCUS_DELTA,
} from '@/constants/map';
import { Colors, Spacing } from '@/constants/theme';
import { useDraftFeature } from '@/context/DraftFeatureContext';
import { Feature } from '@/db/types';
import { useFilters } from '@/hooks/useFilters';
import {
  boundsRegion,
  ClusterMarkerData,
  mappableFeatures,
  prepareMarkers,
  prepareShapes,
} from '@/services/mapService';

/** Satellite first: imagery is what makes a geological feature recognisable. */
const MAP_TYPES: MapType[] = ['hybrid', 'standard', 'terrain'];

const MAP_TYPE_LABELS: Record<string, string> = {
  hybrid: 'Satellite',
  standard: 'Map',
  terrain: 'Terrain',
};

/**
 * The main map: every collected feature, and the entry point for drawing a new
 * one. Point features cluster as the map zooms out; lines and polygons always
 * render as their actual shape.
 */
export default function MapScreen() {
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [mapTypeIndex, setMapTypeIndex] = useState(0);

  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  const { focusId, latitude, longitude } = useLocalSearchParams<{
    focusId?: string;
    latitude?: string;
    longitude?: string;
  }>();

  const { filteredFeatures, loading, failed, query, setQuery, isFiltering, clearFilters } =
    useFilters();
  const { clearDraft } = useDraftFeature();

  const mappable = useMemo(() => mappableFeatures(filteredFeatures), [filteredFeatures]);

  const mapRef = useRef<MapView | null>(null);
  const didFit = useRef(false);

  const focusLat = latitude ? Number(latitude) : NaN;
  const focusLon = longitude ? Number(longitude) : NaN;
  const hasFocus = Number.isFinite(focusLat) && Number.isFinite(focusLon);

  const initialRegion: Region = hasFocus
    ? {
        latitude: focusLat,
        longitude: focusLon,
        latitudeDelta: FOCUS_DELTA,
        longitudeDelta: FOCUS_DELTA,
      }
    : FALLBACK_REGION;

  const [region, setRegion] = useState<Region>(initialRegion);

  // Clustering depends on the visible span, so it is recomputed when the
  // gesture settles rather than on every frame of the pan.
  const markers = useMemo(() => prepareMarkers(mappable, region), [mappable, region]);
  const shapes = useMemo(() => prepareShapes(mappable), [mappable]);

  useEffect(() => {
    if (hasFocus || didFit.current || mappable.length === 0) return;

    didFit.current = true;
    mapRef.current?.animateToRegion(boundsRegion(mappable, FALLBACK_REGION), 400);
  }, [mappable, hasFocus]);

  function handleClusterPress(cluster: ClusterMarkerData) {
    mapRef.current?.animateToRegion(
      boundsRegion(cluster.features, FALLBACK_REGION, CLUSTER_ZOOM_PADDING, CLUSTER_ZOOM_MIN_DELTA),
      350,
    );
  }

  function openFeature(feature: Feature) {
    router.push(`/feature/${feature.id}`);
  }

  function startDrawing() {
    // A leftover draft from an abandoned capture must not seed the new one.
    clearDraft();
    router.push('/feature/draw');
  }

  const showEmptyOverlay = !loading && !failed && mappable.length === 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TextInput
            style={[
              styles.searchBar,
              { backgroundColor: colors.backgroundElement, color: colors.text },
            ]}
            placeholder="Search features..."
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel="Search features"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
          />
          <ViewToggle />
        </View>

        <View style={styles.mapWrapper}>
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_GOOGLE}
            mapType={MAP_TYPES[mapTypeIndex]}
            initialRegion={initialRegion}
            onRegionChangeComplete={setRegion}
            showsUserLocation
            showsMyLocationButton
          >
            {/* Lines and polygons, drawn beneath the markers */}
            {shapes.map(shape =>
              shape.feature.geometry_type === 'line' ? (
                <Polyline
                  key={shape.key}
                  coordinates={shape.coordinates}
                  strokeWidth={focusId === String(shape.feature.id) ? 6 : 4}
                  strokeColor={GEOMETRY_COLORS.line}
                  tappable
                  onPress={() => openFeature(shape.feature)}
                />
              ) : (
                <Polygon
                  key={shape.key}
                  coordinates={shape.coordinates}
                  strokeWidth={focusId === String(shape.feature.id) ? 5 : 3}
                  strokeColor={GEOMETRY_COLORS.polygon}
                  fillColor={POLYGON_FILL}
                  tappable
                  onPress={() => openFeature(shape.feature)}
                />
              ),
            )}

            {/* Label markers for shapes, so they can be opened by tapping */}
            {shapes.map(shape => (
              <FeatureMarker
                key={`${shape.key}-anchor`}
                feature={shape.feature}
                latitude={shape.anchor.latitude}
                longitude={shape.anchor.longitude}
                selected={focusId === String(shape.feature.id)}
                onPress={openFeature}
              />
            ))}

            {/* Point features, clustered */}
            {markers.map(marker =>
              marker.type === 'cluster' ? (
                <ClusterMarker key={marker.key} cluster={marker} onPress={handleClusterPress} />
              ) : (
                <FeatureMarker
                  key={marker.key}
                  feature={marker.feature}
                  latitude={marker.latitude}
                  longitude={marker.longitude}
                  selected={focusId === String(marker.feature.id)}
                  onPress={openFeature}
                />
              ),
            )}
          </MapView>

          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator color={colors.textSecondary} />
            </View>
          )}

          {/* Base map switch – satellite, plain map or terrain */}
          <Pressable
            style={({ pressed }) => [
              styles.mapTypeButton,
              { backgroundColor: colors.background },
              pressed && styles.pressed,
            ]}
            onPress={() => setMapTypeIndex(current => (current + 1) % MAP_TYPES.length)}
            accessibilityRole="button"
            accessibilityLabel={`Base map: ${MAP_TYPE_LABELS[MAP_TYPES[mapTypeIndex]]}`}
          >
            <ThemedText type="small" style={styles.mapTypeLabel}>
              {MAP_TYPE_LABELS[MAP_TYPES[mapTypeIndex]]}
            </ThemedText>
          </Pressable>

          {showEmptyOverlay && (
            <View style={styles.emptyOverlay} pointerEvents="box-none">
              <View style={[styles.emptyCard, { backgroundColor: colors.background }]}>
                <ThemedText type="small" style={styles.emptyTitle}>
                  {isFiltering ? 'No features match the filters' : 'No features collected yet'}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                  {isFiltering
                    ? 'Adjust or clear the filters to see your other records.'
                    : 'Draw a point, line or polygon to record your first observation.'}
                </ThemedText>
                <Pressable
                  style={({ pressed }) => [
                    styles.emptyAction,
                    { backgroundColor: colors.backgroundElement },
                    pressed && styles.pressed,
                  ]}
                  onPress={isFiltering ? clearFilters : startDrawing}
                  accessibilityRole="button"
                  accessibilityLabel={isFiltering ? 'Clear filters' : 'New feature'}
                >
                  <ThemedText type="small" style={styles.emptyActionLabel}>
                    {isFiltering ? 'Clear filters' : 'New feature'}
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <View style={styles.bottomBar}>
          <Pressable
            style={[styles.filtersButton, { backgroundColor: colors.backgroundElement }]}
            onPress={() => setFiltersVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={isFiltering ? 'Filters (active)' : 'Filters'}
          >
            <ThemedText type="small">Filters</ThemedText>
            {isFiltering && <View style={styles.filtersBadge} />}
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.drawButton, pressed && styles.pressed]}
            onPress={startDrawing}
            accessibilityRole="button"
            accessibilityLabel="New feature"
          >
            <ThemedText type="small" style={styles.drawButtonLabel}>
              + New feature
            </ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>

      <FilterPanel visible={filtersVisible} onClose={() => setFiltersVisible(false)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  searchBar: {
    flex: 1,
    height: 36,
    borderRadius: Spacing.five,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  mapWrapper: {
    flex: 1,
    marginHorizontal: Spacing.three,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
  },
  mapTypeButton: {
    position: 'absolute',
    left: Spacing.two,
    bottom: Spacing.two,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.five,
    opacity: 0.9,
  },
  mapTypeLabel: {
    fontWeight: '600',
  },
  emptyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
  },
  emptyCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
    alignItems: 'center',
  },
  emptyTitle: {
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyAction: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.five,
  },
  emptyActionLabel: {
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  filtersButton: {
    flex: 1,
    height: 44,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
  },
  filtersBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E53935',
  },
  drawButton: {
    flex: 1,
    height: 44,
    borderRadius: Spacing.five,
    backgroundColor: '#208AEF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  drawButtonLabel: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
