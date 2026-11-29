import { Pressable, StyleSheet, TextInput, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SUGGESTED_ATTRIBUTE_KEYS } from '@/constants/attributes';
import { Colors, Spacing } from '@/constants/theme';
import { AttributeInput } from '@/services/featureService';

interface AttributeEditorProps {
  value: AttributeInput[];
  onChange: (_rows: AttributeInput[]) => void;
}

/**
 * Editor for the manually entered attributes of a feature.
 *
 * Free key/value rows rather than a fixed form, because the attributes worth
 * recording depend on the survey: a fault needs strike and dip, a water point
 * needs conductivity. The suggestion chips cover the common cases without
 * limiting what can be entered.
 *
 * Rows are kept exactly as typed, including blank ones – the service layer
 * drops the empties on save, so a half-filled row never blocks the surveyor.
 */
export function AttributeEditor({ value, onChange }: AttributeEditorProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  const usedKeys = new Set(value.map(row => row.key.trim().toLowerCase()));

  function updateRow(index: number, patch: Partial<AttributeInput>) {
    onChange(value.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    onChange(value.filter((_, position) => position !== index));
  }

  function addRow(key = '') {
    onChange([...value, { key, value: '' }]);
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.backgroundElement, color: colors.text },
  ];

  return (
    <View style={styles.container}>
      {value.map((row, index) => (
        <View key={`attribute-${index}`} style={styles.row}>
          <TextInput
            style={[...inputStyle, styles.keyInput]}
            placeholder="Attribute"
            placeholderTextColor={colors.textSecondary}
            value={row.key}
            onChangeText={key => updateRow(index, { key })}
            autoCapitalize="sentences"
            autoCorrect={false}
            accessibilityLabel={`Attribute ${index + 1} name`}
          />
          <TextInput
            style={[...inputStyle, styles.valueInput]}
            placeholder="Value"
            placeholderTextColor={colors.textSecondary}
            value={row.value}
            onChangeText={next => updateRow(index, { value: next })}
            accessibilityLabel={`Attribute ${index + 1} value`}
          />
          <Pressable
            style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
            onPress={() => removeRow(index)}
            accessibilityRole="button"
            accessibilityLabel={`Remove attribute ${row.key || index + 1}`}
          >
            <ThemedText type="small" themeColor="textSecondary">
              ✕
            </ThemedText>
          </Pressable>
        </View>
      ))}

      <Pressable
        style={({ pressed }) => [
          styles.addButton,
          { backgroundColor: colors.backgroundElement },
          pressed && styles.pressed,
        ]}
        onPress={() => addRow()}
        accessibilityRole="button"
        accessibilityLabel="Add attribute"
      >
        <ThemedText type="small" style={styles.addLabel}>
          + Add attribute
        </ThemedText>
      </Pressable>

      {/* One-tap shortcuts, hidden once the attribute is already in the list */}
      <View style={styles.chipRow}>
        {SUGGESTED_ATTRIBUTE_KEYS.filter(key => !usedKeys.has(key.toLowerCase())).map(key => (
          <Pressable
            key={key}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: colors.backgroundElement },
              pressed && styles.pressed,
            ]}
            onPress={() => addRow(key)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${key} attribute`}
          >
            <ThemedText type="small" themeColor="textSecondary">
              {key}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  row: {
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
  keyInput: {
    flex: 4,
  },
  valueInput: {
    flex: 5,
  },
  removeButton: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButton: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.five,
  },
  addLabel: {
    fontWeight: '600',
    color: '#208AEF',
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
  pressed: {
    opacity: 0.7,
  },
});
