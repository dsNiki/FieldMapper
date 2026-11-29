import { router } from 'expo-router';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_COLORS, GEOMETRY_LABELS, GEOMETRY_TYPES } from '@/constants/geometry';
import { Colors, Spacing } from '@/constants/theme';
import { useAreaPick } from '@/context/AreaPickContext';
import { useLocationPick } from '@/context/LocationPickContext';
import { useCategories } from '@/hooks/useCategories';
import { useFilters } from '@/hooks/useFilters';
import { formatCoordinate } from '@/utils/formatGeometry';

const DEFAULT_RADIUS_M = 500;

const RADIUS_PRESETS: { meters: number; label: string }[] = [
  { meters: 250, label: '250 m' },
  { meters: 500, label: '500 m' },
  { meters: 1000, label: '1 km' },
  { meters: 5000, label: '5 km' },
];

/** Bottom sheet holding every filter applied to the map and the list. */
export function FilterPanel({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const insets = useSafeAreaInsets();

  const {
    categoryId,
    setCategory,
    geometryType,
    setGeometryType,
    dateFrom,
    dateTo,
    setDateRange,
    radiusCenter,
    radiusMeters,
    setRadius,
    polygon,
    setPolygon,
    clearFilters,
    isFiltering,
    filteredFeatures,
  } = useFilters();

  const { categories } = useCategories();
  const { setRequest } = useLocationPick();
  const { setRequest: setAreaRequest } = useAreaPick();

  function openCenterPicker() {
    onClose();

    setRequest({
      initial: radiusCenter,
      onPicked: coordinate => setRadius(coordinate, radiusMeters ?? DEFAULT_RADIUS_M),
    });
    router.push('/pick/location');
  }

  function openAreaPicker() {
    onClose();

    setAreaRequest({ initial: polygon, onPicked: setPolygon });
    router.push('/pick/area');
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.backgroundElement, color: colors.text },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Backdrop – tapping the empty area above the sheet closes it */}
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />

        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.two },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.backgroundSelected }]} />

          <View style={styles.header}>
            <ThemedText type="default" themeColor="textSecondary">
              Filters
            </ThemedText>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
              <ThemedText type="default" style={styles.closeButton}>
                ✕ Close
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Geometry type */}
            <ThemedText type="small" themeColor="textSecondary">
              Geometry type
            </ThemedText>
            <View style={styles.chipRow}>
              {GEOMETRY_TYPES.map(type => {
                const selected = geometryType === type;

                return (
                  <Pressable
                    key={type}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? GEOMETRY_COLORS[type]
                          : colors.backgroundElement,
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setGeometryType(selected ? null : type)}
                    accessibilityRole="button"
                    accessibilityLabel={`${GEOMETRY_LABELS[type]} filter`}
                    accessibilityState={{ selected }}
                  >
                    <ThemedText
                      type="small"
                      style={selected ? styles.chipLabelSelected : undefined}
                    >
                      {GEOMETRY_LABELS[type]}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {/* Feature class */}
            <ThemedText type="small" themeColor="textSecondary">
              Feature class
            </ThemedText>
            <View style={styles.chipRow}>
              {categories.map(category => {
                const selected = categoryId === category.id;

                return (
                  <Pressable
                    key={category.id}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? colors.backgroundSelected
                          : colors.backgroundElement,
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setCategory(selected ? null : category.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${category.name} filter`}
                    accessibilityState={{ selected }}
                  >
                    <ThemedText type="small">{category.name}</ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {/* Recorded between */}
            <ThemedText type="small" themeColor="textSecondary">
              Recorded between
            </ThemedText>
            <View style={styles.dateRow}>
              <TextInput
                style={[...inputStyle, styles.dateInput]}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSecondary}
                value={dateFrom ?? ''}
                onChangeText={text => setDateRange(text.trim() ? text : null, dateTo)}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="From date"
              />
              <ThemedText type="small" themeColor="textSecondary">
                —
              </ThemedText>
              <TextInput
                style={[...inputStyle, styles.dateInput]}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSecondary}
                value={dateTo ?? ''}
                onChangeText={text => setDateRange(dateFrom, text.trim() ? text : null)}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="To date"
              />
            </View>

            {/* Distance from a point */}
            <ThemedText type="small" themeColor="textSecondary">
              Within distance of
            </ThemedText>

            <ThemedText type="small">
              {radiusCenter ? formatCoordinate(radiusCenter) : 'No centre selected'}
            </ThemedText>

            <View style={styles.chipRow}>
              {RADIUS_PRESETS.map(preset => {
                const selected = radiusMeters === preset.meters;

                return (
                  <Pressable
                    key={preset.meters}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? colors.backgroundSelected
                          : colors.backgroundElement,
                      },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setRadius(radiusCenter, selected ? null : preset.meters)}
                    accessibilityRole="button"
                    accessibilityLabel={`${preset.label} radius`}
                    accessibilityState={{ selected }}
                  >
                    <ThemedText type="small">{preset.label}</ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.linkRow}>
              <Pressable
                onPress={openCenterPicker}
                accessibilityRole="button"
                accessibilityLabel="Pick centre on map"
              >
                <ThemedText type="small" style={styles.linkLabel}>
                  Pick centre on map
                </ThemedText>
              </Pressable>

              {radiusCenter !== null && (
                <Pressable
                  onPress={() => setRadius(null, null)}
                  accessibilityRole="button"
                  accessibilityLabel="Clear distance filter"
                >
                  <ThemedText type="small" style={styles.linkLabel}>
                    Clear
                  </ThemedText>
                </Pressable>
              )}
            </View>

            {/* Area of interest */}
            <ThemedText type="small" themeColor="textSecondary">
              Area of interest
            </ThemedText>

            <ThemedText type="small">
              {polygon && polygon.length > 0
                ? `Polygon with ${polygon.length} vertices`
                : 'No area selected'}
            </ThemedText>

            <View style={styles.linkRow}>
              <Pressable
                onPress={openAreaPicker}
                accessibilityRole="button"
                accessibilityLabel="Draw area on map"
              >
                <ThemedText type="small" style={styles.linkLabel}>
                  Draw area on map
                </ThemedText>
              </Pressable>

              {polygon !== null && polygon.length > 0 && (
                <Pressable
                  onPress={() => setPolygon(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Clear area filter"
                >
                  <ThemedText type="small" style={styles.linkLabel}>
                    Clear
                  </ThemedText>
                </Pressable>
              )}
            </View>

            <ThemedText type="small" themeColor="textSecondary">
              {filteredFeatures.length} matching{' '}
              {filteredFeatures.length === 1 ? 'feature' : 'features'}
            </ThemedText>
          </ScrollView>

          <View style={styles.bottomBar}>
            <Pressable
              style={({ pressed }) => [
                styles.bottomButton,
                { backgroundColor: colors.backgroundElement },
                !isFiltering && styles.inactive,
                pressed && styles.pressed,
              ]}
              onPress={clearFilters}
              accessibilityRole="button"
              accessibilityLabel="Clear filters"
            >
              <ThemedText type="small" style={styles.bottomButtonLabel}>
                Clear filters
              </ThemedText>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.bottomButton,
                styles.doneButton,
                pressed && styles.pressed,
              ]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Done"
            >
              <ThemedText type="small" style={[styles.bottomButtonLabel, styles.doneButtonLabel]}>
                Done
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: Spacing.three,
    borderTopRightRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
  },
  closeButton: {
    color: '#208AEF',
  },
  scrollContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.five,
  },
  chipLabelSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
  },
  dateInput: {
    flex: 1,
  },
  linkRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  linkLabel: {
    color: '#208AEF',
    fontWeight: '600',
  },
  bottomBar: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  bottomButton: {
    flex: 1,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  bottomButtonLabel: {
    fontWeight: '600',
  },
  doneButton: {
    backgroundColor: '#208AEF',
  },
  doneButtonLabel: {
    color: '#ffffff',
  },
  inactive: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});
