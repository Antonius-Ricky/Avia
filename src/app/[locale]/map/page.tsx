import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ZoneBrowser } from '@/components/zone-browser';
import { SimulatedWifi } from '@/components/simulated-wifi';
import { blockedZoneIds, facilities } from '@/lib/facilities';
import { resolveLocation } from '@/lib/location';
import {
  findApEntry,
  floorName,
  floors,
  listApEntries,
  listDecor,
  listPoints,
  listZones,
  findZone,
  zoneFullName,
} from '@/lib/zones';

export default async function MapPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { locale } = await params;
  const { from, to } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('map');

  const zones = listZones();
  const apEntries = listApEntries();
  const resolved = await resolveLocation();

  const apByZone = Object.fromEntries(apEntries.map((entry) => [entry.zoneId, entry.identifier]));

  const groups = floors.map((floor) => ({
    floorLabel: floorName(floor, locale),
    entries: apEntries
      .map((entry) => ({ entry, zone: findZone(entry.zoneId) }))
      .filter(({ zone }) => zone?.floor === floor.id)
      .sort((a, b) => a.zone!.code.localeCompare(b.zone!.code, undefined, { numeric: true }))
      .map(({ entry, zone }) => ({ identifier: entry.identifier, code: zone!.code })),
  }));

  let current: { identifier: string; zoneLabel: string } | null = null;
  if (resolved.source === 'wifi' && resolved.zone) {
    const entry = apEntries.find((item) => item.zoneId === resolved.zone!.id);
    if (entry && findApEntry(entry.identifier)) {
      current = { identifier: entry.identifier, zoneLabel: zoneFullName(resolved.zone, locale) };
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-blue-950 sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-prose text-sm text-muted sm:text-base">{t('intro')}</p>
      </div>

      <ZoneBrowser
        floors={floors}
        zones={zones}
        decor={listDecor()}
        points={listPoints()}
        apByZone={apByZone}
        blockedIds={blockedZoneIds()}
        facilityStatus={Object.fromEntries(facilities.map((item) => [item.id, item.status]))}
        facilityNames={Object.fromEntries(
          facilities.map((item) => [item.id, locale === 'en' ? item.nameEn : item.nameId]),
        )}
        detectedId={resolved.zone?.id ?? null}
        initialFrom={from ?? null}
        initialTo={to ?? null}
        aside={<SimulatedWifi groups={groups} current={current} locale={locale} />}
      />
    </div>
  );
}
