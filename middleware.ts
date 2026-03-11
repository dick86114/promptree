import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySession } from '@/lib/session';

export async function middleware(request: NextRequest) {
  // Exclude login page and auth api
  if (
    request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/api/auth/login') ||
    request.nextUrl.pathname.startsWith('/_next') ||
    request.nextUrl.pathname.startsWith('/favicon.ico') ||
    request.nextUrl.pathname.startsWith('/uploads') || 
    request.nextUrl.pathname.match(/\.(png|jpg|jpeg|svg|gif|webp)$/) ||
    request.nextUrl.pathname === '/' || // Allow home page
    request.nextUrl.pathname.startsWith('/projects/') || // Allow project details
    request.nextUrl.pathname.startsWith('/api/projects') || // Allow project APIs (method check in route)
    request.nextUrl.pathname.startsWith('/api/configs') || // Allow config APIs
    request.nextUrl.pathname.startsWith('/api/versions') // Allow version APIs (e.g. images list)
  ) {
    return NextResponse.next();
  }

  const session = request.cookies.get('session')?.value;

  if (!session) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const payload = await verifySession(session);

  if (!payload) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth/login (handled above but good to exclude from matcher too if possible)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
