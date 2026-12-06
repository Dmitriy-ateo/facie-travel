import { NextResponse, type NextRequest } from "next/server";

const SHORTLINK_PREFIXES = [
  { prefix: "/j/", target: "/api/join/" },
  { prefix: "/join/", target: "/api/join/" },
  { prefix: "/go/", target: "/api/go/" },
  { prefix: "/pay/", target: "/api/pay/" },
] as const;

function isShortlinkHost(hostHeader: string): boolean {
  const hostname = hostHeader.split(":")[0].toLowerCase();
  return hostname === "facie.to";
}

/**
 * Hostname-aware Edge Middleware splitting facie.to (action/shortlinks)
 * from facie.name / app.facie.name (brand & PWA workspace).
 */
export function middleware(request: NextRequest) {
  const host = request.headers.get("host") || "";
  if (!isShortlinkHost(host)) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  for (const route of SHORTLINK_PREFIXES) {
    if (pathname.startsWith(route.prefix)) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = `${route.target}${pathname.slice(route.prefix.length)}`;
      return NextResponse.rewrite(rewriteUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/j/:path*", "/join/:path*", "/go/:path*", "/pay/:path*"],
};
