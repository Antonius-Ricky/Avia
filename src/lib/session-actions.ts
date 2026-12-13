'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE } from './session';
import { findUser } from './users';

export async function signIn(formData: FormData) {
  const userId = String(formData.get('userId') ?? '');
  const locale = String(formData.get('locale') ?? 'id');

  const user = findUser(userId);
  if (!user) {
    redirect(`/${locale}/login`);
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, userId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  // Staff are signing in to answer requests, so they land on the queue.
  const answersRequests = user.role === 'guard' || user.role === 'control_room';
  redirect(answersRequests ? `/${locale}/guard` : `/${locale}`);
}

export async function signOut(formData: FormData) {
  const locale = String(formData.get('locale') ?? 'id');
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect(`/${locale}/login`);
}
