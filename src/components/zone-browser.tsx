'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { FloorPlan } from './floor-plan';
import { Icon } from './icons';
import { RouteForm, RouteSteps, type RouteChoice } from './route-planner';
import { findRoute, type Point } from '@/lib/route';
import type { FacilityStatus } from '@/lib/facilities';
import { StatusBadge } from './ui/status-badge';
import type { Decor, Floor, LocationPoint, Zone, ZoneType } from '@/lib/zones';
import { cn } from '@/lib/cn';
import type { IconName } from './icons';

const typeIcon: Record<ZoneType, IconName> = {
  classroom: 'book',
  lab: 'grid',
  office: 'users',
  corridor: 'walk',
  lift_lobby: 'lift',
  stairs: 'stairs',
  toilet: 'wheel',
  parking: 'park',
  clinic: 'med',
  support: 'home',
  guard_post: 'shield',
  assembly_point: 'flame',
  outdoor: 'map',
};

const ZOOM_STEPS = [1, 1.5, 2, 3];

/** The part of the plan around a route, so it is readable on a phone. */
function cropTo(points: Point[]): string {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  let width = Math.max(Math.max(...xs) - Math.min(...xs) + 120, 420);
  const height = Math.min(Math.max(Math.max(...ys) - Math.min(...ys) + 120, width * 0.75), 700);
  width = Math.min(Math.max(width, height), 940);
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  const x = clamp((Math.min(...xs) + Math.max(...xs) - width) / 2, 940 - width);
  const y = clamp((Math.min(...ys) + Math.max(...ys) - height) / 2, 700 - height);
  return `${x} ${y} ${width} ${height}`;
}

/**
 * Route form and directions, floor tabs, the plan, a detail panel and a
 * searchable room list.
 * The list is a peer of the plan, not a fallback: picking a shape on a
 * diagram is hard with a screen reader or a tremor, so every room is also a
 * plain text button.
 */
export function ZoneBrowser({
  floors,
  zones,
  decor,
  points,
  apByZone,
  blockedIds,
  facilityStatus,
  facilityNames,
  detectedId,
  initialFrom,
  initialTo,
  aside,
}: {
  floors: Floor[];
  zones: Zone[];
  decor: Decor[];
  points: LocationPoint[];
  apByZone: Record<string, string>;
  blockedIds: string[];
  facilityStatus: Record<string, FacilityStatus>;
  facilityNames: Record<string, string>;
  detectedId: string | null;
  initialFrom: string | null;
  initialTo: string | null;
  aside?: React.ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations('map');
  const tz = useTranslations('zoneTypes');

  const tr = useTranslations('route');

  const known = (id: string | null) => (zones.some((zone) => zone.id === id) ? id! : '');
  const [choice, setChoice] = React.useState<RouteChoice>(() => ({
    from: known(initialFrom) || known(detectedId),
    to: known(initialTo),
    stepFree: true,
  }));
  // The route on screen; it changes only when asked for.
  const [asked, setAsked] = React.useState<RouteChoice | null>(() =>
    (initialFrom || initialTo) && choice.from && choice.to ? choice : null,
  );
  const [error, setError] = React.useState<string | null>(null);

  const floorOf = (id: string | undefined) => zones.find((zone) => zone.id === id)?.floor;
  const [floorId, setFloorId] = React.useState(
    () => floorOf(asked?.from) ?? floors[1]?.id ?? floors[0]?.id ?? '',
  );
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState('');
  const [zoom, setZoom] = React.useState<number | null>(null);
  const [wholePlan, setWholePlan] = React.useState(false);
  const [narrow, setNarrow] = React.useState(false);

  React.useEffect(() => setNarrow(window.matchMedia('(max-width: 639px)').matches), []);
  const mapRef = React.useRef<HTMLDivElement>(null);

  const route = React.useMemo(
    () => (asked ? findRoute(zones, asked.from, asked.to, { stepFree: asked.stepFree, status: facilityStatus }) : null),
    [zones, asked, facilityStatus],
  );

  function search(next: RouteChoice) {
    setChoice(next);
    if (!next.from) return setError(tr('needFrom'));
    if (!next.to) return setError(tr('needTo'));
    if (next.from === next.to) return setError(tr('samePlace'));
    setError(null);
    setAsked(next);
    setFloorId(floorOf(next.from)!);
    setSelectedId(null);
    setWholePlan(false);
    setZoom(null);
    // Keeps the route when the page is reloaded or shared.
    window.history.replaceState(null, '', `?from=${next.from}&to=${next.to}`);
    // Below the desktop layout the map is under the form, so bring it up.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => mapRef.current?.scrollIntoView({ block: 'start' }));
    }
  }

  function showFloor(id: string) {
    setFloorId(id);
    setSelectedId(null);
    setZoom(null);
  }

  const typeLabels = React.useMemo(() => {
    const types = [...new Set(zones.map((zone) => zone.type))];
    return Object.fromEntries(types.map((type) => [type, tz(type)])) as Record<ZoneType, string>;
  }, [zones, tz]);

  const floorName = (floor: Floor) => (locale === 'en' ? floor.nameEn : floor.nameId);
  const zoneName = (zone: Zone) => (locale === 'en' ? zone.nameEn : zone.nameId);
  const currentFloor = floors.find((floor) => floor.id === floorId) ?? floors[0];

  const floorZones = zones.filter((zone) => zone.floor === floorId);
  const needle = query.trim().toLowerCase();
  const listed = floorZones
    .filter((zone) => zone.variant !== 'area' || needle)
    .filter(
      (zone) =>
        !needle ||
        zone.code.toLowerCase().includes(needle) ||
        zoneName(zone).toLowerCase().includes(needle),
    )
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  const legs = route?.legs.filter((leg) => leg.floor === floorId) ?? [];
  const cropped = legs.length > 0 && !wholePlan;
  const scale = zoom ?? (cropped ? 1 : narrow ? 2 : 1);

  const markers = [
    { id: asked?.from, letter: 'A', color: '#15803D' },
    { id: asked?.to, letter: 'B', color: '#B91C1C' },
  ].flatMap((marker) => {
    const zone = floorZones.find((item) => item.id === marker.id);
    return zone && route
      ? [{ ...marker, at: [zone.x + zone.w / 2, zone.y + zone.h / 2] as Point }]
      : [];
  });

  const warnings: string[] = [];
  if (route && asked) {
    if (route.legs.length > 1) {
      for (const [id, status] of Object.entries(facilityStatus)) {
        if (id.startsWith('lift') && status === 'outOfService') {
          warnings.push(tr('warnLift', { name: facilityNames[id] }));
        }
      }
    }
    if (route.uses.includes('ramp')) warnings.push(tr('warnRamp'));
    if (route.degraded) warnings.push(tr('warnDegraded'));
    if (blockedIds.includes(asked.to)) warnings.push(tr('warnDestination'));
  }

  const selected = zones.find((zone) => zone.id === selectedId) ?? null;
  const selectedPoints = selected ? points.filter((point) => point.zoneId === selected.id) : [];

  return (
    <div className="space-y-4">
      {/* Phone: form, map, directions. Desktop: the map beside both. */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="lg:col-start-1 lg:row-start-1">
          <RouteForm
            floors={floors}
            zones={zones}
            choice={choice}
            detected={detectedId}
            error={error}
            onChange={(next) => {
              setChoice(next);
              setError(null);
            }}
            onSubmit={() => search(choice)}
          />
        </div>

        <div ref={mapRef} className="min-w-0 scroll-mt-20 space-y-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div role="group" aria-label={t('chooseFloor')} className="grid grid-cols-4 gap-1 rounded-xl bg-blue-50 p-1 sm:flex">
            {floors.map((floor) => (
              <button
                key={floor.id}
                type="button"
                aria-pressed={floor.id === floorId}
                onClick={() => showFloor(floor.id)}
                className={cn(
                  'target inline-flex items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-bold leading-tight sm:px-3',
                  floor.id === floorId ? 'bg-white text-blue-700 shadow-sm' : 'text-blue-800 hover:bg-white/60',
                )}
              >
                {floorName(floor)}
                {route?.legs.some((leg) => leg.floor === floor.id) && (
                  <span aria-hidden="true" className="size-2 rounded-full bg-blue-700" />
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label={tr('zoomOut')}
              disabled={scale <= ZOOM_STEPS[0]}
              onClick={() => setZoom(ZOOM_STEPS[Math.max(ZOOM_STEPS.indexOf(scale) - 1, 0)])}
              className="target inline-flex items-center justify-center rounded-xl border border-border bg-white px-3 text-sm font-bold hover:bg-blue-50 disabled:opacity-40 text-lg"
            >
              -
            </button>
            <button
              type="button"
              aria-label={tr('zoomIn')}
              disabled={scale >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
              onClick={() => setZoom(ZOOM_STEPS[Math.min(ZOOM_STEPS.indexOf(scale) + 1, ZOOM_STEPS.length - 1)])}
              className="target inline-flex items-center justify-center rounded-xl border border-border bg-white px-3 text-sm font-bold hover:bg-blue-50 disabled:opacity-40 text-lg"
            >
              +
            </button>
            {legs.length > 0 && (
              <button
                type="button"
                aria-pressed={wholePlan}
                onClick={() => {
                  setWholePlan(!wholePlan);
                  setZoom(null);
                }}
                className="target inline-flex items-center justify-center rounded-xl border border-border bg-white px-3 text-sm font-bold hover:bg-blue-50 disabled:opacity-40"
              >
                {tr('wholePlan')}
              </button>
            )}
          </div>

          <FloorPlan
            zones={floorZones}
            decor={decor.filter((item) => item.floor === floorId)}
            label={t('planLabel', { floor: floorName(currentFloor) })}
            scrollLabel={t('planScroll', { floor: floorName(currentFloor) })}
            typeLabels={typeLabels}
            selectedId={selectedId}
            onSelect={setSelectedId}
            blockedIds={blockedIds}
            routes={legs.map((leg) => leg.points)}
            markers={markers}
            viewBox={cropped ? cropTo(legs.flatMap((leg) => leg.points)) : undefined}
            zoom={scale}
          />

          <ul aria-label={t('legendTitle')} className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border-2 border-[#9CA3AF] bg-white" />
            {t('legendRoom')}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm bg-blue-950" />
            {t('legendLift')}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border-2 border-[#22D3EE] bg-[#ECFEFF]" />
            {t('legendParking')}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm bg-success" />
            {t('legendAssembly')}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm border-2 border-danger bg-danger-50" />
            {t('legendBlocked')}
          </li>
        </ul>

          <section aria-labelledby="zone-detail-heading" className="rounded-2xl border border-line bg-white p-4">
            <h2 id="zone-detail-heading" className="text-base font-bold text-blue-950">
              {t('detailHeading')}
            </h2>
            <div aria-live="polite" aria-atomic="true" className="mt-2">
              {selected ? (
                <div className="space-y-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-blue-950">{zoneName(selected)}</h3>
                    <p className="text-sm text-muted">
                      {floorName(floors.find((floor) => floor.id === selected.floor) ?? currentFloor)}
                    </p>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt className="font-semibold">{t('code')}</dt>
                    <dd>{selected.code}</dd>
                    <dt className="font-semibold">{t('type')}</dt>
                    <dd>{typeLabels[selected.type]}</dd>
                    <dt className="font-semibold">{t('apLabel')}</dt>
                    <dd className="font-mono text-xs">{apByZone[selected.id] ?? '-'}</dd>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => search({ ...choice, from: selected.id })}
                      className="target inline-flex items-center rounded-xl border-2 border-blue-700 px-4 text-sm font-bold text-blue-700 hover:bg-blue-50"
                    >
                      {tr('startHere')}
                    </button>
                    <button
                      type="button"
                      onClick={() => search({ ...choice, to: selected.id })}
                      className="target inline-flex items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800"
                    >
                      {tr('goHere')}
                    </button>
                  </div>
                  {blockedIds.includes(selected.id) && (
                    <StatusBadge tone="danger" label={t('legendBlocked')} />
                  )}

                  <div>
                    <h4 className="text-sm font-bold">{t('pointsHeading')}</h4>
                    {selectedPoints.length > 0 ? (
                      <ul className="mt-1.5 space-y-1.5">
                        {selectedPoints.map((point) => (
                          <li key={point.token} className="flex flex-wrap items-center gap-2 text-sm">
                            <StatusBadge tone="info" label={point.kind === 'both' ? t('qrAndNfc') : t('qrOnly')} />
                            <Link href={`/p/${point.token}`} className="font-mono text-xs font-semibold text-blue-700 underline">
                              {point.token}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-sm text-muted">{t('noPoints')}</p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted">{t('nothingSelected')}</p>
              )}
            </div>
          </section>
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <p role="status" className="sr-only">
            {route ? tr('found', { count: route.steps.length }) : ''}
          </p>
          {route ? (
            <RouteSteps
              route={route}
              floors={floors}
              zones={zones}
              warnings={warnings}
              onShowFloor={showFloor}
            />
          ) : (
            asked && (
              <div className="rounded-2xl border-2 border-warning bg-warning-50 p-4 text-sm font-semibold">
                <p>{tr(asked.stepFree ? 'noRouteStepFree' : 'noRoute')}</p>
                {asked.stepFree && (
                  <button
                    type="button"
                    onClick={() => search({ ...asked, stepFree: false })}
                    className="target mt-2 inline-flex items-center rounded-xl bg-blue-700 px-4 font-bold text-white"
                  >
                    {tr('allowStairs')}
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <section aria-labelledby="zone-list-heading" className="rounded-2xl border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="zone-list-heading" className="text-base font-bold text-blue-950">
              {t('zoneListHeading')} &middot; {floorName(currentFloor)}
            </h2>
            <label className="flex min-w-0 items-center gap-2 rounded-xl border border-border px-3">
              <Icon name="search" className="size-4 text-muted" />
              <span className="sr-only">{t('search')}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('searchPlaceholder')}
                className="target w-44 bg-transparent text-sm outline-none placeholder:text-muted"
              />
            </label>
          </div>

          {listed.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t('noResults')}</p>
          ) : (
            <ul className="mt-3 grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {listed.map((zone) => {
                const active = zone.id === selectedId;
                return (
                  <li key={zone.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedId(zone.id)}
                      className={cn(
                        'target flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left',
                        active ? 'border-blue-600 bg-blue-50' : 'border-line bg-white hover:bg-blue-50',
                      )}
                    >
                      {/* Short blueprint codes (L1C, M1B, GAL) are shown as a
                          chip; long names get a type icon instead of being
                          cut off mid-word. */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'grid h-8 min-w-12 place-items-center rounded-lg px-1.5 text-xs font-extrabold',
                          active ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-800',
                        )}
                      >
                        {zone.code.length <= 6 ? zone.code : <Icon name={typeIcon[zone.type]} className="size-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{zoneName(zone)}</span>
                        <span className="block text-xs text-muted">{typeLabels[zone.type]}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {aside}
      </div>
    </div>
  );
}
