import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useFeatureContext } from '@/context/FeatureContext';
import { Feature } from '@/db/types';
import { removeFeature } from '@/services/featureService';

interface UseFeaturesResult {
  features: Feature[];
  loading: boolean;
  failed: boolean;
  /** Manual reload from the database. */
  reload: () => Promise<void>;
  /** Deletes a feature from the database and the global state. */
  deleteFeature: (_id: number) => Promise<void>;
}

/**
 * Access to the collected features from the global state.
 *
 * Reloads whenever the screen gains focus, so returning from the attribute
 * editor immediately shows the newly saved feature.
 */
export function useFeatures(): UseFeaturesResult {
  const { features, loading, failed, loadFeatures, dispatch } = useFeatureContext();

  useFocusEffect(
    useCallback(() => {
      loadFeatures();
    }, [loadFeatures]),
  );

  const deleteFeature = useCallback(
    async (id: number) => {
      await removeFeature(id);
      dispatch({ type: 'DELETE_FEATURE', id });
    },
    [dispatch],
  );

  return { features, loading, failed, reload: loadFeatures, deleteFeature };
}
