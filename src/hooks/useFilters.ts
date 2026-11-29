// useFilters – joins the filter state with the loaded features.

import { useMemo } from 'react';

import { useFilterContext } from '@/context/FilterContext';
import { Feature } from '@/db/types';
import { useFeatures } from '@/hooks/useFeatures';
import { applyFilters } from '@/services/filterService';
import { filterByPolygon, filterByRadius } from '@/services/geoService';

export function useFilters() {
  const filters = useFilterContext();
  const { features, loading, failed } = useFeatures();
  const { query, categoryId, geometryType, dateFrom, dateTo, radiusCenter, radiusMeters, polygon } =
    filters;

  // Attribute filters run before the spatial ones, which are the expensive
  // part: fewer features reach the per-vertex geometry tests.
  const filteredFeatures = useMemo<Feature[]>(() => {
    let result = applyFilters(features, { query, categoryId, geometryType, dateFrom, dateTo });

    if (radiusCenter !== null && radiusMeters !== null) {
      result = filterByRadius(result, radiusCenter, radiusMeters);
    }

    if (polygon !== null && polygon.length >= 3) {
      result = filterByPolygon(result, polygon);
    }

    return result;
  }, [
    features,
    query,
    categoryId,
    geometryType,
    dateFrom,
    dateTo,
    radiusCenter,
    radiusMeters,
    polygon,
  ]);

  return { ...filters, filteredFeatures, loading, failed };
}
