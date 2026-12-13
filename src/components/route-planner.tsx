'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Icon } from './icons';
import { StatusBadge } from './ui/status-badge';
import type { Route, RouteStep } from '@/lib/route';
import { pickVoice, speechLang } from '@/lib/speech';
import type { Floor, Zone } from '@/lib/zones';
import { cn } from '@/lib/cn';

export interface RouteChoice {
  from: string;
  to: string;
  stepFree: boolean;
}

const selectClass =
  'target-lg mt-1 w-full rounded-xl border border-border bg-white px-3 text-base font-semibold';

/** "From" and "to", with the rooms grouped by floor. */
export function RouteForm({
  floors,
  zones,
  choice,
  detected,
  error,
  onChange,
  onSubmit,
}: {
  floors: Floor[];
  zones: Zone[];
  choice: RouteChoice;
  /** The zone the location resolver placed the person in, if any. */
  detected: string | null;
  error: string | null;
  onChange: (next: RouteChoice) => void;
  onSubmit: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations('route');
  const name = (zone: Zone) => (locale === 'en' ? zone.nameEn : zone.nameId);

  const options = floors.map((floor) => (
    <optgroup key={floor.id} label={locale === 'en' ? floor.nameEn : floor.nameId}>
      {zones
        .filter((zone) => zone.floor === floor.id)
        .sort((a, b) => name(a).localeCompare(name(b), undefined, { numeric: true }))
        .map((zone) => (
          <option key={zone.id} value={zone.id}>
            {name(zone)}
          </option>
        ))}
    </optgroup>
  ));

  return (
    <form
      aria-labelledby="route-form-heading"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="rounded-2xl border border-line bg-white p-4"
    >
      <h2 id="route-form-heading" className="text-base font-bold text-blue-950">
        {t('formHeading')}
      </h2>

      <div className="mt-3">
        <label htmlFor="route-from" className="text-sm font-semibold">
          {t('from')}
        </label>
        <select
          id="route-from"
          value={choice.from}
          onChange={(event) => onChange({ ...choice, from: event.target.value })}
          className={selectClass}
        >
          <option value="">{t('fromPlaceholder')}</option>
          {options}
        </select>
        {detected && choice.from === detected && (
          <p className="mt-1 text-xs font-semibold text-success">{t('detected')}</p>
        )}
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={() => onChange({ ...choice, from: choice.to, to: choice.from })}
          className="target inline-flex items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
        >
          <Icon name="repeat" className="size-4" />
          {t('swap')}
        </button>
      </div>

      <div>
        <label htmlFor="route-to" className="text-sm font-semibold">
          {t('to')}
        </label>
        <select
          id="route-to"
          value={choice.to}
          onChange={(event) => onChange({ ...choice, to: event.target.value })}
          className={selectClass}
        >
          <option value="">{t('toPlaceholder')}</option>
          {options}
        </select>
      </div>

      <label className="target mt-3 flex items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          checked={choice.stepFree}
          onChange={(event) => onChange({ ...choice, stepFree: event.target.checked })}
          className="size-5"
        />
        {t('stepFree')}
      </label>

      {error && (
        <p role="alert" className="mt-2 rounded-xl border-2 border-warning bg-warning-50 p-3 text-sm font-semibold">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="target-lg mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800"
      >
        <Icon name="walk" />
        {t('find')}
      </button>
    </form>
  );
}

/** The route as numbered sentences, one group per floor. */
export function RouteSteps({
  route,
  floors,
  zones,
  warnings,
  onShowFloor,
}: {
  route: Route;
  floors: Floor[];
  zones: Zone[];
  warnings: string[];
  onShowFloor: (floorId: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations('route');

  const zoneById = new Map(zones.map((zone) => [zone.id, zone]));
  const name = (id: string) => {
    const zone = zoneById.get(id)!;
    return locale === 'en' ? zone.nameEn : zone.nameId;
  };
  const floorName = (id: string) => {
    const floor = floors.find((item) => item.id === id)!;
    return locale === 'en' ? floor.nameEn : floor.nameId;
  };

  function sentence(step: RouteStep): string {
    switch (step.type) {
      case 'leave':
        return t('step.leave', { name: name(step.zoneId) });
      case 'walk': {
        const walk = t(`step.${step.turn}`);
        if (step.past.length === 0) return `${walk}.`;
        const rooms = step.past.map((id) => zoneById.get(id)!.code).join(', ');
        return `${walk}, ${t('step.past', { rooms })}.`;
      }
      case 'reach':
        return t(`reach.${step.side}`, { name: name(step.zoneId) });
      case 'change':
        return t(`change.${step.kind}${step.up ? 'Up' : 'Down'}`, { floor: floorName(step.toFloor) });
    }
  }

  // A new heading each time the floor changes.
  const groups: Array<{ floor: string; start: number; steps: RouteStep[] }> = [];
  route.steps.forEach((step, index) => {
    const last = groups[groups.length - 1];
    if (last?.floor === step.floor) last.steps.push(step);
    else groups.push({ floor: step.floor, start: index + 1, steps: [step] });
  });

  function readAloud() {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const voices = synth.getVoices();
    const voice = pickVoice(voices, locale);
    if (voices.length > 0 && !voice) return;
    const utterance = new SpeechSynthesisUtterance([...warnings, ...route.steps.map(sentence)].join(' '));
    utterance.lang = speechLang(locale);
    if (voice) utterance.voice = voice;
    synth.cancel();
    synth.speak(utterance);
  }

  React.useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => window.speechSynthesis?.cancel();
  }, []);

  return (
    <section aria-labelledby="route-steps-heading" className="rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="route-steps-heading" className="text-base font-bold text-blue-950">
          {t('stepsHeading')}
        </h2>
        <button
          type="button"
          onClick={readAloud}
          className="target inline-flex items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-blue-50"
        >
          <Icon name="vol" className="size-4" />
          {t('readAloud')}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <StatusBadge
          tone={route.uses.includes('stairs') ? 'warning' : 'success'}
          label={t(route.uses.includes('stairs') ? 'hasStairs' : 'noStairs')}
        />
        <StatusBadge tone="info" label={t('stepCount', { count: route.steps.length })} />
      </div>

      {warnings.length > 0 && (
        <ul className="mt-3 space-y-1.5 rounded-xl border-2 border-warning bg-warning-50 p-3 text-sm font-semibold">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {groups.map((group) => (
        <div key={group.start} className="mt-4">
          <button
            type="button"
            onClick={() => onShowFloor(group.floor)}
            className="target flex w-full items-center justify-between gap-2 rounded-xl bg-blue-50 px-3 text-sm font-bold text-blue-900 hover:bg-blue-100"
          >
            {floorName(group.floor)}
            <span className="text-xs font-semibold">{t('showOnMap')}</span>
          </button>
          <ol start={group.start} className="mt-2 space-y-2.5">
            {group.steps.map((step, index) => (
              <li key={index} className="flex gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white',
                    step.type === 'change' ? 'bg-blue-950' : 'bg-blue-700',
                  )}
                >
                  {group.start + index}
                </span>
                <span className="font-medium">{sentence(step)}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}

      <p className="mt-4 text-xs text-muted">{t('estimate')}</p>
    </section>
  );
}
