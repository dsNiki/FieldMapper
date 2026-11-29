import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { GeometryType } from '@/constants/geometry';
import { Vertex } from '@/db/types';

/** A geometry that has been drawn but not yet saved. */
export interface DraftGeometry {
  geometryType: GeometryType;
  vertices: Vertex[];
  /**
   * Accuracy of the GPS fix behind the vertices, in metres; null when every
   * vertex was placed by tapping the map.
   */
  accuracyMeters: number | null;
}

interface DraftFeatureContextValue {
  draft: DraftGeometry | null;
  setDraft: (_draft: DraftGeometry | null) => void;
  clearDraft: () => void;
}

const DraftFeatureContext = createContext<DraftFeatureContextValue | null>(null);

/**
 * Carries the geometry from the drawing screen to the attribute editor.
 *
 * State rather than a ref, because the attribute editor renders a summary of
 * the geometry and has to re-render when it changes. A draft only lives until
 * the feature is saved or the editor is dismissed.
 */
export function DraftFeatureProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraftState] = useState<DraftGeometry | null>(null);

  const setDraft = useCallback((next: DraftGeometry | null) => {
    setDraftState(next);
  }, []);

  const clearDraft = useCallback(() => {
    setDraftState(null);
  }, []);

  const value = useMemo(() => ({ draft, setDraft, clearDraft }), [draft, setDraft, clearDraft]);

  return <DraftFeatureContext.Provider value={value}>{children}</DraftFeatureContext.Provider>;
}

export function useDraftFeature(): DraftFeatureContextValue {
  const ctx = useContext(DraftFeatureContext);
  if (!ctx) {
    throw new Error('useDraftFeature must be used within a DraftFeatureProvider');
  }
  return ctx;
}
