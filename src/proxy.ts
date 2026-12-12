import { NextResponse } from 'next/server';

import { auth } from '@/auth';

export default auth((request) => {
  const pathname = request.nextUrl.pathname;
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

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/',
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
