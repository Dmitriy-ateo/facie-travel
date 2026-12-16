import { after, NextResponse, type NextRequest } from "next/server";
import { isAllowedAffiliateRedirectUrl } from "@/lib/affiliate/deeplinks";
import { EXTRA_SERVICE_STATIC_DEALS } from "@/lib/affiliate/extra-services";
import { TRANSPORT_PARTNER_STATIC_DEALS } from "@/lib/affiliate/transport-partners";

export const runtime = "edge";

interface ResolvedDeal {
  partner: string;
  url: string;
  tripSlug?: string;
  bookingId?: string;
}

const STATIC_PARTNER_DEALS: Record<string, ResolvedDeal> = {
  "villa-scopello": {
    partner: "booking",
    url: "https://www.booking.com/searchresults.html?ss=Scopello%2C+Sicily&aid=facie_partner",
  },
  "ba-lhr-pmo": {
    partner: "duffel",
    url: "https://www.skyscanner.net/transport/flights/lhr/pmo/?ref=facie_partner",
  },
  "discovercars-vito": {
    partner: "discovercars",
    url: "https://www.discovercars.com/italy/palermo-airport?a_aid=facie_partner",
  },
  "zingaro-pass": {
    partner: "getyourguide",
    url: "https://www.getyourguide.com/s/?q=Zingaro+Nature+Reserve+Sicily&partner_id=facie",
  },
  "cefalu-catamaran": {
    partner: "getyourguide",
    url: "https://www.getyourguide.com/s/?q=Cefalu+Boat+Tour&partner_id=facie",
  },
  ...EXTRA_SERVICE_STATIC_DEALS,
  ...TRANSPORT_PARTNER_STATIC_DEALS,
};

function getConvexSiteBase(): string | null {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!convexUrl) return null;
  return convexUrl.replace(".convex.cloud", ".convex.site").replace(/\/+$/, "");
}

async function lookupDynamicDeal(dealId: string): Promise<ResolvedDeal | null> {
  const base = getConvexSiteBase();
  if (!base) return null;
  const telemetrySecret = process.env.CONVEX_TELEMETRY_SECRET;
  try {
    const res = await fetch(
      `${base}/affiliate-deal?dealId=${encodeURIComponent(dealId)}`,
      {
        method: "GET",
        headers: telemetrySecret ? { "x-facie-telemetry-secret": telemetrySecret } : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      partner?: unknown;
      targetUrl?: unknown;
      tripSlug?: unknown;
      bookingId?: unknown;
    };
    if (
      typeof data.partner !== "string" ||
      typeof data.targetUrl !== "string" ||
      !isAllowedAffiliateRedirectUrl(data.targetUrl)
    ) {
      return null;
    }
    return {
      partner: data.partner,
      url: data.targetUrl,
      tripSlug: typeof data.tripSlug === "string" ? data.tripSlug : undefined,
      bookingId: typeof data.bookingId === "string" ? data.bookingId : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * facie.to/go/:dealId
 * Fast Edge 302 redirect preserving native browser cookies & partner login sessions.
 * Resolves dynamic Convex-persisted affiliate deals first, then static fallback deals,
 * enforcing strict partner hostname allowlisting to prevent open redirects.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ dealId: string }> }
) {
  const { dealId } = await context.params;
  const cleanId = dealId.trim().slice(0, 128);
  const sourceSurface = request.nextUrl.searchParams.get("src")?.slice(0, 32) ?? undefined;

  let deal: ResolvedDeal | null = Object.hasOwn(STATIC_PARTNER_DEALS, cleanId)
    ? STATIC_PARTNER_DEALS[cleanId]
    : await lookupDynamicDeal(cleanId);

  if (!deal || !isAllowedAffiliateRedirectUrl(deal.url)) {
    deal = {
      partner: "booking",
      url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(cleanId)}&aid=facie_partner`,
    };
  }

  const base = getConvexSiteBase();
  if (base) {
    const referer = request.headers.get("referer") ?? undefined;
    const telemetrySecret = process.env.CONVEX_TELEMETRY_SECRET;
    after(async () => {
      await fetch(`${base}/affiliate-click`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(telemetrySecret ? { "x-facie-telemetry-secret": telemetrySecret } : {}),
        },
        body: JSON.stringify({
          dealId: cleanId,
          partner: deal.partner,
          targetUrl: deal.url,
          tripSlug: deal.tripSlug,
          bookingId: deal.bookingId,
          sourceSurface,
          clickedAt: Date.now(),
          referer,
        }),
      }).catch(() => {});
    });
  }

  const response = NextResponse.redirect(deal.url, { status: 302 });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
