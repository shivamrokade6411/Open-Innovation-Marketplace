/*
 * Purpose: Next.js middleware for cookie-based auth and role-based redirects.
 * Allows requests with either an active accessToken OR a refreshToken cookie so
 * the client can silently rotate tokens before redirecting to login.
 */

import { NextRequest, NextResponse } from 'next/server';

const protectedPrefixes = [
  '/dashboard',
  '/company',
  '/admin',
  '/messages',
  '/notifications',
  '/certificates',
  '/settings',
  '/workspace',
  '/tracker',
  '/submissions',
  '/reviews'
];

function isProtectedPath(pathname: string): boolean {
  if (protectedPrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  return /^\/challenges\/[^/]+\/(submit|sustainability)(\/|$)/.test(pathname);
}

function getRoleHome(role: string): string {
  if (role === 'admin') return '/admin';
  if (role === 'company') return '/company/dashboard';
  return '/dashboard';
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasAccess = Boolean(request.cookies.get('accessToken')?.value);
  const hasRefresh = Boolean(request.cookies.get('refreshToken')?.value);
  const isAuthenticated = hasAccess || hasRefresh;
  const role = request.cookies.get('userRole')?.value ?? '';

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if ((pathname === '/login' || pathname === '/register') && isAuthenticated) {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }

  if (pathname.startsWith('/admin') && isAuthenticated && role && role !== 'admin') {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }

  if (pathname.startsWith('/company') && isAuthenticated && role && role !== 'company' && role !== 'admin') {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/company/:path*',
    '/admin/:path*',
    '/messages/:path*',
    '/notifications/:path*',
    '/certificates/:path*',
    '/settings/:path*',
    '/workspace/:path*',
    '/tracker/:path*',
    '/submissions/:path*',
    '/reviews/:path*',
    '/challenges/:slug/submit',
    '/challenges/:slug/sustainability',
    '/login',
    '/register'
  ]
};
