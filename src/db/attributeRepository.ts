import { getConnection } from '@/db/database';
import { FeatureAttribute } from '@/db/types';

/**
 * Inserts or overwrites one manually entered attribute.
 *
 * The key is user supplied, so it travels as a bound parameter – it is never
 * interpolated into the statement. `UNIQUE (feature_id, key)` makes the
 * upsert well defined.
 */
export async function upsertAttribute(
  featureId: number,
  key: string,
  value: string | null,
): Promise<void> {
  const db = getConnection();

  await db.runAsync(
    `INSERT INTO feature_attributes (feature_id, key, value)
     VALUES (?, ?, ?)
     ON CONFLICT (feature_id, key) DO UPDATE SET value = excluded.value`,
    featureId,
    key,
    value,
  );
}

/** Every attribute of every feature, grouped by feature and ordered by key. */
export async function getAllAttributes(): Promise<FeatureAttribute[]> {
  const db = getConnection();
  return db.getAllAsync<FeatureAttribute>(
    'SELECT * FROM feature_attributes ORDER BY feature_id ASC, key ASC',
  );
}

export async function getAttributesForFeature(featureId: number): Promise<FeatureAttribute[]> {
  const db = getConnection();
  return db.getAllAsync<FeatureAttribute>(
    'SELECT * FROM feature_attributes WHERE feature_id = ? ORDER BY key ASC',
    featureId,
  );
}

export async function deleteAttributesForFeature(featureId: number): Promise<void> {
  const db = getConnection();
  await db.runAsync('DELETE FROM feature_attributes WHERE feature_id = ?', featureId);
}

export async function deleteAttribute(id: number): Promise<void> {
  const db = getConnection();
  await db.runAsync('DELETE FROM feature_attributes WHERE id = ?', id);
}
