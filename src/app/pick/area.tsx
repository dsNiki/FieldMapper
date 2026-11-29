import { router } from 'expo-router';

import { GeometryDrawer } from '@/components/GeometryDrawer';
import { DraftGeometry } from '@/context/DraftFeatureContext';
import { useAreaPick } from '@/context/AreaPickContext';

/**
 * Draws the area-of-interest polygon for the filter.
 *
 * Reuses the feature drawing surface with the type locked to polygon and the
 * GPS button hidden: this is a screen-space selection, not a field observation,
 * so it needs no position fix and must not be mistaken for one.
 */
export default function PickAreaScreen() {
  const { getRequest, setRequest } = useAreaPick();
  const request = getRequest();

  function handleConfirm(geometry: DraftGeometry) {
    request?.onPicked(
      geometry.vertices.map(vertex => ({
        latitude: vertex.latitude,
        longitude: vertex.longitude,
      })),
    );
    setRequest(null);
    router.back();
  }

  function handleCancel() {
    setRequest(null);
    router.back();
  }

  const initialVertices =
    request?.initial?.map(coordinate => ({ ...coordinate, altitude: null })) ?? null;

  return (
    <GeometryDrawer
      title="Select area"
      lockedType="polygon"
      initialVertices={initialVertices}
      confirmLabel="Use area"
      allowGps={false}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
    />
  );
}
