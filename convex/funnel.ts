import { internalMutationGeneric, makeFunctionReference } from "convex/server";
import { v, type GenericId } from "convex/values";
import { appMutation, type AppMutationCtx } from "./auth";

export type FunnelStep =
  | "invite_opened"
  | "room_created"
  | "quiz_submitted"
  | "consensus_reached"
  | "booking_confirmed"
  | "settlement_done";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Per-step dedup windows so reactive re-fires (and retryable mutations) do not inflate KPIs:
 * `invite_opened` is re-queried by `useQuery` (1 h window); lifecycle steps are one-per-day.
 */
const DEDUP_WINDOWS_MS: Record<FunnelStep, number> = {
  invite_opened: 1 * HOUR_MS,
  room_created: 24 * HOUR_MS,
  quiz_submitted: 24 * HOUR_MS,
  consensus_reached: 24 * HOUR_MS,
  booking_confirmed: 24 * HOUR_MS,
  settlement_done: 24 * HOUR_MS,
};

export const recordFunnelEventRef = makeFunctionReference<
  "mutation",
  {
    step: FunnelStep;
    tripId: GenericId<"trips">;
    tripSlug?: string;
    actorUserId?: string;
    detail?: string;
  }
>("funnel:recordFunnelEvent");

/**
 * Internal (NOT client-callable) funnel event recorder with server-side dedup.
 * Records at most one event per step per trip per dedup window.
 */
export const recordFunnelEvent = internalMutationGeneric({
  args: {
    step: v.union(
      v.literal("invite_opened"),
      v.literal("room_created"),
      v.literal("quiz_submitted"),
      v.literal("consensus_reached"),
      v.literal("booking_confirmed"),
      v.literal("settlement_done")
    ),
    tripId: v.id("trips"),
    tripSlug: v.optional(v.string()),
    actorUserId: v.optional(v.string()),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const db = (ctx as unknown as AppMutationCtx).db;
    const windowMs = DEDUP_WINDOWS_MS[args.step];
    const now = Date.now();
    const recent = await db
      .query("funnel_events")
      .withIndex("by_step_trip", (q) => q.eq("step", args.step).eq("tripId", args.tripId))
      .order("desc")
      .take(10);
    const latest = recent[0];
    if (latest && latest.createdAt > now - windowMs) {
      return; // dedup: this step was already recorded for the trip within the window
    }

    await db.insert("funnel_events", {
      step: args.step,
      tripId: args.tripId,
      createdAt: now,
      tripSlug: args.tripSlug?.slice(0, 128),
      actorUserId: args.actorUserId ? args.actorUserId.slice(0, 128) : undefined,
      detail: args.detail ? args.detail.slice(0, 120) : undefined,
    });
  },
});

/**
 * Public mutation for the join page: records `invite_opened` (Acquisition KPI) with a
 * 1 h server-side dedup so `useQuery` refires or curious revisits do not inflate the count.
 */
export const trackInviteOpen = appMutation({
  args: { inviteSlug: v.string() },
  handler: async (ctx, args) => {
    const key = args.inviteSlug.trim().toLowerCase();
    if (!key) return;
    const trip =
      (await ctx.db
        .query("trips")
        .withIndex("by_short_code", (q) => q.eq("shortCode", key))
        .first()) ??
      (await ctx.db
        .query("trips")
        .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", key))
        .first());
    if (!trip) return;

    await ctx.runMutation(recordFunnelEventRef, {
      step: "invite_opened",
      tripId: trip._id,
      tripSlug: trip.inviteSlug,
    });
  },
});
