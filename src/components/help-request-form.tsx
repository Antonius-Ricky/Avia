'use client';

import * as React from 'react';
import { Icon, type IconName } from '@/components/icons';
import { StatusBadge } from '@/components/ui/status-badge';
import { cn } from '@/lib/cn';

/**
 * Help request form, styled as the preview's large option cards. Submits to a
 * server action which persists the request and assigns a guard. The
 * selected-type highlight is the only client state; the form is a plain POST
 * and works without JavaScript.
 */
const typeIcon: Record<string, IconName> = {
  wheelchair: 'wheel',
  stairs: 'stairs',
  escort: 'walk',
  medical: 'med',
  other: 'dots',
};

export interface HelpRequestFormProps {
  action: (formData: FormData) => void;
  locale: string;
  signedIn: boolean;
  zones: Array<{ id: string; label: string }>;
  defaultZoneId: string | null;
  resolved: {
    sourceLabel: string;
    confidence: number;
    simulated: boolean;
    detected: string | null;
  };
  labels: {
    chooseType: string;
    types: Record<string, string>;
    hints: Record<string, string>;
    noteLabel: string;
    notePlaceholder: string;
    nameLabel: string;
    namePlaceholder: string;
    locationLabel: string;
    submit: string;
    detectedLabel: string;
    unknownLocation: string;
    unknownHint: string;
    confidenceLabel: string;
    simulated: string;
    overrideHint: string;
  };
}

export function HelpRequestForm({
  action,
  locale,
  signedIn,
  zones,
  defaultZoneId,
  resolved,
  labels,
}: HelpRequestFormProps) {
  const typeKeys = Object.keys(labels.types);
  const [selected, setSelected] = React.useState<string>(typeKeys[0]);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="locale" value={locale} />

      <fieldset>
        <legend className="text-base font-bold text-blue-950">{labels.chooseType}</legend>

        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {typeKeys.map((key) => {
            const active = selected === key;
            return (
              <label
                key={key}
                className={cn(
                  'relative flex cursor-pointer flex-col items-start gap-1.5 rounded-2xl border-2 p-3.5',
                  active ? 'border-blue-600 bg-blue-50' : 'border-line bg-white hover:bg-blue-50',
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value={key}
                  checked={active}
                  onChange={() => setSelected(key)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-10 place-items-center rounded-xl',
                    active ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700',
                  )}
                >
                  <Icon name={typeIcon[key] ?? 'dots'} />
                </span>
                <span className="text-sm font-bold text-blue-950">{labels.types[key]}</span>
                <span className="text-xs text-muted">{labels.hints[key]}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-blue-600 text-white"
                  >
                    <Icon name="check" className="size-3" strokeWidth={3} />
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Location, with its confidence visible: the resolver can be wrong,
          and hiding that would send a guard to the wrong floor. */}
      <section aria-labelledby="loc-heading" className="rounded-2xl border border-line bg-white p-4">
        <h2 id="loc-heading" className="text-base font-bold text-blue-950">
          {labels.locationLabel}
        </h2>

        <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-blue-50 p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-blue-700">
            <Icon name="pin" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-blue-950">
              {resolved.detected ?? labels.unknownLocation}
            </p>
            <p className="text-xs text-muted">
              {resolved.detected
                ? `${labels.detectedLabel}: ${resolved.sourceLabel} - ${labels.confidenceLabel} ${Math.round(resolved.confidence * 100)}%`
                : labels.unknownHint}
            </p>
          </div>
          {resolved.simulated && <StatusBadge tone="warning" label={labels.simulated} className="ml-auto" />}
        </div>

        <div className="mt-3">
          <label htmlFor="zoneId" className="block text-sm font-semibold">
            {labels.overrideHint}
          </label>
          <select
            id="zoneId"
            name="zoneId"
            defaultValue={defaultZoneId ?? ''}
            className="target mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
          >
            {!defaultZoneId && <option value="">{labels.unknownLocation}</option>}
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {!signedIn && (
        <div>
          <label htmlFor="name" className="block text-sm font-semibold">
            {labels.nameLabel}
          </label>
          <input
            id="name"
            name="name"
            placeholder={labels.namePlaceholder}
            className="target mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm sm:max-w-sm"
          />
        </div>
      )}

      <div>
        <label htmlFor="note" className="block text-sm font-semibold">
          {labels.noteLabel}
        </label>
        <textarea
          id="note"
          name="note"
          placeholder={labels.notePlaceholder}
          rows={3}
          maxLength={500}
          className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm sm:max-w-lg"
        />
      </div>

      <button
        type="submit"
        className="target-lg flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 sm:w-auto"
      >
        {labels.submit}
        <Icon name="chev" />
      </button>
    </form>
  );
}
