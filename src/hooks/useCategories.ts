import { useEffect, useState } from 'react';

import { getAllCategories } from '@/db/categoryRepository';
import { Category } from '@/db/types';

/**
 * The feature classes from the database.
 *
 * Read from the table rather than the seed constant so the picker and the
 * category lookup on save can never disagree about which classes exist.
 */
export function useCategories(): { categories: Category[]; loading: boolean } {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getAllCategories()
      .then(rows => {
        if (!cancelled) setCategories(rows);
      })
      .catch(() => {
        // An empty list still lets the surveyor save without a class.
        if (!cancelled) setCategories([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { categories, loading };
}
