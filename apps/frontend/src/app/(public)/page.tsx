/*
 * Purpose: Root home page redirecting to /dashboard as main default landing.
 * Author: Antigravity
 * Date: 2026-09-02
 */

import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/dashboard');
}
