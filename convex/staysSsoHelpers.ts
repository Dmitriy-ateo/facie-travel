export interface NuiteeSsoRequestBody {
  firstName: string;
  lastName?: string;
  email: string;
  externalUserId: string;
  timestamp: number;
  signature: string;
}

export function splitSsoDisplayName(
  rawName: string | null | undefined,
  email: string
): { firstName: string; lastName?: string } {
  const cleaned = (rawName ?? "").trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    const firstName = (parts[0] || "").slice(0, 60);
    const rest = parts.slice(1).join(" ").slice(0, 60);
    if (firstName) {
      return rest ? { firstName, lastName: rest } : { firstName };
    }
  }
  const localPart = email.split("@")[0]?.trim().slice(0, 60);
  return { firstName: localPart || "Traveler" };
}

export function buildNuiteeSsoSigningPayload(params: {
  email: string;
  timestamp: number;
  externalUserId: string;
}): string {
  return `${params.email.trim().toLowerCase()}:${params.timestamp}:${params.externalUserId}`;
}

export function buildNuiteeSsoRequestBody(params: {
  email: string;
  name?: string | null;
  externalUserId: string;
  nowSeconds: number;
  signHex: (payload: string) => string;
}): NuiteeSsoRequestBody {
  const cleanEmail = params.email.trim().toLowerCase();
  const { firstName, lastName } = splitSsoDisplayName(params.name, cleanEmail);
  const timestamp = Math.floor(params.nowSeconds);
  const signature = params.signHex(
    buildNuiteeSsoSigningPayload({
      email: cleanEmail,
      timestamp,
      externalUserId: params.externalUserId,
    })
  );

  return {
    firstName,
    ...(lastName ? { lastName } : {}),
    email: cleanEmail,
    externalUserId: params.externalUserId,
    timestamp,
    signature,
  };
}
