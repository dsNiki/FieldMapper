import { getConnection } from '@/db/database';
import { FeaturePhoto, NewFeaturePhoto } from '@/db/types';

/**
 * Attaches a photo to a feature.
 * Only the bare file name is stored – see FeaturePhoto for why.
 * @returns The generated id.
 */
export async function insertFeaturePhoto(
  featureId: number,
  photo: NewFeaturePhoto,
): Promise<number> {
  const db = getConnection();

  const result = await db.runAsync(
    `INSERT INTO feature_photos
       (feature_id, file_name, taken_at, latitude, longitude, bearing, width, height)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    featureId,
    photo.file_name,
    photo.taken_at ?? null,
    photo.latitude ?? null,
    photo.longitude ?? null,
    photo.bearing ?? null,
    photo.width ?? null,
    photo.height ?? null,
  );

  return result.lastInsertRowId;
}

/** Every photo of every feature, oldest first within a feature. */
export async function getAllFeaturePhotos(): Promise<FeaturePhoto[]> {
  const db = getConnection();
  return db.getAllAsync<FeaturePhoto>(
    'SELECT * FROM feature_photos ORDER BY feature_id ASC, id ASC',
  );
}

export async function getPhotosForFeature(featureId: number): Promise<FeaturePhoto[]> {
  const db = getConnection();
  return db.getAllAsync<FeaturePhoto>(
    'SELECT * FROM feature_photos WHERE feature_id = ? ORDER BY id ASC',
    featureId,
  );
}

export async function getFeaturePhoto(id: number): Promise<FeaturePhoto | null> {
  const db = getConnection();
  return db.getFirstAsync<FeaturePhoto>('SELECT * FROM feature_photos WHERE id = ?', id);
}

export async function deleteFeaturePhoto(id: number): Promise<void> {
  const db = getConnection();
  await db.runAsync('DELETE FROM feature_photos WHERE id = ?', id);
}
