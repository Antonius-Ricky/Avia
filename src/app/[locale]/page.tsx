import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Icon, type IconName } from '@/components/icons';
import { StatusBadge } from '@/components/ui/status-badge';
import { BannerCarousel } from '@/components/banner-carousel';
import { facilities } from '@/lib/facilities';
import { resolveLocation } from '@/lib/location';
import { isOpen, listRequests, requestsForRequester } from '@/lib/requests';
import { getCurrentUser } from '@/lib/session';
import { activeNeeds, isProfileExpired, localisedTitle } from '@/lib/users';
import { zoneFullName } from '@/lib/zones';

/**
 * Home screen, following the approved preview: a blue hero carrying the
 * greeting and the detected location, then the two actions that matter
 * (Request help, SOS), then quick tiles, then an alert about any facility
 * that is out of service.
 */
const quickTiles: Array<{ href: string; key: string; icon: IconName }> = [
  { href: '/map', key: 'navigation', icon: 'map' },
  { href: '/facilities', key: 'facilities', icon: 'lift' },
  { href: '/report', key: 'report', icon: 'wrench' },
];

const moreFeatures: Array<{ href: string; key: string; icon: IconName }> = [
  { href: '/requests', key: 'requests', icon: 'list' },
  { href: '/profile', key: 'profile', icon: 'user' },
  { href: '/guard', key: 'guard', icon: 'bell' },
  { href: '/admin', key: 'admin', icon: 'grid' },
];

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('home');
  const tf = await getTranslations('features');
  const tLoc = await getTranslations('location');
  const tn = await getTranslations('needs');
  const tStatus = await getTranslations('requestStatuses');
  const tHelp = await getTranslations('help');

  const user = await getCurrentUser();
  const resolved = await resolveLocation();
  const slides = t.raw('slides') as Array<{ title: string; body: string }>;

  const myRequests = user ? await requestsForRequester(user.id) : await listRequests();
  const active = myRequests.find(isOpen) ?? null;
  const answersRequests = user?.role === 'guard' || user?.role === 'control_room';
  const waiting = answersRequests ? (await listRequests()).filter(isOpen).length : 0;
  const broken = facilities.filter((facility) => facility.status === 'outOfService');

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="theme-dark -mx-4 -mt-5 bg-gradient-to-br from-blue-700 to-blue-800 px-4 pb-5 pt-5 text-white lg:mx-0 lg:mt-0 lg:rounded-3xl lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-white/85">{t('greeting')}</p>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              {user ? user.name : t('guest')}
            </h1>
            {user && <p className="mt-0.5 text-sm text-white/85">{localisedTitle(user, locale)}</p>}
          </div>
          {user ? (
            <span
              aria-hidden="true"
              className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-base font-extrabold"
            >
              {user.initials}
            </span>
          ) : (
            <Link
              href="/login"
              className="target inline-flex items-center rounded-2xl bg-white px-4 text-sm font-bold text-blue-700"
            >
              {t('signInCta')}
            </Link>
          )}
        </div>

        {/* Detected location, the thing a guard needs most. */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-blue-700">
            <Icon name={resolved.source === 'wifi' ? 'wifi' : 'pin'} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {resolved.zone ? zoneFullName(resolved.zone, locale) : tLoc('unknown')}
            </p>
            <p className="truncate text-xs text-white/85">
              {resolved.zone
                ? `${tLoc('detected')}: ${tLoc(`source.${resolved.source}`)} - ${Math.round(resolved.confidence * 100)}%`
                : tLoc('unknownShort')}
            </p>
          </div>
          <Link
            href="/map"
            className="target ml-auto inline-flex shrink-0 items-center rounded-full bg-white px-3 text-xs font-bold text-blue-700"
          >
            {t('changeLocation')}
          </Link>
        </div>
      </section>

      {waiting > 0 && (
        <Link
          href="/guard"
          className="flex items-center gap-3 rounded-2xl bg-blue-900 p-4 font-bold text-white hover:bg-blue-950"
        >
          <Icon name="bell" className="size-6" />
          {t('incoming', { count: waiting })}
          <Icon name="chev" className="ml-auto size-4" />
        </Link>
      )}

      {/* The two primary actions. */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Link
          href="/help"
          className="flex flex-col items-center gap-1.5 rounded-3xl bg-blue-600 p-6 text-center text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700"
        >
          <span
            aria-hidden="true"
            className="mb-1 grid size-[72px] place-items-center rounded-full bg-white/20 ring-8 ring-white/10"
          >
            <Icon name="hand" className="size-10" />
          </span>
          <span className="text-xl font-extrabold sm:text-2xl">{t('requestHelp')}</span>
          <span className="text-sm text-white">{t('requestHelpHint')}</span>
        </Link>

        <Link
          href="/sos"
          className="flex items-center gap-3 rounded-3xl bg-danger p-5 text-lg font-extrabold text-white hover:bg-danger-700"
        >
          <Icon name="shield" className="size-7" />
          {t('sos')}
          <span className="ml-auto rounded-full bg-danger-700 px-2.5 py-1 text-xs font-bold">
            {t('sosHold')}
          </span>
        </Link>
      </div>

      {/* Sign reader. */}
      <Link
        href="/signs"
        className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 hover:bg-white"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-700 text-white">
          <Icon name="cam" className="size-6" />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-bold text-blue-950">{tf('signs.title')}</span>
          <span className="block text-sm text-muted">{tf('signs.body')}</span>
        </span>
      </Link>

      {/* Active request, if any. */}
      {active && (
        <Link
          href={`/requests/${active.id}`}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 hover:bg-white"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-blue-700">
            <Icon name="clock" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-blue-950">
              {tHelp(`types.${active.type}`)}
            </span>
            <span className="block font-mono text-xs text-muted">{active.id}</span>
          </span>
          <StatusBadge
            tone={active.status === 'sent' ? 'info' : 'progress'}
            label={tStatus(active.status)}
            className="ml-auto"
          />
        </Link>
      )}

      <BannerCarousel slides={slides} />

      {/* Quick access. */}
      <section aria-labelledby="quick-heading">
        <h2 id="quick-heading" className="text-base font-bold text-blue-950">
          {t('quickHeading')}
        </h2>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {quickTiles.map((tile) => (
            <li key={tile.key}>
              <Link
                href={tile.href}
                className="flex h-full flex-col items-center gap-1.5 rounded-2xl bg-blue-50 px-2 py-3 text-center text-xs font-bold leading-tight text-blue-800 hover:bg-blue-100"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-white text-blue-700">
                  <Icon name={tile.icon} />
                </span>
                {tf(`${tile.key}.title`)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Facility alert, fed by the same data as routing. */}
      {broken.length > 0 && (
        <div className="flex gap-3 rounded-2xl border border-[#FDE68A] bg-warning-50 p-3.5 text-sm text-[#92400E]">
          <Icon name="alert" className="mt-0.5 size-5" />
          <div>
            <p className="font-bold">
              {t('facilityAlert', {
                name: locale === 'en' ? broken[0].nameEn : broken[0].nameId,
              })}
            </p>
            <p>{t('facilityAlertBody')}</p>
            <Link href="/facilities" className="mt-1 inline-block font-bold underline">
              {t('facilityAlertLink')}
            </Link>
          </div>
        </div>
      )}

      {/* Profile summary. */}
      <section aria-labelledby="profile-heading" className="rounded-2xl border border-line bg-white p-4">
        <h2 id="profile-heading" className="text-base font-bold text-blue-950">
          {t('profileHeading')}
        </h2>
        {user ? (
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <span
              aria-hidden="true"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-blue-100 text-base font-extrabold text-blue-800"
            >
              {user.initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{user.name}</p>
              <p className="text-sm text-muted">{localisedTitle(user, locale)}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {activeNeeds(user).map((need) => (
                  <li key={need}>
                    <StatusBadge tone="info" label={tn(need)} />
                  </li>
                ))}
                {isProfileExpired(user) && (
                  <li>
                    <StatusBadge tone="warning" label={t('profileExpired')} />
                  </li>
                )}
              </ul>
            </div>
            <Link
              href="/profile"
              className="target inline-flex items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800"
            >
              {t('profileEdit')}
            </Link>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{t('notSignedIn')}</p>
            <Link
              href="/login"
              className="target inline-flex items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800"
            >
              {t('signInCta')}
            </Link>
          </div>
        )}
      </section>

      {/* Everything else, so no feature is more than one tap away. */}
      <section aria-labelledby="more-heading">
        <h2 id="more-heading" className="text-base font-bold text-blue-950">
          {t('moreHeading')}
        </h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {moreFeatures.map((feature) => (
            <li key={feature.key}>
              <Link
                href={feature.href}
                className="flex h-full items-start gap-3 rounded-2xl border border-line bg-white p-3.5 hover:bg-blue-50"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon name={feature.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-blue-950">
                    {tf(`${feature.key}.title`)}
                  </span>
                  <span className="block text-xs text-muted">{tf(`${feature.key}.body`)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
