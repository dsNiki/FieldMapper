import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native';
import MapView, { Marker, Polygon, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_COLORS, GEOMETRY_LABELS, POLYGON_FILL } from '@/constants/geometry';
import { FALLBACK_REGION, FIT_MIN_DELTA, FIT_PADDING } from '@/constants/map';
import { Colors, Spacing } from '@/constants/theme';
import { useDraftFeature } from '@/context/DraftFeatureContext';
import { useCategories } from '@/hooks/useCategories';
import { useFeatureDetails } from '@/hooks/useFeatureDetails';
import { useFeatures } from '@/hooks/useFeatures';
import { shareExport } from '@/services/exportService';
import { featureArea, featureLength, representativePoint } from '@/services/geoService';
import { regionForCoordinates } from '@/services/mapService';
import { photoUri } from '@/services/photoFileService';
import { formatDateTime, MISSING } from '@/utils/formatDate';
import {
  formatAccuracy,
  formatArea,
  formatCoordinate,
  formatLength,
  formatVertexCount,
} from '@/utils/formatGeometry';

/** Everything recorded about one feature, plus edit, export and delete. */
export default function FeatureDetailScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const featureId = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null;

  const { feature, loading, failed } = useFeatureDetails(featureId);
  const { deleteFeature } = useFeatures();
  const { categories } = useCategories();
  const { setDraft } = useDraftFeature();

  const [confirmVisible, setConfirmVisible] = useState(false);
  const [exporting, setExporting] = useState(false);

  const categoryNames = useMemo(
    () => new Map(categories.map(category => [category.id, category.name])),
    [categories],
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }

  if (failed || !feature) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="⚠️"
          title="Feature not found"
          description="It may have been deleted."
          actionLabel="Back to map"
          onAction={() => router.replace('/map')}
        />
      </View>
    );
  }

  // Bound to a local const after the guard above: hoisted function
  // declarations lose the narrowing on `feature`, this keeps it.
  const current = feature;

  const color = GEOMETRY_COLORS[current.geometry_type];
  const anchor = representativePoint(current);
  const categoryName =
    current.category_id === null ? null : (categoryNames.get(current.category_id) ?? null);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/map');
  }

  function editAttributes() {
    // No draft: the editor then works from the stored geometry.
    setDraft(null);
    router.push({ pathname: '/feature/attributes', params: { id: String(current.id) } });
  }

  function editGeometry() {
    // Seeded here so the drawer opens on the existing vertices.
    setDraft({
      geometryType: current.geometry_type,
      vertices: current.vertices,
      accuracyMeters: current.accuracy_m,
    });
    router.push({ pathname: '/feature/draw', params: { id: String(current.id) } });
  }

  function showOnMap() {
    if (!anchor) return;

    router.push({
      pathname: '/map',
      params: {
        focusId: String(current.id),
        latitude: String(anchor.latitude),
        longitude: String(anchor.longitude),
      },
    });
  }

  async function handleExport() {
    if (exporting) return;

    setExporting(true);
    try {
      await shareExport([current], categoryNames, 'geojson');
    } catch (err) {
      Alert.alert(
        'Export failed',
        err instanceof Error ? err.message : 'The export could not be shared.',
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    setConfirmVisible(false);
    try {
      await deleteFeature(current.id);
      goBack();
    } catch {
      Alert.alert('Could not delete', 'Deleting the feature failed. Please try again.');
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back">
          <ThemedText type="default" style={styles.linkLabel}>
            ‹ Back
          </ThemedText>
        </Pressable>
        <View style={[styles.typePill, { backgroundColor: color }]}>
          <ThemedText type="small" style={styles.typePillLabel}>
            {GEOMETRY_LABELS[current.geometry_type]}
          </ThemedText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="smallBold" style={styles.title}>
          {current.name ?? `Untitled ${GEOMETRY_LABELS[current.geometry_type].toLowerCase()}`}
        </ThemedText>

        {/* Geometry preview – non-interactive, it is a summary not a map tool */}
        {current.vertices.length > 0 && (
          <View style={styles.mapCard}>
            <MapView
              style={styles.map}
              provider={PROVIDER_GOOGLE}
              mapType="hybrid"
              initialRegion={regionForCoordinates(
                current.vertices,
                FALLBACK_REGION,
                FIT_PADDING,
                FIT_MIN_DELTA,
              )}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              pointerEvents="none"
            >
              {current.geometry_type === 'point' && (
                <Marker coordinate={current.vertices[0]} pinColor={color} />
              )}
              {current.geometry_type === 'line' && (
                <Polyline coordinates={current.vertices} strokeWidth={4} strokeColor={color} />
              )}
              {current.geometry_type === 'polygon' && (
                <Polygon
                  coordinates={current.vertices}
                  strokeWidth={3}
                  strokeColor={color}
                  fillColor={POLYGON_FILL}
                />
              )}
            </MapView>
          </View>
        )}

        {/* Geometry facts */}
        <Section title="Geometry">
          <Row label="Type" value={GEOMETRY_LABELS[current.geometry_type]} />
          <Row label="Vertices" value={formatVertexCount(current.vertices.length)} />
          <Row label="Centre" value={formatCoordinate(anchor)} />
          {current.geometry_type !== 'point' && (
            <Row
              label={current.geometry_type === 'polygon' ? 'Perimeter' : 'Length'}
              value={formatLength(featureLength(feature))}
            />
          )}
          {current.geometry_type === 'polygon' && (
            <Row label="Area" value={formatArea(featureArea(feature))} />
          )}
          <Row label="GPS accuracy" value={formatAccuracy(current.accuracy_m)} />
        </Section>

        {/* Record facts */}
        <Section title="Record">
          <Row label="Feature class" value={categoryName ?? MISSING} />
          <Row label="Recorded at" value={formatDateTime(current.recorded_at)} />
          <Row label="Created" value={formatDateTime(current.created_at)} />
          {current.updated_at && (
            <Row label="Last edited" value={formatDateTime(current.updated_at)} />
          )}
        </Section>

        {current.description && (
          <Section title="Field notes">
            <ThemedText type="small">{current.description}</ThemedText>
          </Section>
        )}

        {/* Manual attributes */}
        {current.attributes.length > 0 && (
          <Section title="Attributes">
            {current.attributes.map(attribute => (
              <Row key={attribute.id} label={attribute.key} value={attribute.value ?? MISSING} />
            ))}
          </Section>
        )}

        {/* Photos – the file name is the attribute that leaves with the data */}
        <Section title={`Photos (${current.photos.length})`}>
          {current.photos.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No photo attached.
            </ThemedText>
          ) : (
            current.photos.map(photo => (
              <View key={photo.id} style={styles.photoRow}>
                <Image
                  source={{ uri: photoUri(photo.file_name) }}
                  style={styles.photo}
                  contentFit="cover"
                  accessibilityLabel={`Photo ${photo.file_name}`}
                />
                <View style={styles.photoMeta}>
                  <ThemedText type="small" numberOfLines={1} ellipsizeMode="middle">
                    {photo.file_name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {photo.taken_at ? formatDateTime(photo.taken_at) : 'No capture time'}
                  </ThemedText>
                  {photo.latitude !== null && photo.longitude !== null && (
                    <ThemedText type="small" themeColor="textSecondary">
                      EXIF{' '}
                      {formatCoordinate({
                        latitude: photo.latitude,
                        longitude: photo.longitude,
                      })}
                    </ThemedText>
                  )}
                </View>
              </View>
            ))
          )}
        </Section>
      </ScrollView>

      <View style={[styles.actionBar, { paddingBottom: insets.bottom + Spacing.two }]}>
        <ActionButton
          label="Show on map"
          onPress={showOnMap}
          disabled={anchor === null}
          background={colors.backgroundElement}
        />
        <ActionButton
          label="Geometry"
          onPress={editGeometry}
          background={colors.backgroundElement}
        />
        <ActionButton
          label="Attributes"
          onPress={editAttributes}
          background={colors.backgroundElement}
        />
        <ActionButton
          label={exporting ? '...' : 'Export'}
          onPress={handleExport}
          disabled={exporting}
          background={colors.backgroundElement}
        />
        <ActionButton
          label="Delete"
          onPress={() => setConfirmVisible(true)}
          background="#E53935"
          labelColor="#ffffff"
        />
      </View>

      <ConfirmDialog
        visible={confirmVisible}
        title="Delete feature?"
        message="The geometry, its attributes and its photos will be removed. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmVisible(false)}
      />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  return (
    <View style={[styles.section, { backgroundColor: colors.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.rowLabel}>
        {label}
      </ThemedText>
      <ThemedText type="small" style={styles.rowValue} numberOfLines={2}>
        {value}
      </ThemedText>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  disabled = false,
  background,
  labelColor,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  background: string;
  labelColor?: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionButton,
        { backgroundColor: background },
        disabled && styles.inactive,
        pressed && !disabled && styles.pressed,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <ThemedText
        type="small"
        style={[styles.actionLabel, labelColor ? { color: labelColor } : null]}
        numberOfLines={1}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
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
    fontWeight: '600',
  },
  typePill: {
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.five,
  },
  typePillLabel: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  mapCard: {
    height: 200,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  section: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  rowLabel: {
    flex: 4,
  },
  rowValue: {
    flex: 6,
    textAlign: 'right',
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  photo: {
    width: 64,
    height: 64,
    borderRadius: Spacing.one,
  },
  photoMeta: {
    flex: 1,
  },
  actionBar: {
    flexDirection: 'row',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  actionButton: {
    flex: 1,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  actionLabel: {
    fontWeight: '600',
    fontSize: 12,
  },
  inactive: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
});
