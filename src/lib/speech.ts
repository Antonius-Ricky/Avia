/** BCP 47 tag for the app's locale. */
export function speechLang(locale: string): string {
  return locale === 'en' ? 'en-US' : 'id-ID';
}

/**
 * The device's voice for the app's language. Setting only `lang` on an
 * utterance is not enough: some browsers then read Indonesian text with the
 * default English voice.
 */
export function pickVoice<V extends { lang: string; localService: boolean }>(
  voices: V[],
  locale: string,
): V | null {
  // Some Android engines report "id_ID", or "in", the old code for Indonesian.
  const codes = locale === 'en' ? ['en'] : ['id', 'in'];
  const matching = voices.filter((voice) => codes.includes(voice.lang.toLowerCase().split(/[-_]/)[0]));
  return matching.find((voice) => voice.localService) ?? matching[0] ?? null;
}
