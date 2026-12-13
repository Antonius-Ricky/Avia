'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from './icons';
import { LiveRegion, useAnnouncer } from './ui/live-region';
import type { RoomGroup } from '@/lib/rooms';
import { parseReading, spellOut } from '@/lib/sign-reading';
import { pickVoice, speechLang } from '@/lib/speech';

const MAX_SIDE = 1600;

/** Re-encodes a frame or a chosen photo as a JPEG small enough to upload quickly. */
function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/jpeg', 0.85);
  });
}

interface Message {
  text: string;
  /** What the speech engine says, where it differs from what is shown. */
  spoken: string;
  tone: 'info' | 'found' | 'warning';
}

const toneClasses: Record<Message['tone'], string> = {
  info: 'border-border bg-white text-ink',
  found: 'border-success bg-success-50 text-blue-950',
  warning: 'border-warning bg-warning-50 text-blue-950',
};

export function SignReader({ groups, locale }: { groups: RoomGroup[]; locale: string }) {
  const t = useTranslations('signs');
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const selectRef = React.useRef<HTMLSelectElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [destination, setDestination] = React.useState('');
  const [camera, setCamera] = React.useState<'starting' | 'on' | 'off'>('starting');
  const [busy, setBusy] = React.useState(false);
  const [voiceOn, setVoiceOn] = React.useState(true);
  const [voiceMissing, setVoiceMissing] = React.useState(false);
  const [message, setMessage] = React.useState<Message | null>(null);
  const { message: announcement, announce } = useAnnouncer();

  React.useEffect(() => {
    // Browsers load the voice list only once it is first asked for.
    window.speechSynthesis?.getVoices();

    const video = videoRef.current;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());

    (async () => {
      try {
        // Undefined on an insecure (plain http) origin, which lands in the catch.
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled || !video) return stop();
        video.srcObject = stream;
        await video.play();
        if (!cancelled) setCamera('on');
      } catch {
        stop();
        if (!cancelled) setCamera('off');
      }
    })();

    return () => {
      cancelled = true;
      stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  /** Speaks the message, or hands it to the screen reader when voice is off. */
  function say(next: Message, keepOnScreen = true) {
    if (keepOnScreen) setMessage(next);
    const synth = voiceOn ? window.speechSynthesis : undefined;
    const voices = synth?.getVoices() ?? [];
    const voice = pickVoice(voices, locale);
    // An empty list says nothing about the device, so the engine is left to choose.
    const missing = voices.length > 0 && !voice;
    setVoiceMissing(missing);

    if (synth && !missing) {
      const utterance = new SpeechSynthesisUtterance(next.spoken);
      utterance.lang = speechLang(locale);
      if (voice) utterance.voice = voice;
      synth.cancel();
      synth.speak(utterance);
    } else {
      announce(next.text);
    }
  }

  const info = (text: string, tone: Message['tone'] = 'info'): Message => ({ text, spoken: text, tone });

  function hasDestination() {
    if (destination) return true;
    say(info(t('chooseFirst'), 'warning'));
    selectRef.current?.focus();
    return false;
  }

  async function read(photo: Promise<Blob>) {
    setBusy(true);
    // Speaking during the tap also unlocks speech on iOS for the answer.
    say(info(t('reading')));

    try {
      const body = new FormData();
      body.set('image', await photo, 'sign.jpg');
      body.set('destination', destination);
      const response = await fetch('/api/read-sign', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(String(response.status));

      const reading = parseReading(await response.json());
      if (reading.status === 'found') {
        const direction = t(`directions.${reading.direction}`);
        say({
          text: t('result.found', { room: destination, direction }),
          spoken: t('result.found', { room: spellOut(destination), direction }),
          tone: 'found',
        });
      } else {
        say({
          text: t(`result.${reading.status}`, { room: destination }),
          spoken: t(`result.${reading.status}`, { room: spellOut(destination) }),
          tone: 'warning',
        });
      }
    } catch {
      say(info(t('serviceError'), 'warning'));
    } finally {
      setBusy(false);
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (busy || !hasDestination() || !video?.videoWidth) return;
    void read(toJpeg(video, video.videoWidth, video.videoHeight));
  }

  function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy || !hasDestination()) return;
    void read(
      createImageBitmap(file)
        .then((bitmap) => toJpeg(bitmap, bitmap.width, bitmap.height))
        // Formats the browser cannot decode are left to the server.
        .catch(() => file),
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="destination" className="block text-sm font-bold text-blue-950">
          {t('destination')}
        </label>
        <select
          id="destination"
          ref={selectRef}
          value={destination}
          disabled={busy}
          onChange={(event) => {
            setDestination(event.target.value);
            setMessage(null);
          }}
          className="target-lg mt-1 w-full rounded-xl border border-border bg-white px-3 text-lg font-semibold"
        >
          <option value="">{t('destinationPlaceholder')}</option>
          {groups.map((group) => (
            <optgroup key={group.floor} label={group.floor}>
              {group.codes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="theme-dark relative h-[clamp(18rem,54dvh,36rem)] overflow-hidden rounded-3xl bg-blue-950">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden="true"
          className={camera === 'on' ? 'absolute inset-0 size-full object-cover' : 'hidden'}
        />

        {camera === 'on' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-1/4 h-2/5 rounded-2xl border-4 border-dashed border-white/80"
          />
        )}

        {camera !== 'on' && (
          <p className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center font-semibold text-white">
            <Icon name="cam" className="size-12" />
            {t(camera === 'starting' ? 'cameraStarting' : 'cameraOff')}
          </p>
        )}

        {message && (
          <p
            data-testid="sign-result"
            className={`absolute inset-x-3 top-3 rounded-2xl border-2 p-3 text-center text-xl font-extrabold ${toneClasses[message.tone]}`}
          >
            {message.text}
          </p>
        )}

        <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => (camera === 'on' ? takePhoto() : fileRef.current?.click())}
            className="inline-flex min-h-16 min-w-52 items-center justify-center gap-3 rounded-full bg-white px-7 text-xl font-extrabold text-blue-900 shadow-lg aria-disabled:opacity-60"
          >
            <Icon name="cam" className="size-8" />
            {busy ? t('reading') : t('takePhoto')}
          </button>
        </div>
      </div>

      {/* The phone's own camera app: the way in when the live preview is unavailable. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={choosePhoto}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="target inline-flex items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold hover:bg-blue-50"
        >
          {t('choosePhoto')}
        </button>
        <button
          type="button"
          onClick={() => message && say(message, false)}
          className="target inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 text-sm font-semibold hover:bg-blue-50"
        >
          <Icon name="repeat" className="size-4" />
          {t('repeat')}
        </button>
        <label className="target inline-flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={voiceOn}
            onChange={(event) => {
              setVoiceOn(event.target.checked);
              setVoiceMissing(false);
              window.speechSynthesis?.cancel();
            }}
            className="size-5"
          />
          {t('voice')}
        </label>
      </div>

      {voiceMissing && (
        <p className="rounded-xl border-2 border-warning bg-warning-50 p-3 text-sm font-semibold">
          {t('noVoice')}
        </p>
      )}

      <p className="text-sm text-muted">{t('safety')}</p>
      <LiveRegion message={announcement} />
    </div>
  );
}
