import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { getConnection } from '@/db/database';
import { Category } from '@/db/types';

/** All feature classes, alphabetically. */
export async function getAllCategories(): Promise<Category[]> {
  const db = getConnection();
  return db.getAllAsync<Category>('SELECT * FROM categories ORDER BY name ASC');
}

export async function getCategoryByName(name: string): Promise<Category | null> {
  const db = getConnection();
  return db.getFirstAsync<Category>('SELECT * FROM categories WHERE name = ?', name);
}

/**
 * Loads the predefined feature classes.
 * INSERT OR IGNORE makes this safe to run on every app start.
 */
export async function seedCategories(): Promise<void> {
  const db = getConnection();

  for (const name of DEFAULT_CATEGORIES) {
    await db.runAsync('INSERT OR IGNORE INTO categories (name) VALUES (?)', name);
  }
}
