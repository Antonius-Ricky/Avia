import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AutoRefresh } from '@/components/auto-refresh';
import { Link } from '@/i18n/routing';
import { Icon, type IconName } from '@/components/icons';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { advanceRequest } from '@/lib/request-actions';
import { isOpen, listRequests, type HelpRequest, type RequestStatus } from '@/lib/requests';
import { getCurrentUser } from '@/lib/session';
import { activeNeeds, findUser } from '@/lib/users';
import { findZone, zoneFullName } from '@/lib/zones';
import { cn } from '@/lib/cn';

const tone: Record<RequestStatus, StatusTone> = {
  sent: 'info',
  accepted: 'progress',
  on_the_way: 'progress',
  arrived: 'progress',
  completed: 'success',
  cancelled: 'warning',
};

const nextStep: Partial<Record<RequestStatus, RequestStatus>> = {
  sent: 'accepted',
  accepted: 'on_the_way',
  on_the_way: 'arrived',
  arrived: 'completed',
};

const typeIcon: Record<string, IconName> = {
  wheelchair: 'wheel',
  stairs: 'stairs',
  escort: 'walk',
  medical: 'med',
  other: 'dots',
  sos: 'shield',
};

/** Guard app: navy, high contrast, big accept button, as in the preview. */
export default async function GuardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('guard');
  const tStatus = await getTranslations('requestStatuses');
  const tHelp = await getTranslations('help');
  const tLoc = await getTranslations('location');
  const tn = await getTranslations('needs');

  const user = await getCurrentUser();
  const all = await listRequests();
  const open = all.filter(isOpen);
  const done = all.filter((request) => !isOpen(request)).slice(0, 6);
  // How long ago, so a new request stands out from one left over.
  const ago = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const age = (iso: string) => {
    const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000);
    if (minutes > -60) return ago.format(minutes, 'minute');
    if (minutes > -60 * 24) return ago.format(Math.round(minutes / 60), 'hour');
    return ago.format(Math.round(minutes / 60 / 24), 'day');
  };

  const actionLabel: Partial<Record<RequestStatus, string>> = {
    sent: t('accept'),
    accepted: t('onTheWay'),
    on_the_way: t('arrived'),
    arrived: t('complete'),
  };

  function card(request: HelpRequest, muted = false) {
    const zone = findZone(request.zoneId ?? undefined);
    const guard = findUser(request.assignedGuardId ?? undefined);
    const requester = findUser(request.requesterId ?? undefined);
    const to = nextStep[request.status];
    const sos = request.type === 'sos';
    // Only meaningful when a guard is signed in: an admin looking at the
    // queue does not need "assigned to another guard" on every card.
    const notMine =
      user?.role === 'guard' && !!request.assignedGuardId && request.assignedGuardId !== user.id;

    return (
      <li key={request.id}>
        <article
          className={cn(
            'theme-dark rounded-3xl p-4',
            muted
              ? 'bg-blue-950/5 text-ink'
              : sos
                ? 'bg-danger-700 text-white ring-4 ring-danger/30'
                : 'bg-blue-900 text-white ring-4 ring-blue-500/20',
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            {sos && !muted && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBBF24] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#451A03]">
                <Icon name="bell" className="size-3.5" />
                SOS
              </span>
            )}
            <StatusBadge tone={tone[request.status]} label={tStatus(request.status)} />
            <span className={cn('font-mono text-[11px]', muted ? 'text-muted' : 'text-blue-200')}>
              {request.id}
            </span>
            <span className={cn('ml-auto text-xs font-bold', muted ? 'text-muted' : 'text-white')}>
              {age(request.createdAt)}
            </span>
          </div>

          <h3 className="mt-2 flex items-center gap-2.5 text-xl font-extrabold">
            <Icon name={typeIcon[request.type] ?? 'hand'} className="size-6" />
            {tHelp(`types.${request.type}`)}
          </h3>

          <dl className="mt-3 space-y-2.5">
            <div className="flex gap-2.5">
              <dt className="sr-only">{t('requester')}</dt>
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-xl',
                  muted ? 'bg-blue-50 text-blue-700' : 'bg-white/10 text-blue-300',
                )}
              >
                <Icon name="user" />
              </span>
              <dd className="min-w-0">
                <span className={cn('block text-[11px]', muted ? 'text-muted' : 'text-blue-200')}>
                  {t('requester')}
                </span>
                <span className="block text-sm font-bold">{request.requesterName}</span>
                {requester && activeNeeds(requester).length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {activeNeeds(requester).map((need) => (
                      <span
                        key={need}
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-bold',
                          muted ? 'bg-blue-50 text-blue-800' : 'bg-blue-300/20 text-blue-200',
                        )}
                      >
                        {tn(need)}
                      </span>
                    ))}
                  </span>
                )}
              </dd>
            </div>

            <div className="flex gap-2.5">
              <dt className="sr-only">{tHelp('locationLabel')}</dt>
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-xl',
                  muted ? 'bg-blue-50 text-blue-700' : 'bg-white/10 text-blue-300',
                )}
              >
                <Icon name="pin" />
              </span>
              <dd className="min-w-0">
                <span className={cn('block text-[11px]', muted ? 'text-muted' : 'text-blue-200')}>
                  {tHelp('locationLabel')}
                </span>
                <span className="block text-sm font-bold">
                  {zone ? zoneFullName(zone, locale) : t('locationUnconfirmed')}
                </span>
                <span className={cn('block text-[11px]', muted ? 'text-muted' : 'text-blue-200')}>
                  {tLoc(`source.${request.locationSource}`)} -{' '}
                  {Math.round(request.locationConfidence * 100)}%
                </span>
              </dd>
            </div>

            {request.note && (
              <div className="flex gap-2.5">
                <dt className="sr-only">{tHelp('noteLabel')}</dt>
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-xl',
                    muted ? 'bg-blue-50 text-blue-700' : 'bg-white/10 text-blue-300',
                  )}
                >
                  <Icon name="chat" />
                </span>
                <dd className="min-w-0">
                  <span className={cn('block text-[11px]', muted ? 'text-muted' : 'text-blue-200')}>
                    {tHelp('noteLabel')}
                  </span>
                  <span className="block text-sm font-bold">&ldquo;{request.note}&rdquo;</span>
                </dd>
              </div>
            )}
          </dl>

          {/* Low confidence has to be impossible to miss: it is the difference
              between finding someone and searching a whole floor. */}
          {request.locationConfidence < 0.9 && (
            <p className="mt-3">
              <StatusBadge tone="warning" label={t('verifyLocation')} />
            </p>
          )}

          {guard && (
            <p className={cn('mt-3 text-xs', muted ? 'text-muted' : 'text-blue-200')}>
              {t('assignedTo')}: <span className="font-bold">{guard.name}</span>
              {notMine && <> &middot; {t('otherGuard')}</>}
            </p>
          )}

          {zone && !muted && (
            <Link
              href={`/map?to=${zone.id}`}
              className="target mt-3 flex items-center justify-center gap-2 rounded-2xl border border-white/40 px-4 text-sm font-bold text-white hover:bg-white/10"
            >
              <Icon name="walk" />
              {t('showRoute')}
            </Link>
          )}

          {to && (
            <form action={advanceRequest} className="mt-4">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="to" value={to} />
              <input type="hidden" name="back" value={`/${locale}/guard`} />
              <button
                type="submit"
                className="target-lg flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 text-base font-bold text-white hover:bg-blue-700"
              >
                <Icon name="check" />
                {actionLabel[request.status]}
              </button>
            </form>
          )}
        </article>
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <AutoRefresh seconds={5} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('appLabel')}</p>
          <h1 className="text-2xl font-extrabold text-blue-950">
            {user?.role === 'guard' ? user.name : t('title')}
          </h1>
        </div>
        {user?.role === 'guard' && (
          <span className="inline-flex items-center gap-2 rounded-full bg-success/10 px-3 py-1.5 text-xs font-bold text-success">
            <span aria-hidden="true" className="size-2 rounded-full bg-success" />
            {t('onShift')}
            {user.post ? ` - ${user.post}` : ''}
          </span>
        )}
      </div>

      <section aria-labelledby="open-heading">
        <h2 id="open-heading" className="text-base font-bold text-blue-950">
          {t('openHeading')} ({open.length})
        </h2>
        <div aria-live="polite" className="mt-2">
          {open.length > 0 ? (
            <ul className="grid gap-3 lg:grid-cols-2">{open.map((request) => card(request))}</ul>
          ) : (
            <p className="rounded-2xl border border-line bg-white p-5 text-center text-sm text-muted">
              {t('queueEmpty')}
            </p>
          )}
        </div>
      </section>

      {done.length > 0 && (
        <section aria-labelledby="done-heading">
          <h2 id="done-heading" className="text-base font-bold text-blue-950">
            {t('doneHeading')}
          </h2>
          <ul className="mt-2 grid gap-3 lg:grid-cols-2">
            {done.map((request) => card(request, true))}
          </ul>
        </section>
      )}
    </div>
  );
}
