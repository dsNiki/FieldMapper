// filterService unit tests – text, class, geometry type and date filtering

import {
  applyFilters,
  filterByCategory,
  filterByDateRange,
  filterByGeometryType,
  filterByText,
} from '@/services/filterService';

import {
  ids,
  makeAttribute,
  makeFeature,
  makePhoto,
  resetIds,
  vertex,
} from './support/featureFixtures';

beforeEach(resetIds);

describe('filterService', () => {
  describe('filterByText', () => {
    it('returns everything for an empty or whitespace query', () => {
      const features = [makeFeature({ name: 'Outcrop' })];

      expect(filterByText(features, '')).toEqual(features);
      expect(filterByText(features, '   ')).toEqual(features);
    });

    it('matches the name case-insensitively', () => {
      const match = makeFeature({ name: 'Sandstone outcrop' });
      const other = makeFeature({ name: 'Basalt dyke' });

      expect(ids(filterByText([match, other], 'SANDSTONE'))).toEqual([match.id]);
    });

    it('matches the description', () => {
      const match = makeFeature({ description: 'Strongly weathered surface' });
      const other = makeFeature({ description: 'Fresh rock face' });

      expect(ids(filterByText([match, other], 'weathered'))).toEqual([match.id]);
    });

    it('matches an attribute key', () => {
      const match = makeFeature({ attributes: [makeAttribute('Lithology', 'granite')] });
      const other = makeFeature({ attributes: [makeAttribute('Observer', 'DN')] });

      expect(ids(filterByText([match, other], 'lithology'))).toEqual([match.id]);
    });

    it('matches an attribute value', () => {
      const match = makeFeature({ attributes: [makeAttribute('Dip', '32')] });
      const other = makeFeature({ attributes: [makeAttribute('Dip', '78')] });

      expect(ids(filterByText([match, other], '32'))).toEqual([match.id]);
    });

    it('matches a photo file name', () => {
      const match = makeFeature({ photos: [makePhoto('1733820411930-a3f9c1.jpg')] });
      const other = makeFeature({ photos: [makePhoto('1733820999999-zzzzzz.jpg')] });

      expect(ids(filterByText([match, other], 'a3f9c1'))).toEqual([match.id]);
    });

    it('requires every word to match, each in any field', () => {
      const match = makeFeature({
        name: 'Fault',
        attributes: [makeAttribute('Dip', '32')],
      });
      const partial = makeFeature({ name: 'Fault', attributes: [makeAttribute('Dip', '78')] });

      expect(ids(filterByText([match, partial], 'fault 32'))).toEqual([match.id]);
    });

    it('drops features with nothing to match against', () => {
      expect(filterByText([makeFeature()], 'outcrop')).toEqual([]);
    });
  });

  describe('filterByCategory', () => {
    it('returns everything when no class is selected', () => {
      const features = [makeFeature({ category_id: 1 }), makeFeature({ category_id: null })];

      expect(filterByCategory(features, null)).toEqual(features);
    });

    it('keeps only the selected class', () => {
      const match = makeFeature({ category_id: 2 });
      const other = makeFeature({ category_id: 3 });
      const none = makeFeature({ category_id: null });

      expect(ids(filterByCategory([match, other, none], 2))).toEqual([match.id]);
    });
  });

  describe('filterByGeometryType', () => {
    it('returns everything when no type is selected', () => {
      const features = [makeFeature({ geometry_type: 'point' })];

      expect(filterByGeometryType(features, null)).toEqual(features);
    });

    it('keeps only the selected type', () => {
      const point = makeFeature({ geometry_type: 'point' });
      const line = makeFeature({ geometry_type: 'line' });
      const polygon = makeFeature({ geometry_type: 'polygon' });

      expect(ids(filterByGeometryType([point, line, polygon], 'line'))).toEqual([line.id]);
    });
  });

  describe('filterByDateRange', () => {
    const march = makeFeature({ recorded_at: '2024-03-15T10:00:00' });
    const june = makeFeature({ recorded_at: '2024-06-15T10:00:00' });

    it('returns everything when both bounds are null', () => {
      const features = [march, june];
      expect(filterByDateRange(features, null, null)).toEqual(features);
    });

    it('applies the lower bound', () => {
      expect(ids(filterByDateRange([march, june], '2024-05-01', null))).toEqual([june.id]);
    });

    it('applies the upper bound', () => {
      expect(ids(filterByDateRange([march, june], null, '2024-05-01'))).toEqual([march.id]);
    });

    it('treats a bare date as the whole local day', () => {
      const sameDay = makeFeature({ recorded_at: '2024-03-15T23:30:00' });

      expect(ids(filterByDateRange([sameDay], '2024-03-15', '2024-03-15'))).toEqual([sameDay.id]);
    });

    it('falls back to the creation time when nothing was recorded', () => {
      const noRecordedAt = makeFeature({
        recorded_at: null,
        created_at: '2024-06-20T08:00:00',
      });

      expect(ids(filterByDateRange([noRecordedAt], '2024-06-01', null))).toEqual([noRecordedAt.id]);
      expect(filterByDateRange([noRecordedAt], null, '2024-06-01')).toEqual([]);
    });

    it('drops features whose timestamps cannot be parsed', () => {
      const broken = makeFeature({ recorded_at: 'not a date', created_at: 'also not a date' });

      expect(filterByDateRange([broken], '2024-01-01', null)).toEqual([]);
    });
  });

  describe('applyFilters', () => {
    it('combines every criterion', () => {
      const match = makeFeature({
        geometry_type: 'polygon',
        name: 'Quarry floor',
        category_id: 2,
        recorded_at: '2024-06-15T10:00:00',
        vertices: [vertex(0, 0), vertex(0, 1), vertex(1, 1)],
      });
      const wrongType = makeFeature({
        geometry_type: 'point',
        name: 'Quarry floor',
        category_id: 2,
        recorded_at: '2024-06-15T10:00:00',
      });
      const wrongClass = makeFeature({
        geometry_type: 'polygon',
        name: 'Quarry floor',
        category_id: 9,
        recorded_at: '2024-06-15T10:00:00',
      });
      const wrongDate = makeFeature({
        geometry_type: 'polygon',
        name: 'Quarry floor',
        category_id: 2,
        recorded_at: '2023-06-15T10:00:00',
      });
      const wrongName = makeFeature({
        geometry_type: 'polygon',
        name: 'Spring',
        category_id: 2,
        recorded_at: '2024-06-15T10:00:00',
      });

      const result = applyFilters([match, wrongType, wrongClass, wrongDate, wrongName], {
        query: 'quarry',
        categoryId: 2,
        geometryType: 'polygon',
        dateFrom: '2024-01-01',
        dateTo: '2024-12-31',
      });

      expect(ids(result)).toEqual([match.id]);
    });

    it('does not mutate its input', () => {
      const features = [makeFeature({ name: 'Outcrop', category_id: 1 })];
      const snapshot = JSON.stringify(features);

      applyFilters(features, {
        query: 'outcrop',
        categoryId: 1,
        geometryType: null,
        dateFrom: null,
        dateTo: null,
      });

      expect(JSON.stringify(features)).toBe(snapshot);
    });
  });
});
