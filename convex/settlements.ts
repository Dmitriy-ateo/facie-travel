import { v, type GenericId } from "convex/values";
import {
  appMutation,
  appQuery,
  assertRoomAccess,
  isSameUser,
  normalizeUserId,
  pickPreferredMembership,
  type AppQueryCtx,
} from "./auth";
import {
  computeMemberBalancesCents,
  generateSettlementSlug,
  simplifyDebtsCents,
  toEuros,
  validateSettlementTransition,
  type SettlementStatus,
} from "./settlementMath";
import { recordFunnelEventRef } from "./funnel";

/** Same validated pattern as the Edge `/api/pay` route — a handle must be app-safe. */
const SAFE_HANDLE_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;

/** A settlement pair as returned to clients (integer cents, stable keys). */
export interface SettlementView {
  pairKey: string;
  fromUserId: string;
  toUserId: string;
  fromName: string;
  toName: string;
  amountCents: number;
  confirmedAmountCents?: number;
  currency: string;
  status: "pending" | "pending_confirmation" | "confirmed_received";
  slug?: string;
}

type TripParticipantRow = {
  userId: string;
  name: string;
  role: "organizer" | "member";
  leftAt?: number;
};

/**
 * Loads a trip's participants with canonical userIds, collapsing legacy `userId|suffix`
 * duplicates to the strongest row (organizer > active > canonical id) per user.
 */
async function loadNormalizedParticipants(
  ctx: AppQueryCtx,
  tripId: GenericId<"trips">
): Promise<{ userId: string; name: string; leftAt?: number }[]> {
  const rows: TripParticipantRow[] = await ctx.db
    .query("trip_participants")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect();

  const byUserId = new Map<string, TripParticipantRow>();
  for (const row of rows) {
    const canonical = normalizeUserId(row.userId);
    if (!canonical) continue;
    const existing = byUserId.get(canonical);
    if (!existing) {
      byUserId.set(canonical, row);
    } else {
      const best = pickPreferredMembership([existing, row], canonical);
      if (best) byUserId.set(canonical, best);
    }
  }
  return Array.from(byUserId.values()).map((row) => ({
    userId: normalizeUserId(row.userId),
    name: row.name,
    leftAt: row.leftAt,
  }));
}

async function tripCurrencyOf(
  ctx: AppQueryCtx,
  tripId: GenericId<"trips">
): Promise<string> {
  const trip = await ctx.db.get(tripId);
  return trip?.budgetRule.currency || "EUR";
}

function viewForPair(
  pair: { fromUserId: string; toUserId: string; amountCents: number; pairKey: string },
  names: Map<string, string>,
  currency: string,
  persisted: {
    status: SettlementStatus;
    slug: string;
    amountCents: number;
    confirmedAmountCents?: number;
  } | null
): SettlementView {
  return {
    pairKey: pair.pairKey,
    fromUserId: pair.fromUserId,
    toUserId: pair.toUserId,
    fromName: names.get(pair.fromUserId) ?? pair.fromUserId,
    toName: names.get(pair.toUserId) ?? pair.toUserId,
    amountCents: persisted ? persisted.amountCents : pair.amountCents,
    confirmedAmountCents: persisted?.confirmedAmountCents,
    currency,
    // A persisted `superseded` row whose pair reappeared is shown as freshly `pending`
    // (syncSettlements flips the DB row back to `pending` on the next sync).
    status: persisted && persisted.status !== "superseded" ? persisted.status : "pending",
    slug: persisted?.slug,
  };
}

async function computeRoomSettlements(
  ctx: AppQueryCtx,
  tripId: GenericId<"trips">
): Promise<SettlementView[]> {
  const [participants, expenses, persistedRows, currency] = await Promise.all([
    loadNormalizedParticipants(ctx, tripId),
    ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("settlements").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    tripCurrencyOf(ctx, tripId),
  ]);

  const pairs = simplifyDebtsCents(computeMemberBalancesCents(participants, expenses));
  const names = new Map(participants.map((p) => [p.userId, p.name]));
  const persistedByKey = new Map(persistedRows.map((r) => [r.pairKey, r]));

  return pairs.map((pair) =>
    viewForPair(pair, names, currency, persistedByKey.get(pair.pairKey) ?? null)
  );
}

/** Output of `resolveSettlementForPay` (the `facie.to/pay` redirect input). */
export type SettlementPayResolution =
  | {
      provider: "revolut" | "wise" | "venmo" | "paypal";
      handle: string;
      amountCents: number;
      currency: string;
      tripTitle: string;
      creditorName: string;
    }
  | null;

/**
 * Room-scoped settlement view: recomputes pairs from the live ledger (shared cents math)
 * and merges persisted status / registry slug / confirmed amount by stable `pairKey`.
 */
export const getSettlements = appQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);
    return computeRoomSettlements(ctx, args.tripId);
  },
});

/**
 * Upserts the computed settlement pairs into the registry (any active member may call):
 * - new pair → `pending` + fresh slug;
 * - still-needed pair → amount refreshed, status/slug preserved (a `confirmed_received`
 *   pair keeps its status + `confirmedAmountCents`; amount drift never resets it);
 * - still-needed pair whose row was `superseded` → revived to `pending` (slug kept);
 * - stale `pending` pairs → `superseded` (kept for audit; `pending_confirmation` rows are
 *   never auto-superseded so a creditor can still confirm).
 */
export const syncSettlements = appMutation({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId, { requireActive: true });

    const [
      participants,
      expenses,
      persistedRows,
      currency,
    ] = await Promise.all([
      loadNormalizedParticipants(ctx, args.tripId),
      ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
      ctx.db
        .query("settlements")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect(),
      tripCurrencyOf(ctx, args.tripId),
    ]);

    const pairs = simplifyDebtsCents(computeMemberBalancesCents(participants, expenses));
    const names = new Map(participants.map((p) => [p.userId, p.name]));
    const persistedByKey = new Map(persistedRows.map((r) => [r.pairKey, r]));
    const computedKeys = new Set(pairs.map((p) => p.pairKey));
    const now = Date.now();

    const views: SettlementView[] = [];
    for (const pair of pairs) {
      const existing = persistedByKey.get(pair.pairKey);
      if (!existing) {
        const insertedId = await ctx.db.insert("settlements", {
          tripId: args.tripId,
          pairKey: pair.pairKey,
          fromUserId: pair.fromUserId,
          toUserId: pair.toUserId,
          amountCents: pair.amountCents,
          currency,
          status: "pending",
          slug: generateSettlementSlug(),
          updatedAt: now,
        });
        const row = await ctx.db.get(insertedId);
        if (row) views.push(viewForPair(pair, names, currency, row));
        continue;
      }

      const patch: Record<string, unknown> = {
        updatedAt: now,
      };
      // A transfer already marked paid keeps its quoted amount so the creditor confirms
      // exactly what the debtor was shown/paid.
      if (existing.status !== "pending_confirmation") {
        patch.amountCents = pair.amountCents;
      }
      if (existing.status === "superseded") {
        patch.status = "pending";
        patch.confirmedAmountCents = undefined;
      }
      await ctx.db.patch(existing._id, patch);
      const row = await ctx.db.get(existing._id);
      if (row) views.push(viewForPair(pair, names, currency, row));
    }

    for (const row of persistedRows) {
      if (!computedKeys.has(row.pairKey) && row.status === "pending") {
        await ctx.db.patch(row._id, { status: "superseded", updatedAt: now });
      }
    }

    return views;
  },
});

function formatSettlementChatNote(params: {
  nextStatus: "pending_confirmation" | "confirmed_received";
  fromName: string;
  toName: string;
  currency: string;
  amountFormatted: string;
}): string {
  const upperCurrency = params.currency.toUpperCase();
  const symbol =
    upperCurrency === "USD"
      ? "$"
      : upperCurrency === "GBP"
        ? "£"
        : upperCurrency === "EUR"
          ? "€"
          : `${upperCurrency} `;
  return params.nextStatus === "pending_confirmation"
    ? `${params.fromName} marked ${symbol}${params.amountFormatted} as paid to ${params.toName} — awaiting confirmation.`
    : `${params.toName} confirmed receipt of ${symbol}${params.amountFormatted} from ${params.fromName}. Balance cleared!`;
}

/**
 * Two-phase settlement state machine with server-side RBAC (forward-only):
 * - pending → pending_confirmation: debtor or organizer;
 * - pending_confirmation → confirmed_received: creditor or organizer (snapshots the amount).
 */
export const setSettlementStatus = appMutation({
  args: {
    tripId: v.id("trips"),
    pairKey: v.string(),
    nextStatus: v.union(v.literal("pending_confirmation"), v.literal("confirmed_received")),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });

    const row = await ctx.db
      .query("settlements")
      .withIndex("by_trip_pair", (q) =>
        q.eq("tripId", args.tripId).eq("pairKey", args.pairKey.slice(0, 256))
      )
      .first();
    if (!row) {
      throw new Error("Settlement not found for this trip.");
    }

    const allowed = validateSettlementTransition(
      row.status,
      args.nextStatus,
      userId,
      row.fromUserId,
      row.toUserId,
      membership.role === "organizer"
    );
    if (!allowed) {
      throw new Error(
        row.status === "superseded"
          ? "This settlement is no longer required by the ledger."
          : "Forbidden: only the debtor (or organizer) may mark this transfer as paid, and only the creditor (or organizer) may confirm receipt."
      );
    }

    const now = Date.now();
    await ctx.db.patch(row._id, {
      status: args.nextStatus,
      ...(args.nextStatus === "confirmed_received"
        ? { confirmedAmountCents: row.amountCents }
        : {}),
      updatedAt: now,
    });

    const participants = await loadNormalizedParticipants(ctx, args.tripId);
    const fromName =
      participants.find((p) => isSameUser(p.userId, row.fromUserId))?.name ?? row.fromUserId;
    const toName =
      participants.find((p) => isSameUser(p.userId, row.toUserId))?.name ?? row.toUserId;
    const amountFormatted = toEuros(row.amountCents).toFixed(2);
    const note = formatSettlementChatNote({
      nextStatus: args.nextStatus,
      fromName,
      toName,
      currency: row.currency,
      amountFormatted,
    });

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: note,
      cardType: "ledger_update",
      createdAt: now,
    });

    if (args.nextStatus === "confirmed_received") {
      const trip = await ctx.db.get(args.tripId);
      await ctx.runMutation(recordFunnelEventRef, {
        step: "settlement_done",
        tripId: args.tripId,
        tripSlug: trip?.inviteSlug,
        actorUserId: userId,
        detail: `${row.fromUserId}→${row.toUserId} ${amountFormatted}`,
      });
    }

    return {
      pairKey: row.pairKey,
      status: args.nextStatus,
      amountCents: row.amountCents,
      slug: row.slug,
    };
  },
});

/**
 * Public-by-design slug lookup for `facie.to/pay`: the creditor volunteered the handle
 * and the slug is ~126 bits of entropy. Served over HTTP strictly behind the shared
 * secret (fail-closed). Only `pending` / `pending_confirmation` resolve (a fully
 * superseded debt must not pay out); the handle is validated before returning.
 */
export const resolveSettlementForPay = appQuery({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const slug = args.slug.trim().slice(0, 64);
    if (!slug) return null;

    const row = await ctx.db
      .query("settlements")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
    if (!row) return null;
    if (row.status !== "pending" && row.status !== "pending_confirmation") return null;

    const [profile, trip, participants] = await Promise.all([
      ctx.db
        .query("user_profiles")
        .withIndex("by_user", (q) => q.eq("userId", row.toUserId))
        .first(),
      ctx.db.get(row.tripId),
      loadNormalizedParticipants(ctx, row.tripId),
    ]);

    const handle = profile?.paymentHandle ?? "";
    if (!SAFE_HANDLE_PATTERN.test(handle)) return null;

    return {
      provider: profile?.paymentProvider ?? "revolut",
      handle,
      amountCents: row.amountCents,
      currency: row.currency,
      tripTitle: trip?.title ?? "your trip",
      creditorName:
        participants.find((p) => isSameUser(p.userId, row.toUserId))?.name ?? row.toUserId,
    };
  },
});
