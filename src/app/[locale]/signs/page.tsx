import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SignReader } from '@/components/sign-reader';
import { roomGroups } from '@/lib/rooms';

/** BacaRuang: photograph a direction sign and hear which way the chosen room is. */
export default async function SignsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('signs');

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div>
        <h1 className="text-2xl font-extrabold text-blue-950">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('intro')}</p>
      </div>
      <SignReader groups={roomGroups(locale)} locale={locale} />
    </div>
  );
}
