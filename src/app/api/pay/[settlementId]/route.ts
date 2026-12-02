import { NextResponse, type NextRequest } from "next/server";

export const runtime = "edge";

interface PaymentLinkParams {
  handle: string;
  amount: string;
  settlementId: string;
}

const PAYMENT_PROVIDERS: Record<string, (params: PaymentLinkParams) => string> = {
  revolut: ({ handle }) => `https://revolut.me/${encodeURIComponent(handle)}`,
  wise: ({ handle }) => `https://wise.com/pay/me/${encodeURIComponent(handle)}`,
  venmo: ({ handle, amount, settlementId }) => {
    const amountPart = amount ? `&amount=${encodeURIComponent(amount)}` : "";
    return `https://venmo.com/${encodeURIComponent(handle)}?txn=pay${amountPart}&note=${encodeURIComponent(`Facie trip ${settlementId}`)}`;
  },
  paypal: ({ handle, amount }) =>
    amount
      ? `https://paypal.me/${encodeURIComponent(handle)}/${encodeURIComponent(amount)}`
      : `https://paypal.me/${encodeURIComponent(handle)}`,
};

const SAFE_HANDLE_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;

/**
 * Non-custodial payment deep-link router (facie.to/pay/:settlementId).
 * Redirects to the recipient's configured payment app handle without touching funds.
 * Note: In live Convex mode, resolve `handle` and `amount` server-side by `settlementId`.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ settlementId: string }> }
) {
  const { settlementId } = await context.params;
  const providerKey = (request.nextUrl.searchParams.get("provider") || "revolut").toLowerCase();
  const rawHandle = (request.nextUrl.searchParams.get("handle") || "").replace(/^@/, "").trim();
  const rawAmount = (request.nextUrl.searchParams.get("amount") || "").trim();

  if (!Object.hasOwn(PAYMENT_PROVIDERS, providerKey)) {
    return NextResponse.json({ error: "Unsupported payment provider." }, { status: 400 });
  }

  if (!SAFE_HANDLE_PATTERN.test(rawHandle)) {
    return NextResponse.json({ error: "A valid recipient payment handle is required." }, { status: 400 });
  }

  let formattedAmount = "";
  if (rawAmount) {
    const parsed = Number(rawAmount);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) {
      return NextResponse.json({ error: "Invalid settlement amount." }, { status: 400 });
    }
    formattedAmount = parsed.toFixed(2);
  }

  const target = PAYMENT_PROVIDERS[providerKey]({
    handle: rawHandle,
    amount: formattedAmount,
    settlementId,
  });

  return NextResponse.redirect(target, { status: 302 });
}
