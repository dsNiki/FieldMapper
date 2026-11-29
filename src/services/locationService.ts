import * as Location from 'expo-location';

import { Coordinate } from '@/services/geoService';

/** A GPS fix: position plus the quality information a surveyor needs. */
export interface FieldPosition extends Coordinate {
  /** Metres above the WGS84 ellipsoid, when the device reports it. */
  altitude: number | null;
  /** Radius of 68% confidence in metres, when the device reports it. */
  accuracy: number | null;
}

const LAST_KNOWN_MAX_AGE_MS = 60_000;

/**
 * Current device position, or null when permission is denied, location
 * services are off, or the fix fails.
 *
 * A recent cached fix is preferred so that tapping "Add GPS point" responds
 * immediately; only when there is none does it wait for a fresh fix.
 */
export async function getCurrentPosition(): Promise<FieldPosition | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) return null;

    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: LAST_KNOWN_MAX_AGE_MS,
    });

    const position =
      lastKnown ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      altitude: position.coords.altitude ?? null,
      accuracy: position.coords.accuracy ?? null,
    };
  } catch {
    return null;
  }
}

/** Position without the quality fields, for callers that only need coordinates. */
export async function getCurrentCoordinates(): Promise<Coordinate | null> {
  const position = await getCurrentPosition();
  return position ? { latitude: position.latitude, longitude: position.longitude } : null;
}
