import { createContext, useCallback, useContext, useMemo, useRef } from 'react';

import { Coordinate } from '@/services/geoService';

export interface LocationPickRequest {
  /** Where the map opens; null means the default view. */
  initial: Coordinate | null;
  /** Hands the picked point back to whoever opened the picker. */
  onPicked: (_coordinate: Coordinate) => void;
}

interface LocationPickContextValue {
  setRequest: (_request: LocationPickRequest | null) => void;
  getRequest: () => LocationPickRequest | null;
}

const LocationPickContext = createContext<LocationPickContextValue | null>(null);

/**
 * Passes the starting coordinate to the map point picker screen and routes the
 * chosen point back to the caller.
 *
 * Deliberately a ref rather than state: the request never appears in the UI,
 * so storing it must not trigger a re-render.
 */
export function LocationPickProvider({ children }: { children: React.ReactNode }) {
  const requestRef = useRef<LocationPickRequest | null>(null);

  const setRequest = useCallback((request: LocationPickRequest | null) => {
    requestRef.current = request;
  }, []);

  const getRequest = useCallback(() => requestRef.current, []);

  const value = useMemo(() => ({ setRequest, getRequest }), [setRequest, getRequest]);

  return <LocationPickContext.Provider value={value}>{children}</LocationPickContext.Provider>;
}

export function useLocationPick(): LocationPickContextValue {
  const ctx = useContext(LocationPickContext);
  if (!ctx) {
    throw new Error('useLocationPick must be used within a LocationPickProvider');
  }
  return ctx;
}
