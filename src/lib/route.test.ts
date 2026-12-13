import { describe, expect, it } from 'vitest';
import { connectors, corridors, crosses, doorOf, findRoute, type Point } from './route';
import { facilities } from './facilities';
import { findZone, floors, listZones, zonesOnFloor } from './zones';

const zones = listZones();
const status = Object.fromEntries(facilities.map((facility) => [facility.id, facility.status]));
const solid = (floor: string) =>
  zonesOnFloor(floor).filter((zone) => zone.type !== 'parking' && zone.type !== 'outdoor');

describe('walkway data', () => {
  it('uses only straight corridor lines', () => {
    for (const [x1, y1, x2, y2] of Object.values(corridors).flat()) {
      expect(x1 === x2 || y1 === y2).toBe(true);
    }
  });

  it.each(floors.map((floor) => floor.id))('has no corridor through a room on %s', (floor) => {
    const hits = corridors[floor].flatMap(([x1, y1, x2, y2]) =>
      solid(floor)
        .filter((zone) => crosses([x1, y1], [x2, y2], zone))
        .map((zone) => `${x1},${y1}-${x2},${y2} crosses ${zone.id}`),
    );
    expect(hits).toEqual([]);
  });

  it.each(floors.map((floor) => floor.id))('gives every room on %s a clear door', (floor) => {
    const stuck = zonesOnFloor(floor)
      .filter((zone) => !doorOf(zone, zonesOnFloor(floor))?.clear)
      .map((zone) => zone.id);
    expect(stuck).toEqual([]);
  });

  it('names only zones that exist', () => {
    for (const id of connectors.flatMap((connector) => connector.zones)) {
      expect(findZone(id), id).not.toBeNull();
    }
  });
});

describe('findRoute', () => {
  const route = (from: string, to: string, stepFree = true) =>
    findRoute(zones, from, to, { stepFree, status });

  it('reaches every room from the west gate, without stairs', () => {
    const unreachable = zones
      .filter((zone) => zone.id !== 'ld-pos-barat' && !route('ld-pos-barat', zone.id))
      .map((zone) => zone.id);
    expect(unreachable).toEqual([]);
  });

  it('never walks through a room', () => {
    for (const from of ['ld-pos-barat', 'k1b', 'm2a', 'l3-hall']) {
      for (const to of zones.filter((zone) => zone.id !== from)) {
        for (const leg of route(from, to.id)!.legs) {
          // The first and last lines lead from the centre of a room to its door.
          const walked = leg.points.slice(1, -1);
          for (let i = 1; i < walked.length; i++) {
            const through = solid(leg.floor).filter((zone) =>
              crosses(walked[i - 1] as Point, walked[i] as Point, zone),
            );
            expect(through.map((zone) => zone.id), `${from} to ${to.id}`).toEqual([]);
          }
        }
      }
    }
  });

  it('stays on one floor for a neighbouring room', () => {
    const found = route('k1a', 'k1c')!;
    expect(found.legs.map((leg) => leg.floor)).toEqual(['l1']);
    expect(found.steps.map((step) => step.type)).toEqual(['leave', 'walk', 'reach']);
    expect(found.steps[1]).toMatchObject({ past: ['k1b'] });
  });

  it('turns the correct way out of a door', () => {
    // K1A opens north onto its corridor, so walking east to K1C is a right turn.
    expect(route('k1a', 'k1c')!.steps[1]).toMatchObject({ turn: 'right' });
    expect(route('k1c', 'k1a')!.steps[1]).toMatchObject({ turn: 'left' });
  });

  it('takes a working lift between floors and avoids the broken one', () => {
    const found = route('j1a', 'j3a')!;
    const change = found.steps.find((step) => step.type === 'change');
    expect(change).toMatchObject({ kind: 'lift', zoneId: 'l1-lift-barat', toFloor: 'l3', up: true });
  });

  it('uses stairs only when step-free is off', () => {
    expect(route('k1a', 'k2c')!.uses).not.toContain('stairs');
    expect(route('l1-tangga-barat', 'l2-tangga-barat', false)!.uses).toEqual(['stairs']);
  });

  it('goes up from the ground floor by the ramp when stairs are excluded', () => {
    expect(route('ld-poliklinik', 'l1c')!.uses).toEqual(['ramp']);
  });

  it('returns nothing for the same room or an unknown one', () => {
    expect(route('k1a', 'k1a')).toBeNull();
    expect(route('k1a', 'nowhere')).toBeNull();
  });
});
