import { Email } from "@convex-dev/auth/providers/Email";
import { convexAuth, getAuthUserId } from "@convex-dev/auth/server";
import {
  type DataModelFromSchemaDefinition,
  type GenericMutationCtx,
  type GenericQueryCtx,
  mutationGeneric,
  queryGeneric,
  type RegisteredMutation,
  type RegisteredQuery,
} from "convex/server";
import type { GenericId, ObjectType, PropertyValidators } from "convex/values";
import { renderOtpVerificationEmail } from "./emailTemplates";
import { redactCardPanStrings as redactCardPanStringsShared } from "./settlementMath";
import type schema from "./schema";

const ResendEmailOtp = Email({
  id: "email-otp",
  maxAge: 60 * 15,
  async generateVerificationToken() {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return String(100000 + (array[0] % 900000));
  },
  async sendVerificationRequest({ identifier: email, token }) {
    const apiKey = process.env.AUTH_RESEND_KEY;
    const from = process.env.AUTH_EMAIL_FROM || "Facie Travel <onboarding@resend.dev>";
    if (!apiKey) {
      throw new Error(
        "Email OTP delivery is not configured. Set AUTH_RESEND_KEY in Convex environment variables."
      );
    }

    const rendered = renderOtpVerificationEmail({
      token,
      email,
      expiresMinutes: 15,
      appUrl: process.env.SITE_URL || "https://facie.name",
    });

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to send verification code: ${errText}`);
    }
  },
});

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [ResendEmailOtp],
});

export type AppDataModel = DataModelFromSchemaDefinition<typeof schema>;
export type AppQueryCtx = GenericQueryCtx<AppDataModel>;
export type AppMutationCtx = GenericMutationCtx<AppDataModel>;
type AuthCtx = AppQueryCtx | AppMutationCtx;

/**
 * Strongly-typed Convex query/mutation builders using our schema definition directly
 * (zero `any`, works seamlessly before and after `npx convex dev` codegen).
 */
export function appQuery<ArgsValidator extends PropertyValidators, Output>(config: {
  args: ArgsValidator;
  handler: (ctx: AppQueryCtx, args: ObjectType<ArgsValidator>) => Promise<Output>;
}): RegisteredQuery<"public", ObjectType<ArgsValidator>, Promise<Output>> {
  return queryGeneric(config as unknown as Parameters<typeof queryGeneric>[0]) as RegisteredQuery<
    "public",
    ObjectType<ArgsValidator>,
    Promise<Output>
  >;
}

export function appMutation<ArgsValidator extends PropertyValidators, Output>(config: {
  args: ArgsValidator;
  handler: (ctx: AppMutationCtx, args: ObjectType<ArgsValidator>) => Promise<Output>;
}): RegisteredMutation<"public", ObjectType<ArgsValidator>, Promise<Output>> {
  return mutationGeneric(
    config as unknown as Parameters<typeof mutationGeneric>[0]
  ) as RegisteredMutation<"public", ObjectType<ArgsValidator>, Promise<Output>>;
}

export function normalizeUserId(raw: string | undefined): string {
  if (!raw) return "";
  const pipeIdx = raw.indexOf("|");
  return pipeIdx >= 0 ? raw.slice(0, pipeIdx) : raw;
}

export function isSameUser(
  storedUserId: string | undefined,
  canonicalUserId: string
): boolean {
  const left = normalizeUserId(storedUserId);
  const right = normalizeUserId(canonicalUserId);
  return Boolean(left && right && left === right);
}

export async function resolveCanonicalUserId(ctx: AuthCtx) {
  const [identity, authUserId] = await Promise.all([
    ctx.auth.getUserIdentity(),
    getAuthUserId(ctx),
  ]);
  if (!identity) return null;
  const userId = authUserId ? String(authUserId) : normalizeUserId(identity.subject);
  if (!userId) return null;
  return { identity, userId };
}

function rankMembershipCandidate(
  row: { userId: string; role: string; leftAt?: number },
  canonicalUserId: string
): number {
  const organizerScore = row.role === "organizer" ? 4 : 0;
  const activeScore = row.leftAt === undefined ? 2 : 0;
  const canonicalScore = row.userId === canonicalUserId ? 1 : 0;
  return organizerScore + activeScore + canonicalScore;
}

export function pickPreferredMembership<
  T extends { userId: string; role: string; leftAt?: number },
>(rows: readonly T[], canonicalUserId: string): T | null {
  let best: T | null = null;
  let bestScore = -1;
  for (const row of rows) {
    const score = rankMembershipCandidate(row, canonicalUserId);
    if (score > bestScore) {
      best = row;
      bestScore = score;
    }
  }
  return best;
}

export async function findAllMembershipsForUser(
  ctx: AuthCtx,
  canonicalUserId: string
) {
  const prefixStart = `${canonicalUserId}|`;
  const prefixEnd = `${canonicalUserId}}`;
  const [exactRows, legacyRows] = await Promise.all([
    ctx.db
      .query("trip_participants")
      .withIndex("by_user", (q) => q.eq("userId", canonicalUserId))
      .collect(),
    ctx.db
      .query("trip_participants")
      .withIndex("by_user", (q) =>
        q.gte("userId", prefixStart).lt("userId", prefixEnd)
      )
      .collect(),
  ]);

  const byTripId = new Map<string, (typeof exactRows)[number][]>();
  for (const row of [...exactRows, ...legacyRows]) {
    const key = String(row.tripId);
    const group = byTripId.get(key);
    if (group) group.push(row);
    else byTripId.set(key, [row]);
  }

  const preferred: (typeof exactRows)[number][] = [];
  for (const group of byTripId.values()) {
    const best = pickPreferredMembership(group, canonicalUserId);
    if (best) preferred.push(best);
  }
  return preferred;
}

export async function findTripMembershipForUser(
  ctx: AuthCtx,
  tripId: GenericId<"trips">,
  canonicalUserId: string
) {
  const prefixStart = `${canonicalUserId}|`;
  const prefixEnd = `${canonicalUserId}}`;
  const [exactRows, legacyRows] = await Promise.all([
    ctx.db
      .query("trip_participants")
      .withIndex("by_trip_and_user", (q) =>
        q.eq("tripId", tripId).eq("userId", canonicalUserId)
      )
      .collect(),
    ctx.db
      .query("trip_participants")
      .withIndex("by_trip_and_user", (q) =>
        q.eq("tripId", tripId).gte("userId", prefixStart).lt("userId", prefixEnd)
      )
      .collect(),
  ]);
  return pickPreferredMembership([...exactRows, ...legacyRows], canonicalUserId);
}

/**
 * Mandatory in-code authorization guard (replaces Postgres RLS in Convex).
 * Every trip-scoped query or mutation MUST invoke assertRoomAccess before returning data.
 */
export async function assertRoomAccess(
  ctx: AuthCtx,
  tripId: GenericId<"trips">,
  options?: { requireActive?: boolean }
) {
  const resolved = await resolveCanonicalUserId(ctx);
  if (!resolved) {
    throw new Error("Unauthorized: Authentication required to access this trip room.");
  }

  const membership = await findTripMembershipForUser(ctx, tripId, resolved.userId);

  if (!membership) {
    throw new Error("Forbidden: You are not a participant of this trip room.");
  }

  if (options?.requireActive && membership.leftAt !== undefined) {
    throw new Error("Forbidden: Departed participants have read-only access to this trip room.");
  }

  let effectiveMembership = membership;
  const rawMemberName = typeof membership.name === "string" ? membership.name.trim() : "";
  if (!rawMemberName || rawMemberName === "Your friend") {
    const authUserId = await getAuthUserId(ctx);
    const userDoc = authUserId ? await ctx.db.get(authUserId) : null;
    const profileName = typeof userDoc?.name === "string" ? userDoc.name.trim() : "";
    const identityName =
      typeof resolved.identity.name === "string" ? resolved.identity.name.trim() : "";
    const candidate =
      profileName && profileName !== "Your friend"
        ? profileName
        : identityName && identityName !== "Your friend"
          ? identityName
          : "";
    if (candidate) {
      effectiveMembership = { ...membership, name: candidate };
    }
  }

  return { identity: resolved.identity, userId: resolved.userId, membership: effectiveMembership };
}

export async function assertOrganizerAccess(ctx: AuthCtx, tripId: GenericId<"trips">) {
  const { identity, userId, membership } = await assertRoomAccess(ctx, tripId);
  if (membership.role !== "organizer") {
    throw new Error("Forbidden: Organizer privileges are required for this action.");
  }
  return { identity, userId, membership };
}

/**
 * Strips confidential budget fields from participant rows for everyone except the caller themselves.
 */
export function maskParticipantBudgets<T extends { userId: string; budgetMaxPrivate?: number }>(
  participants: T[],
  callerUserId: string
) {
  return participants.map((participant) => {
    if (isSameUser(participant.userId, callerUserId)) {
      return {
        ...participant,
        budgetVisibility: "self" as const,
      };
    }
    const { budgetMaxPrivate: _redacted, ...publicFields } = participant;
    return {
      ...publicFields,
      budgetMaxPrivate: undefined,
      budgetVisibility: "masked" as const,
    };
  });
}

/**
 * Redacts potential 13-19 digit payment card PAN strings before Convex persistence.
 * Delegates to the shared pure implementation (`convex/settlementMath.ts`).
 */
export function redactCardPanStrings(input: string): string {
  return redactCardPanStringsShared(input);
}
