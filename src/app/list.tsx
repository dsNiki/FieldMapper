import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { FeatureListItem } from '@/components/FeatureListItem';
import { FilterPanel } from '@/components/FilterPanel';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ViewToggle } from '@/components/ViewToggle';
import { Colors, Spacing } from '@/constants/theme';
import { useDraftFeature } from '@/context/DraftFeatureContext';
import { Feature } from '@/db/types';
import { useCategories } from '@/hooks/useCategories';
import { useFilters } from '@/hooks/useFilters';
import { shareExport } from '@/services/exportService';

/** Tabular view of the collected features, with export for the whole survey. */
export default function ListScreen() {
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [exporting, setExporting] = useState(false);

  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  const { filteredFeatures, loading, failed, query, setQuery, isFiltering, clearFilters } =
    useFilters();
  const { categories } = useCategories();
  const { clearDraft } = useDraftFeature();

  const categoryNames = useMemo(
    () => new Map(categories.map(category => [category.id, category.name])),
    [categories],
  );

  function startDrawing() {
    clearDraft();
    router.push('/feature/draw');
  }

  function openFeature(feature: Feature) {
    router.push(`/feature/${feature.id}`);
  }

  /**
   * Exports exactly what the list shows, filters included – the surveyor can
   * narrow down to one day or one feature class and hand off just that.
   */
  async function handleExport(format: 'geojson' | 'csv') {
    if (exporting || filteredFeatures.length === 0) return;

    setExporting(true);
    try {
      await shareExport(filteredFeatures, categoryNames, format);
    } catch (err) {
      Alert.alert(
        'Export failed',
        err instanceof Error ? err.message : 'The export could not be shared.',
      );
    } finally {
      setExporting(false);
    }
  }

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

        {/* Survey-level summary and export */}
        <View style={styles.summaryRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {filteredFeatures.length} {filteredFeatures.length === 1 ? 'feature' : 'features'}
          </ThemedText>

          <View style={styles.exportRow}>
            <Pressable
              onPress={() => handleExport('geojson')}
              disabled={exporting || filteredFeatures.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Export as GeoJSON"
              accessibilityState={{ disabled: exporting || filteredFeatures.length === 0 }}
            >
              <ThemedText
                type="small"
                style={[
                  styles.linkLabel,
                  (exporting || filteredFeatures.length === 0) && styles.inactive,
                ]}
              >
                GeoJSON
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={() => handleExport('csv')}
              disabled={exporting || filteredFeatures.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Export as CSV"
              accessibilityState={{ disabled: exporting || filteredFeatures.length === 0 }}
            >
              <ThemedText
                type="small"
                style={[
                  styles.linkLabel,
                  (exporting || filteredFeatures.length === 0) && styles.inactive,
                ]}
              >
                CSV
              </ThemedText>
            </Pressable>
          </View>
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.textSecondary} />
          </View>
        ) : failed ? (
          <EmptyState
            icon="⚠️"
            title="Could not load the survey"
            description="Reading the local database failed. Restart the app and try again."
          />
        ) : (
          <FlatList
            data={filteredFeatures}
            keyExtractor={feature => String(feature.id)}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <FeatureListItem
                feature={item}
                categoryName={
                  item.category_id === null ? null : (categoryNames.get(item.category_id) ?? null)
                }
                onPress={openFeature}
              />
            )}
            ListEmptyComponent={
              isFiltering ? (
                <EmptyState
                  icon="🔍"
                  title="No features match the filters"
                  description="Adjust or clear the filters to see your other records."
                  actionLabel="Clear filters"
                  onAction={clearFilters}
                />
              ) : (
                <EmptyState
                  icon="🗺️"
                  title="No features collected yet"
                  description="Draw a point, line or polygon to record your first observation."
                  actionLabel="New feature"
                  onAction={startDrawing}
                />
              )
            }
          />
        )}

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
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  exportRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  linkLabel: {
    color: '#208AEF',
    fontWeight: '600',
  },
  inactive: {
    opacity: 0.4,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
    flexGrow: 1,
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
  pressed: {
    opacity: 0.7,
  },
});
