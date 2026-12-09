import { NextResponse } from 'next/server';

import { auth } from '@/auth';

export default auth((request) => {
  const pathname = request.nextUrl.pathname;
  if (pathname === '/beta' || pathname.startsWith('/beta/')) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.pathname = pathname === '/beta' ? '/' : pathname.slice(5);
    return NextResponse.redirect(canonicalUrl);
  }

  const publicRoute = pathname === '/' || pathname.startsWith('/recipient/');

  if (!publicRoute && !request.auth?.user?.userId) {
    const loginUrl = new URL('/', request.nextUrl);
    loginUrl.searchParams.set('error', 'SessionRequired');
    loginUrl.searchParams.set(
      'callbackUrl',
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(loginUrl);
  }

  const currentAppUrl = request.nextUrl.clone();
  currentAppUrl.pathname = pathname === '/' ? '/beta' : `/beta${pathname}`;
  return NextResponse.rewrite(currentAppUrl);
});

export const config = {
  matcher: [
    '/',
    '/beta/:path*',
    '/administration/:path*',
    '/approvals/:path*',
    '/dashboard/:path*',
    '/director/:path*',
    '/finance/:path*',
    '/payment-records/:path*',
    '/payment-requests/:path*',
    '/payment-vouchers/:path*',
    '/petty-cash/:path*',
    '/project-manager/:path*',
    '/recipient/:path*',
    '/settings/:path*',
    '/team-records/:path*',
  ],
};
