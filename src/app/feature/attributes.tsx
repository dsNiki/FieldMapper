import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  ToastAndroid,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttributeEditor } from '@/components/AttributeEditor';
import { CategoryPicker } from '@/components/CategoryPicker';
import { EmptyState } from '@/components/EmptyState';
import { PhotoAttachmentList } from '@/components/PhotoAttachmentList';
import { PhotoPickerSheet } from '@/components/PhotoPickerSheet';
import { ThemedText } from '@/components/themed-text';
import { GEOMETRY_LABELS, GeometryType } from '@/constants/geometry';
import { Colors, Spacing } from '@/constants/theme';
import { useDraftFeature } from '@/context/DraftFeatureContext';
import { Feature, FeaturePhoto, Vertex } from '@/db/types';
import {
  AttributeInput,
  getFeatureDetails,
  saveFeature,
  updateFeature,
  ValidationError,
} from '@/services/featureService';
import { polygonArea, polygonPerimeter, polylineLength } from '@/services/geoService';
import { CapturedPhoto, pickFromCamera, pickFromGallery } from '@/services/photoCaptureService';
import { localTimestamp } from '@/utils/formatDate';
import {
  formatAccuracy,
  formatArea,
  formatCoordinate,
  formatLength,
  formatVertexCount,
} from '@/utils/formatGeometry';

/**
 * Attribute step of the capture flow.
 *
 * Collects everything that is not geometry: the name and class, the free-form
 * key/value attributes, and the photos whose file names become attributes of
 * the feature. Reached from the drawing screen for a new feature, or directly
 * from the detail screen with an `id` to edit an existing one.
 */
export default function FeatureAttributesScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme === 'unspecified' ? 'light' : colorScheme];
  const insets = useSafeAreaInsets();

  const { draft, clearDraft } = useDraftFeature();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const featureId = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null;
  const editing = featureId !== null;

  const [existing, setExisting] = useState<Feature | null>(null);
  const [loading, setLoading] = useState(editing);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [recordedAt, setRecordedAt] = useState(() => localTimestamp());
  const [attributes, setAttributes] = useState<AttributeInput[]>([]);

  const [storedPhotos, setStoredPhotos] = useState<FeaturePhoto[]>([]);
  const [pendingPhotos, setPendingPhotos] = useState<CapturedPhoto[]>([]);
  const [removedPhotoIds, setRemovedPhotoIds] = useState<number[]>([]);

  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Loaded once per id rather than on every focus: re-reading the database
  // after the camera returns would wipe what the surveyor has typed.
  useEffect(() => {
    if (featureId === null) return;

    let cancelled = false;

    getFeatureDetails(featureId)
      .then(feature => {
        if (cancelled || !feature) return;

        setExisting(feature);
        setName(feature.name ?? '');
        setCategoryId(feature.category_id);
        setDescription(feature.description ?? '');
        setRecordedAt(feature.recorded_at ?? '');
        setAttributes(
          feature.attributes.map(attribute => ({
            key: attribute.key,
            value: attribute.value ?? '',
          })),
        );
        setStoredPhotos(feature.photos);
      })
      .catch(() => {
        // Falls through to the "geometry missing" state below.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [featureId]);

  // A fresh draft wins over the stored geometry: it is the edit in progress.
  const geometryType: GeometryType | null = draft?.geometryType ?? existing?.geometry_type ?? null;
  const vertices: Vertex[] = draft?.vertices ?? existing?.vertices ?? [];
  const accuracyMeters = draft?.accuracyMeters ?? existing?.accuracy_m ?? null;

  function notifySaved(message: string) {
    if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT);
    else Alert.alert('Saved', message);
  }

  function leave() {
    clearDraft();

    // Pops the whole capture flow and lands back on whichever root screen the
    // surveyor started from, map or list.
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/map');
  }

  async function attachPhoto(pick: () => Promise<CapturedPhoto | null>) {
    const photo = await pick();
    if (!photo) return; // cancelled or permission denied

    setPendingPhotos(current => [...current, photo]);
  }

  function removeStoredPhoto(photoId: number) {
    setRemovedPhotoIds(current => [...current, photoId]);
    setStoredPhotos(current => current.filter(photo => photo.id !== photoId));
  }

  function removePendingPhoto(index: number) {
    setPendingPhotos(current => current.filter((_, position) => position !== index));
  }

  async function handleSave() {
    if (saving || geometryType === null) return;

    setSaving(true);
    try {
      const form = {
        name,
        description,
        categoryId,
        recordedAt,
        attributes,
      };

      if (featureId !== null) {
        await updateFeature(featureId, {
          ...form,
          geometryType,
          vertices,
          accuracyMeters,
          newPhotos: pendingPhotos,
          removedPhotoIds,
        });
        notifySaved('Feature updated');
      } else {
        await saveFeature({
          ...form,
          geometryType,
          vertices,
          accuracyMeters,
          photos: pendingPhotos,
        });
        notifySaved('Feature saved');
      }

      leave();
    } catch (err) {
      let message =
        err instanceof ValidationError
          ? err.message
          : 'Saving the feature failed. Please try again.';

      if (__DEV__ && !(err instanceof ValidationError)) {
        message += `\n\n[dev] ${err instanceof Error ? err.message : String(err)}`;
      }
      Alert.alert('Could not save', message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }

  if (geometryType === null || vertices.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="📍"
          title="No geometry to describe"
          description="Draw a point, line or polygon first, then add its attributes."
          actionLabel="Draw geometry"
          onAction={() => router.replace('/feature/draw')}
        />
      </View>
    );
  }

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.backgroundElement, color: colors.text },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable
          onPress={leave}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
        >
          <ThemedText type="default" style={styles.linkLabel}>
            Cancel
          </ThemedText>
        </Pressable>
        <ThemedText type="smallBold">{editing ? 'Edit attributes' : 'New feature'}</ThemedText>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Spacing.four }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Geometry summary – what was just drawn, with its measurements */}
        <View style={[styles.summary, { backgroundColor: colors.backgroundElement }]}>
          <ThemedText type="smallBold">{GEOMETRY_LABELS[geometryType]}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {geometrySummary(geometryType, vertices)}
          </ThemedText>
          {accuracyMeters !== null && (
            <ThemedText type="small" themeColor="textSecondary">
              GPS accuracy {formatAccuracy(accuracyMeters)}
            </ThemedText>
          )}
          {editing && (
            <Pressable
              onPress={() => router.push({ pathname: '/feature/draw', params: { id } })}
              accessibilityRole="button"
              accessibilityLabel="Redraw geometry"
            >
              <ThemedText type="small" style={styles.linkLabel}>
                Redraw geometry
              </ThemedText>
            </Pressable>
          )}
        </View>

        {/* Identification */}
        <ThemedText type="small" themeColor="textSecondary">
          Name
        </ThemedText>
        <TextInput
          style={inputStyle}
          placeholder="e.g. Outcrop 12 – sandstone"
          placeholderTextColor={colors.textSecondary}
          value={name}
          onChangeText={setName}
          accessibilityLabel="Feature name"
        />

        <ThemedText type="small" themeColor="textSecondary">
          Feature class
        </ThemedText>
        <CategoryPicker value={categoryId} onChange={setCategoryId} />

        <ThemedText type="small" themeColor="textSecondary">
          Recorded at
        </ThemedText>
        <TextInput
          style={inputStyle}
          placeholder="YYYY-MM-DDTHH:MM:SS"
          placeholderTextColor={colors.textSecondary}
          value={recordedAt}
          onChangeText={setRecordedAt}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Recorded at"
        />

        <ThemedText type="small" themeColor="textSecondary">
          Field notes
        </ThemedText>
        <TextInput
          style={[...inputStyle, styles.notesInput]}
          placeholder="Observations, context, anything worth writing down..."
          placeholderTextColor={colors.textSecondary}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          accessibilityLabel="Field notes"
        />

        {/* Photos – the file name is what gets stored as an attribute */}
        <View style={styles.sectionHeader}>
          <ThemedText type="small" themeColor="textSecondary">
            Photos
          </ThemedText>
          <Pressable
            onPress={() => setPhotoSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add photo"
          >
            <ThemedText type="small" style={styles.linkLabel}>
              + Add photo
            </ThemedText>
          </Pressable>
        </View>

        <PhotoAttachmentList
          stored={storedPhotos}
          pending={pendingPhotos}
          onRemoveStored={removeStoredPhoto}
          onRemovePending={removePendingPhoto}
        />

        {/* Manual attributes */}
        <ThemedText type="small" themeColor="textSecondary">
          Attributes
        </ThemedText>
        <AttributeEditor value={attributes} onChange={setAttributes} />
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.two }]}>
        <Pressable
          style={({ pressed }) => [styles.saveButton, (pressed || saving) && styles.pressed]}
          onPress={handleSave}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={editing ? 'Save changes' : 'Save feature'}
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          <ThemedText type="small" style={styles.saveLabel}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Save feature'}
          </ThemedText>
        </Pressable>
      </View>

      <PhotoPickerSheet
        visible={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        onCamera={() => attachPhoto(pickFromCamera)}
        onGallery={() => attachPhoto(pickFromGallery)}
      />
    </View>
  );
}

/** Measurements for the geometry about to be saved. */
function geometrySummary(type: GeometryType, vertices: Vertex[]): string {
  if (type === 'point') return formatCoordinate(vertices[0] ?? null);

  const count = formatVertexCount(vertices.length);

  if (type === 'line') return `${count} · ${formatLength(polylineLength(vertices))}`;

  return (
    `${count} · ${formatArea(polygonArea(vertices))} · ` +
    `${formatLength(polygonPerimeter(vertices))} perimeter`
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
  headerSpacer: {
    minWidth: 60,
  },
  linkLabel: {
    color: '#208AEF',
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  summary: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
    gap: Spacing.half,
    marginBottom: Spacing.two,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
  },
  notesInput: {
    minHeight: 96,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.two,
  },
  bottomBar: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  saveButton: {
    backgroundColor: '#208AEF',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
  },
  saveLabel: {
    color: '#ffffff',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
});
