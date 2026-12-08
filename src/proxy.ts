import { NextResponse } from 'next/server';

import { auth } from '@/auth';

export default auth((request) => {
  const pathname = request.nextUrl.pathname;
  const publicBetaRoute =
    pathname === '/beta' || pathname.startsWith('/beta/recipient/');

  if (publicBetaRoute || request.auth?.user?.userId) {
    return NextResponse.next();
  }

  const loginUrl = new URL('/beta', request.nextUrl);
  loginUrl.searchParams.set('error', 'SessionRequired');
  loginUrl.searchParams.set(
    'callbackUrl',
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.redirect(loginUrl);
});

export const config = {
  matcher: ['/beta/:path*'],
};
