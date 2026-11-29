import { Image } from 'expo-image';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { FeaturePhoto } from '@/db/types';
import { CapturedPhoto } from '@/services/photoCaptureService';
import { photoUri } from '@/services/photoFileService';
import { formatDateTime } from '@/utils/formatDate';

interface PhotoAttachmentListProps {
  /** Photos already saved with the feature. */
  stored: FeaturePhoto[];
  /** Photos taken during this edit, not yet written to disk. */
  pending: CapturedPhoto[];
  onRemoveStored: (_id: number) => void;
  onRemovePending: (_index: number) => void;
}

/**
 * The photo attributes of a feature.
 *
 * Each row shows the file name as prominently as the thumbnail, because the
 * file name is the attribute that travels with the feature into the exported
 * data – the surveyor needs to see what will be recorded, not just the image.
 */
export function PhotoAttachmentList({
  stored,
  pending,
  onRemoveStored,
  onRemovePending,
}: PhotoAttachmentListProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];

  if (stored.length === 0 && pending.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        No photo attached yet.
      </ThemedText>
    );
  }

  return (
    <View style={styles.container}>
      {stored.map(photo => (
        <Row
          key={`stored-${photo.id}`}
          uri={photoUri(photo.file_name)}
          fileName={photo.file_name}
          subtitle={photo.taken_at ? `Taken ${formatDateTime(photo.taken_at)}` : 'Saved'}
          backgroundColor={colors.backgroundElement}
          onRemove={() => onRemoveStored(photo.id)}
        />
      ))}

      {pending.map((photo, index) => (
        <Row
          key={`pending-${photo.fileName}`}
          uri={photo.uri}
          fileName={photo.fileName}
          subtitle="Not saved yet"
          backgroundColor={colors.backgroundElement}
          onRemove={() => onRemovePending(index)}
        />
      ))}
    </View>
  );
}

function Row({
  uri,
  fileName,
  subtitle,
  backgroundColor,
  onRemove,
}: {
  uri: string;
  fileName: string;
  subtitle: string;
  backgroundColor: string;
  onRemove: () => void;
}) {
  return (
    <View style={[styles.row, { backgroundColor }]}>
      <Image source={{ uri }} style={styles.thumbnail} contentFit="cover" />

      <View style={styles.meta}>
        <ThemedText type="small" numberOfLines={1} ellipsizeMode="middle">
          {fileName}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>

      <Pressable
        style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove photo ${fileName}`}
      >
        <ThemedText type="small" themeColor="textSecondary">
          ✕
        </ThemedText>
      </Pressable>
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
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  thumbnail: {
    width: 48,
    height: 48,
    borderRadius: Spacing.one,
  },
  meta: {
    flex: 1,
  },
  removeButton: {
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
