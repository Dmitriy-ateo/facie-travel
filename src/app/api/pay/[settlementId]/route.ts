import { NextResponse, type NextRequest } from "next/server";

export const runtime = "edge";

type PaymentProviderKey = "revolut" | "wise" | "venmo" | "paypal";

interface ProviderUrlInput {
  handle: string;
  amount: string;
  tripTitle: string;
  creditorName: string;
}

/**
 * Non-custodial provider deep-link registry. Every URL is built ONLY from the
 * SERVER-RESOLVED settlement payload (handle/amount come from the creditor's own
 * validated profile + the ledger) — client-supplied values are never trusted here.
 */
const PAYMENT_PROVIDERS: Record<PaymentProviderKey, (input: ProviderUrlInput) => string> = {
  revolut: ({ handle }) => `https://revolut.me/${encodeURIComponent(handle)}`,
  wise: ({ handle }) => `https://wise.com/pay/me/${encodeURIComponent(handle)}`,
  venmo: ({ handle, amount, tripTitle, creditorName }) => {
    const amountPart = amount ? `&amount=${encodeURIComponent(amount)}` : "";
    const note = creditorName ? `Facie: ${tripTitle} (for ${creditorName})` : `Facie: ${tripTitle}`;
    return `https://venmo.com/${encodeURIComponent(handle)}?txn=pay${amountPart}&note=${encodeURIComponent(note)}`;
  },
  paypal: ({ handle, amount }) =>
    amount
      ? `https://paypal.me/${encodeURIComponent(handle)}/${encodeURIComponent(amount)}`
      : `https://paypal.me/${encodeURIComponent(handle)}`,
};

/** Same pattern the server validates on the creditor's stored handle. */
const SAFE_HANDLE_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;

/** Hard cap: 100,000 major units (10,000,000 cents) mirrors the expense ceiling. */
const MAX_AMOUNT_CENTS = 10_000_000;

interface SettlementResolutionPayload {
  ok?: boolean;
  provider?: unknown;
  handle?: unknown;
  amountCents?: unknown;
  tripTitle?: unknown;
  creditorName?: unknown;
}

function getConvexSiteBase(): string | null {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!convexUrl) return null;
  return convexUrl.replace(".convex.cloud", ".convex.site").replace(/\/+$/, "");
}

async function fetchResolution(
  base: string,
  slug: string,
  telemetrySecret: string
): Promise<SettlementResolutionPayload | null> {
  try {
    const res = await fetch(`${base}/settlement?slug=${encodeURIComponent(slug)}`, {
      method: "GET",
      headers: { "x-facie-telemetry-secret": telemetrySecret },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      return (await res.json()) as SettlementResolutionPayload;
    }
  } catch {
    return null;
  }
  return null;
}

interface ValidatedResolution {
  providerKey: PaymentProviderKey;
  handle: string;
  amountCents: number;
  tripTitle: string;
  creditorName: string;
}

/** Re-validates the server-resolved payload; returns null (fail closed) when unsafe. */
function validateResolution(
  resolution: SettlementResolutionPayload | null
): ValidatedResolution | null {
  const providerKey =
    typeof resolution?.provider === "string" ? resolution.provider.toLowerCase() : "";
  const handle =
    typeof resolution?.handle === "string" ? resolution.handle.replace(/^@/, "") : "";
  const amountCents =
    typeof resolution?.amountCents === "number" ? resolution.amountCents : NaN;
  const tripTitle =
    typeof resolution?.tripTitle === "string" ? resolution.tripTitle.slice(0, 80) : "your trip";
  const creditorName =
    typeof resolution?.creditorName === "string" ? resolution.creditorName.slice(0, 60) : "";

  if (
    !Object.hasOwn(PAYMENT_PROVIDERS, providerKey) ||
    !SAFE_HANDLE_PATTERN.test(handle) ||
    !Number.isFinite(amountCents) ||
    amountCents < 1 ||
    amountCents > MAX_AMOUNT_CENTS
  ) {
    return null;
  }
  return {
    providerKey: providerKey as PaymentProviderKey,
    handle,
    amountCents,
    tripTitle,
    creditorName,
  };
}

/**
 * Non-custodial payment deep-link router (`facie.to/pay/:slug`).
 *
 * SECURITY: the path segment is the high-entropy settlement REGISTRY SLUG. The handle and
 * amount are resolved server-side in Convex (`/settlement` behind the shared secret) and
 * re-validated here. NO query parameters are read — the old client-supplied
 * `?provider=&handle=&amount=` (a shared-link money-sending phishing vector) is gone.
 * Fails closed with 503 when the secret is unset or the resolution is invalid.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ settlementId: string }> }
) {
  const { settlementId } = await context.params;
  const slug = settlementId.trim().slice(0, 64);

  const telemetrySecret = process.env.CONVEX_TELEMETRY_SECRET;
  if (!telemetrySecret) {
    return NextResponse.json(
      { error: "Payment links are not available on this deployment yet." },
      { status: 503 }
    );
  }

  const base = getConvexSiteBase();
  if (!base || !slug) {
    return NextResponse.json({ error: "A valid settlement is required." }, { status: 400 });
  }

  const resolution = await fetchResolution(base, slug, telemetrySecret);
  const validated = validateResolution(resolution);
  if (!validated) {
    return NextResponse.json(
      { error: "This settlement could not be resolved safely. Please retry or ask the creditor." },
      { status: 503 }
    );
  }

  const target = PAYMENT_PROVIDERS[validated.providerKey]({
    handle: validated.handle,
    amount: (validated.amountCents / 100).toFixed(2),
    tripTitle: validated.tripTitle,
    creditorName: validated.creditorName,
  });

  const response = NextResponse.redirect(target, { status: 302 });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
