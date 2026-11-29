import { useState } from 'react';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import MapView, {
  MapPressEvent,
  Marker,
  MarkerDragStartEndEvent,
  PROVIDER_GOOGLE,
} from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { FALLBACK_REGION, FOCUS_DELTA } from '@/constants/map';
import { Colors, Spacing } from '@/constants/theme';
import { Coordinate } from '@/services/geoService';
import { formatCoordinate } from '@/utils/formatGeometry';

interface LocationPickerProps {
  /** Starting point; when given, the map centres there and shows a marker. */
  initialCoordinate?: Coordinate | null;
  /** Cancel: the caller keeps its previous value. */
  onCancel: () => void;
  /** Confirm: hands the selected point to the caller. */
  onConfirm: (_coordinate: Coordinate) => void;
  title?: string;
}

/**
 * Picks a single coordinate on the map – used for the centre of the radius
 * filter, not for drawing feature geometry (see GeometryDrawer for that).
 *
 * Rendered as its own Stack screen rather than a modal: on Android a Google
 * Map inside a native modal container draws nothing at all.
 */
export function LocationPicker({
  initialCoordinate,
  onCancel,
  onConfirm,
  title = 'Pick location',
}: LocationPickerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const insets = useSafeAreaInsets();

  const [selected, setSelected] = useState<Coordinate | null>(initialCoordinate ?? null);

  const initialRegion = initialCoordinate
    ? { ...initialCoordinate, latitudeDelta: FOCUS_DELTA, longitudeDelta: FOCUS_DELTA }
    : FALLBACK_REGION;

  function handleMapPress(event: MapPressEvent) {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setSelected({ latitude, longitude });
  }

  function handleMarkerDragEnd(event: MarkerDragStartEndEvent) {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setSelected({ latitude, longitude });
  }

  function handleConfirm() {
    if (!selected) return;
    onConfirm(selected);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel">
          <ThemedText type="default" style={styles.cancelLabel}>
            Cancel
          </ThemedText>
        </Pressable>
        <ThemedText type="smallBold">{title}</ThemedText>
        <View style={styles.headerSpacer} />
      </View>

      <MapView
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        onPress={handleMapPress}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {selected && (
          <Marker
            coordinate={selected}
            draggable
            onDragEnd={handleMarkerDragEnd}
            title="Selected location"
          />
        )}
      </MapView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.two }]}>
        <View style={styles.readout}>
          {selected ? (
            <ThemedText type="small">{formatCoordinate(selected)}</ThemedText>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              Tap the map to select a location
            </ThemedText>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.confirmButton,
            !selected && styles.confirmButtonDisabled,
            pressed && selected && { opacity: 0.7 },
          ]}
          onPress={handleConfirm}
          disabled={!selected}
          accessibilityRole="button"
          accessibilityLabel="Confirm location"
          accessibilityState={{ disabled: !selected }}
        >
          <ThemedText type="small" style={styles.confirmLabel}>
            Confirm
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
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
  cancelLabel: {
    color: '#208AEF',
    minWidth: 60,
  },
  headerSpacer: {
    minWidth: 60,
  },
  map: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  readout: {
    flex: 1,
  },
  confirmButton: {
    height: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.two,
    backgroundColor: '#3C3C3E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.4,
  },
  confirmLabel: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
