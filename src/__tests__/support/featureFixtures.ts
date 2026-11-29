// Shared fixtures for the feature-based test suites.

import { GeometryType } from '@/constants/geometry';
import { Feature, FeatureAttribute, FeaturePhoto, Vertex } from '@/db/types';

let nextId = 1;

export function resetIds(): void {
  nextId = 1;
}

export function vertex(
  latitude: number,
  longitude: number,
  altitude: number | null = null,
): Vertex {
  return { latitude, longitude, altitude };
}

export function makeFeature(overrides: Partial<Feature> = {}): Feature {
  const id = overrides.id ?? nextId++;

  return {
    id,
    geometry_type: 'point' as GeometryType,
    name: null,
    description: null,
    category_id: null,
    recorded_at: null,
    accuracy_m: null,
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: null,
    vertices: [],
    photos: [],
    attributes: [],
    ...overrides,
  };
}

export function makeAttribute(key: string, value: string | null, featureId = 1): FeatureAttribute {
  return { id: nextId++, feature_id: featureId, key, value };
}

export function makePhoto(fileName: string, featureId = 1): FeaturePhoto {
  return {
    id: nextId++,
    feature_id: featureId,
    file_name: fileName,
    taken_at: null,
    latitude: null,
    longitude: null,
    bearing: null,
    width: null,
    height: null,
  };
}

export const ids = (features: Feature[]) => features.map(feature => feature.id);
