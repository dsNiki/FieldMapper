import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_COLORS, GEOMETRY_GLYPHS } from '@/constants/geometry';
import { Feature } from '@/db/types';
import { photoUri } from '@/services/photoFileService';

interface FeatureMarkerProps {
  feature: Feature;
  /** Coordinate to pin the marker to – the vertex, or a shape's centroid. */
  latitude: number;
  longitude: number;
  selected?: boolean;
  onPress: (_feature: Feature) => void;
}

/**
 * Map marker for one feature.
 *
 * Shows the first photo as a thumbnail when there is one, since a photographed
 * outcrop is far easier to recognise by its image than by a label; otherwise it
 * falls back to the glyph for its geometry type. Colour always encodes the
 * geometry type, consistently with how lines and polygons are stroked.
 */
export function FeatureMarker({
  feature,
  latitude,
  longitude,
  selected = false,
  onPress,
}: FeatureMarkerProps) {
  const [imageLoaded, setImageLoaded] = useState(false);

  const color = GEOMETRY_COLORS[feature.geometry_type];
  const photo = feature.photos[0];

  return (
    <Marker
      coordinate={{ latitude, longitude }}
      onPress={() => onPress(feature)}
      anchor={{ x: 0.5, y: 0.5 }}
      title={feature.name ?? `Feature #${feature.id}`}
      // Redrawing a marker on every frame is expensive; only needed until the
      // thumbnail has actually loaded.
      tracksViewChanges={photo ? !imageLoaded : false}
    >
      <View
        style={[
          styles.badge,
          { borderColor: color },
          selected && styles.badgeSelected,
          selected && { borderColor: '#ffffff', backgroundColor: color },
        ]}
      >
        {photo ? (
          <Image
            source={{ uri: photoUri(photo.file_name) }}
            style={styles.thumbnail}
            contentFit="cover"
            onLoadEnd={() => setImageLoaded(true)}
          />
        ) : (
          <View style={[styles.glyphWrapper, { backgroundColor: color }]}>
            <ThemedText style={styles.glyph}>{GEOMETRY_GLYPHS[feature.geometry_type]}</ThemedText>
          </View>
        )}
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  badgeSelected: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  glyphWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glyph: {
    color: '#ffffff',
    fontSize: 16,
    lineHeight: 20,
  },
});
