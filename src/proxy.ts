import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Admin panel yashirin: kirish sessiyasi (cookie) bo'lmagan so'rovga /admin sahifalari
// mavjud emasdek 404 qaytadi. Haqiqiy tekshiruv sahifa ichida (requireAdmin), bu faqat tez filtr.
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (!hasSession) return NextResponse.rewrite(new URL("/__not-found", request.url), { status: 404 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
