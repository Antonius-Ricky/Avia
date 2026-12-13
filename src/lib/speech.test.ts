import { describe, expect, it } from 'vitest';
import { pickVoice } from './speech';

const voice = (lang: string, localService = true) => ({ lang, localService });
const english = voice('en-US');

describe('pickVoice', () => {
  it.each(['id-ID', 'id_ID', 'in-ID'])('takes an Indonesian voice tagged %s', (lang) => {
    expect(pickVoice([english, voice(lang)], 'id')?.lang).toBe(lang);
  });

  it('never gives Indonesian text to an English voice', () => {
    expect(pickVoice([english], 'id')).toBeNull();
  });

  it('prefers a voice that works offline', () => {
    const offline = voice('id-ID');
    expect(pickVoice([voice('id-ID', false), offline], 'id')).toBe(offline);
  });

  it('takes an English voice for the English app', () => {
    expect(pickVoice([voice('id-ID'), english], 'en')).toBe(english);
  });
});
