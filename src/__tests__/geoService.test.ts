// geoService unit tests – distances, geodesic measurements and spatial filters

import {
  boundsOf,
  centroid,
  Coordinate,
  featureArea,
  featureLength,
  filterByPolygon,
  filterByRadius,
  haversineDistance,
  isPointInPolygon,
  polygonArea,
  polygonPerimeter,
  polylineLength,
  representativePoint,
} from '@/services/geoService';

import { ids, makeFeature, resetIds, vertex } from './support/featureFixtures';

const BUDAPEST: Coordinate = { latitude: 47.4979, longitude: 19.0402 };
const VIENNA: Coordinate = { latitude: 48.2082, longitude: 16.3738 };

/** One degree of latitude in metres on the sphere used by geoService. */
const DEGREE_M = (6371000 * Math.PI) / 180;

// Square: lat 0..2, lon 0..2
const SQUARE: Coordinate[] = [
  { latitude: 0, longitude: 0 },
  { latitude: 0, longitude: 2 },
  { latitude: 2, longitude: 2 },
  { latitude: 2, longitude: 0 },
];

// Concave L shape; the notch is the lat 1..3 / lon 1..3 quadrant
const L_SHAPE: Coordinate[] = [
  { latitude: 0, longitude: 0 },
  { latitude: 0, longitude: 3 },
  { latitude: 1, longitude: 3 },
  { latitude: 1, longitude: 1 },
  { latitude: 3, longitude: 1 },
  { latitude: 3, longitude: 0 },
];

beforeEach(resetIds);

describe('geoService', () => {
  describe('haversineDistance', () => {
    it('is zero between identical points', () => {
      expect(
        haversineDistance(
          BUDAPEST.latitude,
          BUDAPEST.longitude,
          BUDAPEST.latitude,
          BUDAPEST.longitude,
        ),
      ).toBeCloseTo(0, 6);
    });

    it('matches the known Budapest–Vienna distance within 1%', () => {
      const expected = 214000;
      const actual = haversineDistance(
        BUDAPEST.latitude,
        BUDAPEST.longitude,
        VIENNA.latitude,
        VIENNA.longitude,
      );
      expect(Math.abs(actual - expected)).toBeLessThanOrEqual(expected * 0.01);
    });

    it('is symmetric', () => {
      const ab = haversineDistance(
        BUDAPEST.latitude,
        BUDAPEST.longitude,
        VIENNA.latitude,
        VIENNA.longitude,
      );
      const ba = haversineDistance(
        VIENNA.latitude,
        VIENNA.longitude,
        BUDAPEST.latitude,
        BUDAPEST.longitude,
      );
      expect(ab).toBeCloseTo(ba, 6);
    });

    it('handles negative coordinates', () => {
      // Rio de Janeiro – Buenos Aires, about 1968 km
      const actual = haversineDistance(-22.9068, -43.1729, -34.6037, -58.3816);
      expect(actual).toBeGreaterThan(1900000);
      expect(actual).toBeLessThan(2050000);
    });
  });

  describe('polylineLength', () => {
    it('is zero for fewer than two vertices', () => {
      expect(polylineLength([])).toBe(0);
      expect(polylineLength([BUDAPEST])).toBe(0);
    });

    it('measures a single segment along a meridian', () => {
      const length = polylineLength([
        { latitude: 0, longitude: 0 },
        { latitude: 0.01, longitude: 0 },
      ]);
      expect(length).toBeCloseTo(DEGREE_M * 0.01, 3);
    });

    it('sums consecutive segments', () => {
      const vertices: Coordinate[] = [
        { latitude: 0, longitude: 0 },
        { latitude: 0.01, longitude: 0 },
        { latitude: 0.02, longitude: 0 },
      ];
      expect(polylineLength(vertices)).toBeCloseTo(DEGREE_M * 0.02, 3);
    });
  });

  describe('polygonPerimeter', () => {
    it('adds the closing segment that polylineLength omits', () => {
      const triangle: Coordinate[] = [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 0.01 },
        { latitude: 0.01, longitude: 0 },
      ];

      expect(polygonPerimeter(triangle)).toBeGreaterThan(polylineLength(triangle));
    });
  });

  describe('polygonArea', () => {
    it('is zero for fewer than three vertices', () => {
      expect(polygonArea([])).toBe(0);
      expect(polygonArea([SQUARE[0], SQUARE[1]])).toBe(0);
    });

    it('measures a small square at the equator within 1%', () => {
      const side = 0.01;
      const square: Coordinate[] = [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: side },
        { latitude: side, longitude: side },
        { latitude: side, longitude: 0 },
      ];

      const expected = (DEGREE_M * side) ** 2;
      expect(Math.abs(polygonArea(square) - expected)).toBeLessThanOrEqual(expected * 0.01);
    });

    it('does not depend on winding order', () => {
      expect(polygonArea(SQUARE)).toBeCloseTo(polygonArea([...SQUARE].reverse()), 6);
    });

    it('shrinks with latitude for the same degree span', () => {
      const box = (latitude: number): Coordinate[] => [
        { latitude, longitude: 0 },
        { latitude, longitude: 0.1 },
        { latitude: latitude + 0.1, longitude: 0.1 },
        { latitude: latitude + 0.1, longitude: 0 },
      ];

      expect(polygonArea(box(60))).toBeLessThan(polygonArea(box(0)));
    });
  });

  describe('centroid', () => {
    it('is null for an empty geometry', () => {
      expect(centroid([])).toBeNull();
    });

    it('averages the vertices', () => {
      expect(centroid(SQUARE)).toEqual({ latitude: 1, longitude: 1 });
    });
  });

  describe('boundsOf', () => {
    it('is null for an empty geometry', () => {
      expect(boundsOf([])).toBeNull();
    });

    it('spans every vertex', () => {
      expect(boundsOf(L_SHAPE)).toEqual({
        minLatitude: 0,
        maxLatitude: 3,
        minLongitude: 0,
        maxLongitude: 3,
      });
    });
  });

  describe('representativePoint', () => {
    it('is the vertex itself for a point feature', () => {
      const feature = makeFeature({ geometry_type: 'point', vertices: [vertex(47.5, 19.05)] });
      expect(representativePoint(feature)).toEqual({ latitude: 47.5, longitude: 19.05 });
    });

    it('is the centroid for a polygon feature', () => {
      const feature = makeFeature({
        geometry_type: 'polygon',
        vertices: SQUARE.map(point => vertex(point.latitude, point.longitude)),
      });
      expect(representativePoint(feature)).toEqual({ latitude: 1, longitude: 1 });
    });

    it('is null when the geometry has no vertices', () => {
      expect(representativePoint(makeFeature())).toBeNull();
    });
  });

  describe('featureLength and featureArea', () => {
    it('report zero for a point', () => {
      const point = makeFeature({ geometry_type: 'point', vertices: [vertex(0, 0)] });
      expect(featureLength(point)).toBe(0);
      expect(featureArea(point)).toBe(0);
    });

    it('report length but no area for a line', () => {
      const line = makeFeature({
        geometry_type: 'line',
        vertices: [vertex(0, 0), vertex(0.01, 0)],
      });
      expect(featureLength(line)).toBeCloseTo(DEGREE_M * 0.01, 3);
      expect(featureArea(line)).toBe(0);
    });

    it('report perimeter and area for a polygon', () => {
      const polygon = makeFeature({
        geometry_type: 'polygon',
        vertices: SQUARE.map(point => vertex(point.latitude, point.longitude)),
      });
      expect(featureLength(polygon)).toBeCloseTo(polygonPerimeter(SQUARE), 6);
      expect(featureArea(polygon)).toBeCloseTo(polygonArea(SQUARE), 6);
    });
  });

  describe('isPointInPolygon', () => {
    it('accepts a point inside the square', () => {
      expect(isPointInPolygon({ latitude: 1, longitude: 1 }, SQUARE)).toBe(true);
    });

    it('rejects a point outside the square', () => {
      expect(isPointInPolygon({ latitude: 5, longitude: 5 }, SQUARE)).toBe(false);
    });

    it('rejects everything for fewer than three vertices', () => {
      expect(isPointInPolygon({ latitude: 1, longitude: 1 }, [])).toBe(false);
      expect(isPointInPolygon({ latitude: 1, longitude: 1 }, [{ latitude: 0, longitude: 0 }])).toBe(
        false,
      );
      expect(
        isPointInPolygon({ latitude: 1, longitude: 1 }, [
          { latitude: 0, longitude: 0 },
          { latitude: 2, longitude: 2 },
        ]),
      ).toBe(false);
    });

    it('counts a point on a vertex as inside', () => {
      expect(isPointInPolygon({ latitude: 0, longitude: 0 }, SQUARE)).toBe(true);
      expect(isPointInPolygon({ latitude: 2, longitude: 2 }, SQUARE)).toBe(true);
    });

    it('counts a point on an edge as inside', () => {
      expect(isPointInPolygon({ latitude: 0, longitude: 1 }, SQUARE)).toBe(true);
      expect(isPointInPolygon({ latitude: 1, longitude: 2 }, SQUARE)).toBe(true);
    });

    it('respects a concave notch', () => {
      expect(isPointInPolygon({ latitude: 2, longitude: 2 }, L_SHAPE)).toBe(false);
      expect(isPointInPolygon({ latitude: 2.5, longitude: 0.5 }, L_SHAPE)).toBe(true);
      expect(isPointInPolygon({ latitude: 0.5, longitude: 2.5 }, L_SHAPE)).toBe(true);
    });
  });

  describe('filterByRadius', () => {
    it('keeps the feature inside the circle and drops the one outside', () => {
      const inside = makeFeature({ vertices: [vertex(47.498, 19.041)] });
      const outside = makeFeature({ vertices: [vertex(VIENNA.latitude, VIENNA.longitude)] });

      expect(ids(filterByRadius([inside, outside], BUDAPEST, 1000))).toEqual([inside.id]);
    });

    it('keeps a feature exactly on the boundary', () => {
      const feature = makeFeature({ vertices: [vertex(47.5079, 19.0402)] });
      const exactRadius = haversineDistance(
        BUDAPEST.latitude,
        BUDAPEST.longitude,
        47.5079,
        19.0402,
      );

      expect(ids(filterByRadius([feature], BUDAPEST, exactRadius))).toEqual([feature.id]);
    });

    it('keeps a line that only reaches into the circle with one vertex', () => {
      const line = makeFeature({
        geometry_type: 'line',
        // Starts far away, ends next to the centre
        vertices: [vertex(VIENNA.latitude, VIENNA.longitude), vertex(47.498, 19.041)],
      });

      expect(ids(filterByRadius([line], BUDAPEST, 1000))).toEqual([line.id]);
    });

    it('drops features without geometry', () => {
      expect(filterByRadius([makeFeature()], BUDAPEST, 100000)).toEqual([]);
    });

    it('does not mutate its input', () => {
      const features = [
        makeFeature({ vertices: [vertex(47.498, 19.041)] }),
        makeFeature({ vertices: [vertex(VIENNA.latitude, VIENNA.longitude)] }),
      ];
      const snapshot = JSON.stringify(features);

      filterByRadius(features, BUDAPEST, 1000);

      expect(JSON.stringify(features)).toBe(snapshot);
    });
  });

  describe('filterByPolygon', () => {
    it('keeps features with a vertex inside the ring', () => {
      const inside = makeFeature({ vertices: [vertex(1, 1)] });
      const outside = makeFeature({ vertices: [vertex(5, 5)] });

      expect(ids(filterByPolygon([inside, outside], SQUARE))).toEqual([inside.id]);
    });

    it('keeps a polygon that only overlaps with one vertex', () => {
      const overlapping = makeFeature({
        geometry_type: 'polygon',
        vertices: [vertex(1.5, 1.5), vertex(5, 5), vertex(5, 1.5)],
      });

      expect(ids(filterByPolygon([overlapping], SQUARE))).toEqual([overlapping.id]);
    });

    it('drops features without geometry', () => {
      expect(filterByPolygon([makeFeature()], SQUARE)).toEqual([]);
    });

    it('returns nothing for a ring with fewer than three vertices', () => {
      const feature = makeFeature({ vertices: [vertex(1, 1)] });

      expect(filterByPolygon([feature], [])).toEqual([]);
      expect(
        filterByPolygon(
          [feature],
          [
            { latitude: 0, longitude: 0 },
            { latitude: 2, longitude: 2 },
          ],
        ),
      ).toEqual([]);
    });

    it('does not mutate its input', () => {
      const features = [
        makeFeature({ vertices: [vertex(1, 1)] }),
        makeFeature({ vertices: [vertex(5, 5)] }),
      ];
      const snapshot = JSON.stringify(features);

      filterByPolygon(features, SQUARE);

      expect(JSON.stringify(features)).toBe(snapshot);
    });
  });
});
