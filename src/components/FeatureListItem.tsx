import { Image } from 'expo-image';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_COLORS, GEOMETRY_GLYPHS, GEOMETRY_LABELS } from '@/constants/geometry';
import { Colors, Spacing } from '@/constants/theme';
import { Feature } from '@/db/types';
import { featureArea, featureLength } from '@/services/geoService';
import { photoUri } from '@/services/photoFileService';
import { formatDateTime } from '@/utils/formatDate';
import { formatArea, formatLength, formatVertexCount } from '@/utils/formatGeometry';

interface FeatureListItemProps {
  feature: Feature;
  /** Class name resolved from the category id, or null. */
  categoryName: string | null;
  onPress: (_feature: Feature) => void;
}

/** One row of the feature list: what it is, how big it is, what is attached. */
export function FeatureListItem({ feature, categoryName, onPress }: FeatureListItemProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  const color = GEOMETRY_COLORS[feature.geometry_type];
  const photo = feature.photos[0];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.backgroundElement },
        pressed && styles.pressed,
      ]}
      onPress={() => onPress(feature)}
      accessibilityRole="button"
      accessibilityLabel={`${GEOMETRY_LABELS[feature.geometry_type]}: ${
        feature.name ?? `feature ${feature.id}`
      }`}
    >
      {photo ? (
        <Image
          source={{ uri: photoUri(photo.file_name) }}
          style={styles.thumbnail}
          contentFit="cover"
        />
      ) : (
        <View style={[styles.thumbnail, styles.glyphBox, { backgroundColor: color }]}>
          <ThemedText style={styles.glyph}>{GEOMETRY_GLYPHS[feature.geometry_type]}</ThemedText>
        </View>
      )}

      <View style={styles.body}>
        <ThemedText type="small" numberOfLines={1}>
          {feature.name ?? `Untitled ${GEOMETRY_LABELS[feature.geometry_type].toLowerCase()}`}
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {[categoryName, measurement(feature)].filter(Boolean).join(' · ')}
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {details(feature)}
        </ThemedText>
      </View>

      <View style={[styles.typePill, { backgroundColor: color }]}>
        <ThemedText type="small" style={styles.typePillLabel}>
          {GEOMETRY_LABELS[feature.geometry_type]}
        </ThemedText>
      </View>
    </Pressable>
  );
}

function measurement(feature: Feature): string {
  if (feature.geometry_type === 'point') return formatVertexCount(feature.vertices.length);
  if (feature.geometry_type === 'line') return formatLength(featureLength(feature));
  return formatArea(featureArea(feature));
}

function details(feature: Feature): string {
  const parts = [formatDateTime(feature.recorded_at ?? feature.created_at)];

  if (feature.photos.length > 0) {
    parts.push(`${feature.photos.length} ${feature.photos.length === 1 ? 'photo' : 'photos'}`);
  }
  if (feature.attributes.length > 0) {
    parts.push(
      `${feature.attributes.length} ${
        feature.attributes.length === 1 ? 'attribute' : 'attributes'
      }`,
    );
  }

  return parts.join(' · ');
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: Spacing.one,
  },
  glyphBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  glyph: {
    color: '#ffffff',
    fontSize: 22,
    lineHeight: 28,
  },
  body: {
    flex: 1,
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
  pressed: {
    opacity: 0.7,
  },
});
