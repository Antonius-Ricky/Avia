/**
 * Indoor route finding over the floor plans.
 *
 * Each floor has straight corridor lines. A room joins the nearest corridor by
 * a straight "door" line that crosses no other room, lifts, ramps and stairs
 * join floors, and Dijkstra picks the shortest way. The result is turned into
 * turn-by-turn steps.
 */
import routeData from '../../data/routes.json';
import type { FacilityStatus } from './facilities';
import type { Zone } from './zones';

export type Point = [number, number];
export type Turn = 'left' | 'right' | 'straight';
export type ConnectorKind = 'lift' | 'ramp' | 'stairs';

interface Connector {
  kind: ConnectorKind;
  facility?: string;
  zones: string[];
}

export type RouteStep =
  | { type: 'leave'; floor: string; zoneId: string }
  | { type: 'walk'; floor: string; turn: Turn; past: string[] }
  | { type: 'reach'; floor: string; zoneId: string; side: Turn }
  | { type: 'change'; floor: string; kind: ConnectorKind; zoneId: string; toFloor: string; up: boolean };

export interface Route {
  legs: Array<{ floor: string; points: Point[] }>;
  steps: RouteStep[];
  uses: ConnectorKind[];
  /** A ramp on the way is reported as degraded. */
  degraded: boolean;
}

export interface RouteOptions {
  stepFree: boolean;
  /** Current status by facility id; unlisted facilities are operational. */
  status?: Record<string, FacilityStatus>;
}

type Segment = [number, number, number, number];

export const corridors = routeData.corridors as unknown as Record<string, Segment[]>;
export const connectors = routeData.connectors as Connector[];

/** Zones a walker may cross: they are open ground, not rooms. */
const isOpenGround = (zone: Zone) => zone.type === 'parking' || zone.type === 'outdoor';

const centre = (zone: Zone): Point => [zone.x + zone.w / 2, zone.y + zone.h / 2];
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Whether an axis-aligned line passes through a rectangle's interior. */
export function crosses(a: Point, b: Point, zone: Zone, margin = 1): boolean {
  return (
    Math.min(a[0], b[0]) < zone.x + zone.w - margin &&
    Math.max(a[0], b[0]) > zone.x + margin &&
    Math.min(a[1], b[1]) < zone.y + zone.h - margin &&
    Math.max(a[1], b[1]) > zone.y + margin
  );
}

export interface Door {
  door: Point;
  /** Where the door line meets the corridor. */
  access: Point;
  /** False when no line free of other rooms exists. */
  clear: boolean;
}

/** The shortest straight line from one side of a room to a corridor. */
export function doorOf(zone: Zone, floorZones: Zone[]): Door | null {
  const blockers = floorZones.filter((other) => other.id !== zone.id && !isOpenGround(other));
  let best: (Door & { cost: number }) | null = null;

  for (const [x1, y1, x2, y2] of corridors[zone.floor] ?? []) {
    const horizontal = y1 === y2;
    const [low, high] = horizontal ? [Math.min(x1, x2), Math.max(x1, x2)] : [Math.min(y1, y2), Math.max(y1, y2)];
    const [start, size] = horizontal ? [zone.x, zone.w] : [zone.y, zone.h];

    // The middle of a side first, then off-centre where something is in the way.
    for (const fraction of [0.5, 0.25, 0.75, 0.1, 0.9]) {
      const along = start + size * fraction;
      if (along < low || along > high) continue;

      let door: Point;
      let access: Point;
      if (horizontal) {
        const edge = y1 < zone.y ? zone.y : y1 > zone.y + zone.h ? zone.y + zone.h : y1;
        door = [along, edge];
        access = [along, y1];
      } else {
        const edge = x1 < zone.x ? zone.x : x1 > zone.x + zone.w ? zone.x + zone.w : x1;
        door = [edge, along];
        access = [x1, along];
      }

      const clear = !blockers.some((other) => crosses(door, access, other));
      const cost = distance(door, access) + Math.abs(fraction - 0.5) * 10 + (clear ? 0 : 10_000);
      if (!best || cost < best.cost) best = { door, access, clear, cost };
    }
  }

  return best && { door: best.door, access: best.access, clear: best.clear };
}

interface Node {
  floor: string;
  at: Point;
  edges: Array<{ to: string; cost: number; change?: { kind: ConnectorKind; degraded: boolean } }>;
}

const key = (floor: string, [x, y]: Point) => `${floor}:${x.toFixed(1)},${y.toFixed(1)}`;

function buildGraph(zones: Zone[], options: RouteOptions) {
  const nodes = new Map<string, Node>();
  const doors = new Map<string, Door>();

  const node = (id: string, floor: string, at: Point) => {
    if (!nodes.has(id)) nodes.set(id, { floor, at, edges: [] });
    return id;
  };
  const link = (a: string, b: string, cost: number, change?: Node['edges'][number]['change']) => {
    nodes.get(a)!.edges.push({ to: b, cost, change });
    nodes.get(b)!.edges.push({ to: a, cost, change });
  };

  for (const [floor, segments] of Object.entries(corridors)) {
    const floorZones = zones.filter((zone) => zone.floor === floor);
    const stops: Point[][] = segments.map(([x1, y1, x2, y2]) => [
      [x1, y1],
      [x2, y2],
    ]);

    // Where corridors cross.
    segments.forEach(([ax1, ay1, ax2, ay2], i) => {
      segments.forEach(([bx1, by1, , by2], j) => {
        if (ay1 !== ay2 || by1 === by2) return; // i horizontal, j vertical
        if (bx1 < Math.min(ax1, ax2) || bx1 > Math.max(ax1, ax2)) return;
        if (ay1 < Math.min(by1, by2) || ay1 > Math.max(by1, by2)) return;
        stops[i].push([bx1, ay1]);
        stops[j].push([bx1, ay1]);
      });
    });

    // Where rooms join them.
    for (const zone of floorZones) {
      const door = doorOf(zone, floorZones);
      if (!door) continue;
      doors.set(zone.id, door);
      segments.forEach(([x1, y1, x2, y2], i) => {
        const [x, y] = door.access;
        const on =
          y1 === y2
            ? y === y1 && x >= Math.min(x1, x2) && x <= Math.max(x1, x2)
            : x === x1 && y >= Math.min(y1, y2) && y <= Math.max(y1, y2);
        if (on) stops[i].push(door.access);
      });
    }

    stops.forEach((points, i) => {
      const horizontal = segments[i][1] === segments[i][3];
      points.sort((a, b) => (horizontal ? a[0] - b[0] : a[1] - b[1]));
      const ids = points.map((point) => node(key(floor, point), floor, point));
      for (let k = 1; k < ids.length; k++) {
        if (ids[k] !== ids[k - 1]) link(ids[k - 1], ids[k], distance(points[k - 1], points[k]));
      }
    });

    for (const [zoneId, door] of doors) {
      const zone = floorZones.find((item) => item.id === zoneId);
      if (!zone) continue;
      node(zoneId, floor, centre(zone));
      link(zoneId, key(floor, door.access), distance(centre(zone), door.door) + distance(door.door, door.access));
    }
  }

  for (const connector of connectors) {
    const status = (connector.facility && options.status?.[connector.facility]) || 'operational';
    if (status === 'outOfService') continue;
    if (options.stepFree && connector.kind === 'stairs') continue;
    const degraded = status === 'degraded';
    // In plan units, comparable with walking: a lift is a wait, stairs and
    // ramps are effort on every floor.
    const perFloor = { lift: 30, stairs: 90, ramp: 260 }[connector.kind] + (degraded ? 500 : 0);
    const boarding = connector.kind === 'lift' ? 120 : 0;

    const stops = connector.zones.filter((id) => nodes.has(id));
    for (let i = 0; i < stops.length; i++) {
      // A lift runs straight to any floor; stairs and ramps pass each one.
      const reach = connector.kind === 'lift' ? stops.length : i + 2;
      for (let j = i + 1; j < Math.min(reach, stops.length); j++) {
        link(stops[i], stops[j], boarding + perFloor * (j - i), { kind: connector.kind, degraded });
      }
    }
  }

  return { nodes, doors };
}

function shortestPath(nodes: Map<string, Node>, from: string, to: string): string[] | null {
  const cost = new Map([[from, 0]]);
  const previous = new Map<string, string>();
  const open = new Set([from]);

  while (open.size) {
    let current = '';
    for (const id of open) if (!current || cost.get(id)! < cost.get(current)!) current = id;
    if (current === to) {
      const path = [to];
      while (previous.has(path[0])) path.unshift(previous.get(path[0])!);
      return path;
    }
    open.delete(current);

    for (const edge of nodes.get(current)!.edges) {
      const next = cost.get(current)! + edge.cost;
      if (next < (cost.get(edge.to) ?? Infinity)) {
        cost.set(edge.to, next);
        previous.set(edge.to, current);
        open.add(edge.to);
      }
    }
  }
  return null;
}

/** Screen coordinates, y downwards: a positive cross product is a right turn. */
function turnBetween(a: Point, b: Point): Turn {
  const cross = a[0] * b[1] - a[1] * b[0];
  if (Math.abs(cross) < 1e-6) return 'straight';
  return cross > 0 ? 'right' : 'left';
}

const heading = (a: Point, b: Point): Point => {
  const length = distance(a, b) || 1;
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};

/** Drops repeated points and those in the middle of a straight run. */
function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const point of points) {
    if (out.length && distance(out[out.length - 1], point) < 0.5) continue;
    if (out.length > 1) {
      const a = heading(out[out.length - 2], out[out.length - 1]);
      const b = heading(out[out.length - 1], point);
      if (distance(a, b) < 0.01) out.pop();
    }
    out.push(point);
  }
  return out;
}

const landmarkTypes = new Set(['classroom', 'lab', 'office', 'clinic', 'toilet', 'guard_post', 'support']);

/** Rooms walked past on a stretch of corridor, in order. */
function passing(a: Point, b: Point, zones: Zone[], skip: Set<string>): string[] {
  const horizontal = Math.abs(b[1] - a[1]) < 0.5;
  const [i, j] = horizontal ? [0, 1] : [1, 0];
  return zones
    .filter((zone) => {
      if (!landmarkTypes.has(zone.type) || skip.has(zone.id)) return false;
      const along = centre(zone)[i];
      if (along <= Math.min(a[i], b[i]) || along >= Math.max(a[i], b[i])) return false;
      const near = horizontal ? [zone.y, zone.y + zone.h] : [zone.x, zone.x + zone.w];
      return Math.min(Math.abs(near[0] - a[j]), Math.abs(near[1] - a[j])) <= 40;
    })
    .sort((p, q) => Math.abs(centre(p)[i] - a[i]) - Math.abs(centre(q)[i] - a[i]))
    .slice(0, 3)
    .map((zone) => zone.id);
}

export function findRoute(
  zones: Zone[],
  fromId: string,
  toId: string,
  options: RouteOptions,
): Route | null {
  const byId = new Map(zones.map((zone) => [zone.id, zone]));
  const from = byId.get(fromId);
  const to = byId.get(toId);
  if (!from || !to || from.id === to.id) return null;

  const { nodes, doors } = buildGraph(zones, options);
  if (!nodes.has(from.id) || !nodes.has(to.id)) return null;
  const path = shortestPath(nodes, from.id, to.id);
  if (!path) return null;

  // Cut the path wherever it changes floor.
  const changes: Array<{ fromZone: string; toZone: string; kind: ConnectorKind; degraded: boolean }> = [];
  const legIds: string[][] = [[path[0]]];
  for (let k = 1; k < path.length; k++) {
    const edge = nodes.get(path[k - 1])!.edges.find((item) => item.to === path[k] && item.change);
    if (edge) {
      changes.push({ fromZone: path[k - 1], toZone: path[k], ...edge.change! });
      legIds.push([path[k]]);
    } else {
      legIds[legIds.length - 1].push(path[k]);
    }
  }

  const route: Route = { legs: [], steps: [], uses: [], degraded: false };
  const ends = new Set([from.id, to.id]);

  legIds.forEach((ids, index) => {
    const floor = nodes.get(ids[0])!.floor;
    const startZone = byId.get(ids[0])!;
    const endZone = byId.get(ids[ids.length - 1])!;
    const startDoor = doors.get(startZone.id)!;
    const endDoor = doors.get(endZone.id)!;

    const walk = simplify([
      startDoor.door,
      ...ids.slice(1, -1).map((id) => nodes.get(id)!.at),
      endDoor.door,
    ]);
    route.legs.push({ floor, points: simplify([centre(startZone), ...walk, centre(endZone)]) });

    // Stepping off one connector straight into the next needs no walking.
    if (startZone.id !== endZone.id) {
      if (index === 0) route.steps.push({ type: 'leave', floor, zoneId: startZone.id });
      // walk[0..1] leaves the door and walk[n-1..n] enters the next one.
      for (let k = 2; k < walk.length - 1; k++) {
        route.steps.push({
          type: 'walk',
          floor,
          turn: turnBetween(heading(walk[k - 2], walk[k - 1]), heading(walk[k - 1], walk[k])),
          past: passing(walk[k - 1], walk[k], zones.filter((zone) => zone.floor === floor), ends),
        });
      }
      const n = walk.length - 1;
      route.steps.push({
        type: 'reach',
        floor,
        zoneId: endZone.id,
        side: n > 1 ? turnBetween(heading(walk[n - 2], walk[n - 1]), heading(walk[n - 1], walk[n])) : 'straight',
      });
    }

    const change = changes[index];
    if (change) {
      const toFloor = nodes.get(change.toZone)!.floor;
      const order = Object.keys(corridors);
      route.steps.push({
        type: 'change',
        floor,
        kind: change.kind,
        zoneId: change.fromZone,
        toFloor,
        up: order.indexOf(toFloor) > order.indexOf(floor),
      });
      if (!route.uses.includes(change.kind)) route.uses.push(change.kind);
      route.degraded ||= change.degraded;
    }
  });

  return route;
}
