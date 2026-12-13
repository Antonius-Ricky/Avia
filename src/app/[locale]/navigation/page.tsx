import { redirect } from 'next/navigation';

/** Route finding is part of the map; this keeps old links working. */
export default async function NavigationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/map`);
}
