// Data model – TypeScript representation of the SQLite tables.

import { GeometryType } from '@/constants/geometry';

/** A single geometry vertex. Altitude is only present when the GPS reported it. */
export interface Vertex {
  latitude: number;
  longitude: number;
  altitude: number | null;
}

/**
 * A photo attached to a feature.
 *
 * Only the bare file name is stored, never an absolute path: the documents
 * directory URI is not stable across reinstalls, so the full path is rebuilt
 * at read time from `Paths.document`. The file name is also what the field
 * surveyor sees as the photo attribute of the feature.
 */
export interface FeaturePhoto {
  id: number;
  feature_id: number;
  file_name: string;
  taken_at: string | null; // ISO 8601, from EXIF when available
  latitude: number | null; // EXIF GPS, independent of the feature geometry
  longitude: number | null;
  bearing: number | null;
  width: number | null;
  height: number | null;
}

/** A manually entered key/value attribute. Keys are unique per feature. */
export interface FeatureAttribute {
  id: number;
  feature_id: number;
  key: string;
  value: string | null;
}

/** The `features` table row, without its related records. */
export interface FeatureRow {
  id: number;
  geometry_type: GeometryType;
  name: string | null;
  description: string | null;
  category_id: number | null;
  /** When the observation was made in the field (ISO 8601, user editable). */
  recorded_at: string | null;
  /** Horizontal GPS accuracy in metres, when a vertex came from the device. */
  accuracy_m: number | null;
  created_at: string; // ISO 8601, filled in by the database
  updated_at: string | null;
}

/** A feature with everything that belongs to it. */
export interface Feature extends FeatureRow {
  vertices: Vertex[];
  photos: FeaturePhoto[];
  attributes: FeatureAttribute[];
}

export interface Category {
  id: number;
  name: string;
}

export type NewFeature = Omit<FeatureRow, 'id' | 'created_at' | 'updated_at'>;
export type NewFeaturePhoto = Omit<FeaturePhoto, 'id' | 'feature_id'>;
export type NewFeatureAttribute = Omit<FeatureAttribute, 'id' | 'feature_id'>;
