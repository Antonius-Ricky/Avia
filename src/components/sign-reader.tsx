'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from './icons';
import { LiveRegion, useAnnouncer } from './ui/live-region';
import { createTracker, groupItems, parseItems, spokenLabel, type SignItem } from '@/lib/sign-reading';
import { pickVoice, speechLang } from '@/lib/speech';

// Larger frames read slightly smaller text but take far longer.
const MAX_SIDE = 1280;
const PAUSE_BETWEEN_FRAMES_MS = 400;
const PAUSE_AFTER_ERROR_MS = 3000;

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

async function readImage(photo: Blob, signal?: AbortSignal): Promise<SignItem[]> {
  const body = new FormData();
  body.set('image', photo, 'sign.jpg');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  const timeout = window.setTimeout(abort, 30_000);
  try {
    const response = await fetch('/api/read-sign', { method: 'POST', body, signal: controller.signal });
    if (!response.ok) throw new Error(String(response.status));
    return parseItems(await response.json());
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

interface Message {
  text: string;
  /** What the speech engine says, where it differs from what is shown. */
  spoken: string;
  tone: 'info' | 'found' | 'warning';
}

const info = (text: string, tone: Message['tone'] = 'info'): Message => ({ text, spoken: text, tone });

const toneClasses: Record<Message['tone'], string> = {
  info: 'border-border bg-white text-ink',
  found: 'border-success bg-success-50 text-blue-950',
  warning: 'border-warning bg-warning-50 text-blue-950',
};

export function SignReader({ locale }: { locale: string }) {
  const t = useTranslations('signs');
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [camera, setCamera] = React.useState<'starting' | 'on' | 'off'>('starting');
  const [paused, setPaused] = React.useState(false);
  // Browsers stay silent until the page has been touched once.
  const [needsTap, setNeedsTap] = React.useState(false);
  const [voiceOn, setVoiceOn] = React.useState(true);
  const [voiceMissing, setVoiceMissing] = React.useState(false);
  const [message, setMessage] = React.useState<Message | null>(null);
  const { message: announcement, announce } = useAnnouncer();
  const photoBusy = React.useRef(false);
  const photoChosen = React.useRef(false);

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
      utterance.onerror = (event) => {
        if (event.error === 'not-allowed') setNeedsTap(true);
      };
      synth.cancel();
      synth.speak(utterance);
    } else {
      announce(next.text);
    }
  }

  function describe(items: SignItem[]): Message {
    const sentence = (name: (item: SignItem) => string) =>
      groupItems(items)
        .map((group) => {
          const names = group.map(name).join(', ');
          const { direction, unsure } = group[0];
          if (direction) return `${names}, ${t(`directions.${direction}`)}.`;
          return unsure ? `${names}, ${t('unsureDirection')}.` : `${names}.`;
        })
        .join(' ');
    return {
      text: sentence((item) => item.label),
      spoken: sentence(spokenLabel),
      tone: items.some((item) => item.direction) ? 'found' : 'info',
    };
  }

  // The live loop outlives many renders and must use the latest settings.
  const latest = React.useRef({ say, describe, t });
  React.useEffect(() => {
    latest.current = { say, describe, t };
  });

  React.useEffect(() => {
    // Browsers load the voice list only once it is first asked for.
    window.speechSynthesis?.getVoices();
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) setNeedsTap(true);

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
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled || !video) return stop();
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setCamera('on');
        // The camera can finish starting after a photo was chosen; keep its result.
        if (photoChosen.current) return;
        latest.current.say(info(latest.current.t('ready')));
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

  // Live reading: one frame at a time, each sent after the last has been answered.
  React.useEffect(() => {
    if (camera !== 'on' || paused) return;
    const controller = new AbortController();
    const hear = createTracker(Date.now());
    let timer: number | undefined;
    let failing = false;

    async function nextFrame() {
      let wait = PAUSE_BETWEEN_FRAMES_MS;
      const video = videoRef.current;
      if (video?.videoWidth && !document.hidden && !photoBusy.current) {
        try {
          const frame = await toJpeg(video, video.videoWidth, video.videoHeight);
          const items = await readImage(frame, controller.signal);
          if (controller.signal.aborted) return;
          failing = false;
          const next = hear(items, Date.now(), window.speechSynthesis?.speaking ?? false);
          const { say, describe, t } = latest.current;
          if (next?.type === 'read') say(describe(next.items));
          if (next?.type === 'nothing') say(info(t('nothing')));
        } catch {
          if (controller.signal.aborted) return;
          // Say it once, then keep trying quietly.
          if (!failing) latest.current.say(info(latest.current.t('serviceError'), 'warning'));
          failing = true;
          wait = PAUSE_AFTER_ERROR_MS;
        }
      }
      timer = window.setTimeout(nextFrame, wait);
    }
    void nextFrame();

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [camera, paused]);

  function tapCamera() {
    if (needsTap) {
      setNeedsTap(false);
      say(message ?? info(t('ready')));
    } else if (camera !== 'on') {
      fileRef.current?.click();
    } else {
      setPaused(!paused);
      say(info(t(paused ? 'ready' : 'paused')));
    }
  }

  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || photoBusy.current) return;
    // Pause, so that the camera does not talk over the photo's result.
    setPaused(true);
    setNeedsTap(false);
    photoBusy.current = true;
    photoChosen.current = true;
    say(info(t('reading')));

    try {
      const photo = await createImageBitmap(file)
        .then((bitmap) => toJpeg(bitmap, bitmap.width, bitmap.height))
        // Formats the browser cannot decode are left to the server.
        .catch(() => file);
      const items = await readImage(photo);
      latest.current.say(items.length ? latest.current.describe(items) : info(t('unreadable'), 'warning'));
    } catch {
      latest.current.say(info(t('serviceError'), 'warning'));
    } finally {
      photoBusy.current = false;
    }
  }

  const action = needsTap
    ? 'tapForSound'
    : camera !== 'on'
      ? 'takePhoto'
      : paused
        ? 'resume'
        : 'pause';

  return (
    <div className="space-y-3">
      <div className="theme-dark relative h-[clamp(20rem,62dvh,40rem)] overflow-hidden rounded-3xl bg-blue-950">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden="true"
          className={camera === 'on' ? 'absolute inset-0 size-full object-cover' : 'hidden'}
        />

        {camera !== 'on' && (
          <p className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center font-semibold text-white">
            <Icon name="cam" className="size-12" />
            {t(camera === 'starting' ? 'cameraStarting' : 'cameraOff')}
          </p>
        )}

        {/* The whole picture is the button: it can be hit without seeing it. */}
        <button
          type="button"
          onClick={tapCamera}
          className="absolute inset-0 flex items-end justify-center rounded-3xl p-4 focus-visible:-outline-offset-4"
        >
          <span className="inline-flex min-h-16 min-w-52 items-center justify-center rounded-full bg-white px-7 text-xl font-extrabold text-blue-900 shadow-lg">
            {t(action)}
          </span>
        </button>

        {message && (
          <p
            data-testid="sign-result"
            className={`pointer-events-none absolute inset-x-3 top-3 max-h-[60%] overflow-hidden rounded-2xl border-2 p-3 text-center text-xl font-extrabold ${toneClasses[message.tone]}`}
          >
            {message.text}
          </p>
        )}
      </div>

      {/* A single photo, for when the live preview is unavailable. */}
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
