import { router, useLocalSearchParams } from 'expo-router';

import { GeometryDrawer } from '@/components/GeometryDrawer';
import { isGeometryType } from '@/constants/geometry';
import { DraftGeometry, useDraftFeature } from '@/context/DraftFeatureContext';

/**
 * Drawing step of the capture flow.
 *
 * Geometry first, attributes second: in the field the surveyor is standing at
 * the feature, so the geometry is what has to be captured while they are there.
 *
 * With an `id` param it re-draws the geometry of an existing feature; the
 * caller seeds the draft with the current vertices before navigating here.
 */
export default function DrawFeatureScreen() {
  const { draft, setDraft, clearDraft } = useDraftFeature();
  const { id, type } = useLocalSearchParams<{ id?: string; type?: string }>();

  const editing = typeof id === 'string' && /^\d+$/.test(id);

  function handleConfirm(geometry: DraftGeometry) {
    setDraft(geometry);

    router.push(
      editing
        ? { pathname: '/feature/attributes', params: { id } }
        : { pathname: '/feature/attributes' },
    );
  }

  function handleCancel() {
    clearDraft();

    if (router.canGoBack()) router.back();
    else router.replace('/map');
  }

  return (
    <GeometryDrawer
      title={editing ? 'Edit geometry' : 'New feature'}
      initialType={draft?.geometryType ?? (isGeometryType(type) ? type : 'point')}
      initialVertices={draft?.vertices ?? null}
      confirmLabel="Continue"
      onCancel={handleCancel}
      onConfirm={handleConfirm}
    />
  );
}
