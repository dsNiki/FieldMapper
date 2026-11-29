import { createContext, useCallback, useContext, useMemo, useReducer } from 'react';

import { Feature } from '@/db/types';
import { getFeatures } from '@/services/featureService';

export interface FeatureState {
  features: Feature[];
  /** True until the first load finishes. */
  loading: boolean;
  /** True when loading failed, for example on a database error. */
  failed: boolean;
}

export type FeatureAction =
  | { type: 'UPDATE_FEATURES'; features: Feature[] }
  | { type: 'DELETE_FEATURE'; id: number }
  | { type: 'LOAD_FAILED' };

const initialState: FeatureState = {
  features: [],
  loading: true,
  failed: false,
};

export function featureReducer(state: FeatureState, action: FeatureAction): FeatureState {
  switch (action.type) {
    case 'UPDATE_FEATURES':
      return { features: action.features, loading: false, failed: false };

    case 'DELETE_FEATURE':
      // Local state only; the caller performs the database delete.
      return { ...state, features: state.features.filter(feature => feature.id !== action.id) };

    case 'LOAD_FAILED':
      return { ...state, loading: false, failed: true };

    default:
      return state;
  }
}

interface FeatureContextValue extends FeatureState {
  dispatch: (_action: FeatureAction) => void;
  /** Reloads every feature from the database. */
  loadFeatures: () => Promise<void>;
}

const FeatureContext = createContext<FeatureContextValue | null>(null);

/**
 * Global state for the collected features.
 *
 * Global so the map, the list and the detail screen all read the same data and
 * a save or delete takes effect everywhere at once.
 */
export function FeatureProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(featureReducer, initialState);

  const loadFeatures = useCallback(async () => {
    try {
      const features = await getFeatures();
      dispatch({ type: 'UPDATE_FEATURES', features });
    } catch {
      dispatch({ type: 'LOAD_FAILED' });
    }
  }, []);

  const value = useMemo(
    () => ({ ...state, dispatch, loadFeatures }),
    [state, dispatch, loadFeatures],
  );

  return <FeatureContext.Provider value={value}>{children}</FeatureContext.Provider>;
}

export function useFeatureContext(): FeatureContextValue {
  const ctx = useContext(FeatureContext);
  if (!ctx) {
    throw new Error('useFeatureContext must be used within a FeatureProvider');
  }
  return ctx;
}
