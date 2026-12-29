import { redirect } from 'next/navigation';

export default function LegacyPublicRedirect() {
  redirect('/');
}
