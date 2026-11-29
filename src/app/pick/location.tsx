import { router } from 'expo-router';

import { LocationPicker } from '@/components/LocationPicker';
import { useLocationPick } from '@/context/LocationPickContext';
import { Coordinate } from '@/services/geoService';

/**
 * Map point picker for the distance filter.
 *
 * A normal (non-modal) Stack screen, because on Android a Google Map inside a
 * native modal container renders nothing.
 */
export default function PickLocationScreen() {
  const { getRequest, setRequest } = useLocationPick();
  const request = getRequest();

  function handleConfirm(coordinate: Coordinate) {
    request?.onPicked(coordinate);
    setRequest(null);
    router.back();
  }

  function handleCancel() {
    // Cancel: the caller gets nothing and keeps its previous value.
    setRequest(null);
    router.back();
  }

  return (
    <LocationPicker
      title="Pick filter centre"
      initialCoordinate={request?.initial ?? null}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
    />
  );
}
