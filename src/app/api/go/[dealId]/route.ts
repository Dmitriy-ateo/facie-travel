import { after, NextResponse, type NextRequest } from "next/server";

export const runtime = "edge";

const PARTNER_DEALS: Record<string, { partner: string; url: string }> = {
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
};

/**
 * Spike 5: facie.to/go/:dealId
 * Fast Edge 302 redirect preserving native browser cookies & partner login sessions.
 * Partner-swappable without client app updates (Risk R5 mitigation).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ dealId: string }> }
) {
  const { dealId } = await context.params;
  const deal = Object.hasOwn(PARTNER_DEALS, dealId)
    ? PARTNER_DEALS[dealId]
    : {
      partner: "booking",
      url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(dealId)}&aid=facie_partner`,
    };

  // Run telemetry via Next.js `after()` so Edge isolate does not abort the request on redirect
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (convexUrl) {
    const referer = request.headers.get("referer") ?? undefined;
    const telemetrySecret = process.env.CONVEX_TELEMETRY_SECRET;
    after(async () => {
      await fetch(`${convexUrl.replace(".convex.cloud", ".convex.site")}/affiliate-click`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(telemetrySecret ? { "x-facie-telemetry-secret": telemetrySecret } : {}),
        },
        body: JSON.stringify({
          dealId,
          partner: deal.partner,
          targetUrl: deal.url,
          clickedAt: Date.now(),
          referer,
        }),
      }).catch(() => { });
    });
  }

  return NextResponse.redirect(deal.url, { status: 302 });
}
