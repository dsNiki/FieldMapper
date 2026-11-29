import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useColorScheme } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useCategories } from '@/hooks/useCategories';

interface CategoryPickerProps {
  /** Selected class id, or null for none. */
  value: number | null;
  onChange: (_categoryId: number | null) => void;
  placeholder?: string;
}

/**
 * Dropdown for the feature class.
 *
 * Works in ids rather than names: that is what the database stores, so the
 * value needs no resolution step and cannot drift out of sync with the table.
 */
export function CategoryPicker({
  value,
  onChange,
  placeholder = 'Feature class',
}: CategoryPickerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const { categories } = useCategories();

  const [open, setOpen] = useState(false);

  const selectedName = categories.find(category => category.id === value)?.name ?? null;

  function select(categoryId: number | null) {
    onChange(categoryId);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        style={[styles.trigger, { backgroundColor: colors.backgroundElement }]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Choose feature class"
      >
        <ThemedText
          type="small"
          themeColor={selectedName ? 'text' : 'textSecondary'}
          numberOfLines={1}
        >
          {selectedName ?? placeholder}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          ▼
        </ThemedText>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.background }]}>
            <ThemedText type="smallBold" style={styles.sheetTitle}>
              Feature class
            </ThemedText>

            <ScrollView style={styles.list}>
              <Option label="No class" selected={value === null} onPress={() => select(null)} />

              {categories.map(category => (
                <Option
                  key={category.id}
                  label={category.name}
                  selected={value === category.id}
                  onPress={() => select(category.id)}
                />
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function Option({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.option,
        selected && { backgroundColor: colors.backgroundSelected },
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
    >
      <ThemedText type="small">{label}</ThemedText>
      {selected && (
        <ThemedText type="small" themeColor="textSecondary">
          ✓
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  sheet: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    maxHeight: '70%',
    gap: Spacing.two,
  },
  sheetTitle: {
    paddingHorizontal: Spacing.two,
  },
  list: {
    flexGrow: 0,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});
