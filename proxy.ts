// Старі адреси OpenCart виду /index.php?route=…&product_id=56 → нові сторінки.
//
// Чому тут, а не в redirects() з next.config: next.config переносить query
// в нову адресу (/about?route=information%2Finformation&information_id=6),
// і Google отримує зайвий варіант сторінки. Тут ведемо одним стрибком 308
// на чисту адресу. Карта — lib/redirects.ts (генерується з CSV).
//
// matcher — лише /index.php, тож решту сайту proxy не торкається.

import { NextResponse, type NextRequest } from 'next/server';
import { legacyQueryRedirects } from './lib/redirects';

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const rule = legacyQueryRedirects.find(
    (r) =>
      r.path === pathname &&
      Object.entries(r.query).every(([key, value]) => searchParams.get(key) === value),
  );
  if (!rule) return NextResponse.next();
  return NextResponse.redirect(new URL(rule.destination, request.url), 308);
}

export const config = {
  matcher: '/index.php',
};
