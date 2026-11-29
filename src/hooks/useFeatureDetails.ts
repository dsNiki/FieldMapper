import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { Feature } from '@/db/types';
import { getFeatureDetails } from '@/services/featureService';

interface UseFeatureDetailsResult {
  feature: Feature | null;
  loading: boolean;
  /** True when loading failed or the feature does not exist. */
  failed: boolean;
}

/**
 * Loads one feature with its geometry, photos and attributes.
 * Reloads on focus, so the detail screen is current after an edit.
 */
export function useFeatureDetails(id: number | null): UseFeatureDetailsResult {
  const [feature, setFeature] = useState<Feature | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      (async () => {
        if (id === null) {
          if (!cancelled) {
            setFailed(true);
            setLoading(false);
          }
          return;
        }

        try {
          const row = await getFeatureDetails(id);
          if (!cancelled) {
            setFeature(row);
            setFailed(row === null);
          }
        } catch {
          if (!cancelled) setFailed(true);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  return { feature, loading, failed };
}
