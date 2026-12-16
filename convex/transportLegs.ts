import { ConvexError, v } from "convex/values";
import { appMutation, assertOrganizerAccess, redactCardPanStrings } from "./auth";

const MAX_LEGS_PER_TRIP = 50;

function sanitizeRequiredLabel(raw: string, fieldName: string): string {
  const clean = redactCardPanStrings(raw.trim()).slice(0, 100);
  if (!clean) {
    throw new ConvexError(`${fieldName} cannot be empty.`);
  }
  return clean;
}

function sanitizeOptionalNote(raw: string | undefined, maxLen: number): string | undefined {
  if (raw === undefined) return undefined;
  return redactCardPanStrings(raw.trim()).slice(0, maxLen);
}

function validateDistanceKm(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 20000) {
    throw new ConvexError("Distance must be between 0 and 20,000 km.");
  }
  return Math.round(value * 10) / 10;
}

function validateDurationMinutes(value: number): number {
  if (!Number.isFinite(value) || value < 1 || value > 10080) {
    throw new ConvexError("Duration must be between 1 and 10,080 minutes.");
  }
  return Math.round(value);
}

export const addTransportLeg = appMutation({
  args: {
    tripId: v.id("trips"),
    fromLabel: v.string(),
    toLabel: v.string(),
    distanceKm: v.number(),
    durationMinutes: v.number(),
    routeNotes: v.optional(v.string()),
    tollOrParkingNote: v.optional(v.string()),
    dayNumber: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);

    const existing = await ctx.db
      .query("transport_legs")
      .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
      .collect();
    if (existing.length >= MAX_LEGS_PER_TRIP) {
      throw new ConvexError("Maximum number of route legs reached for this trip.");
    }

    const fromLabel = sanitizeRequiredLabel(args.fromLabel, "Origin");
    const toLabel = sanitizeRequiredLabel(args.toLabel, "Destination");
    const distanceKm = validateDistanceKm(args.distanceKm);
    const durationMinutes = validateDurationMinutes(args.durationMinutes);
    const maxOrder = existing.reduce((max, leg) => Math.max(max, leg.order), 0);

    return ctx.db.insert("transport_legs", {
      tripId: args.tripId,
      order: maxOrder + 1,
      dayNumber:
        typeof args.dayNumber === "number" && Number.isFinite(args.dayNumber) && args.dayNumber >= 1
          ? Math.round(args.dayNumber)
          : undefined,
      fromLabel,
      toLabel,
      distanceKm,
      durationMinutes,
      routeNotes: sanitizeOptionalNote(args.routeNotes, 240) ?? "",
      tollOrParkingNote: sanitizeOptionalNote(args.tollOrParkingNote, 160) ?? "",
    });
  },
});

export const updateTransportLeg = appMutation({
  args: {
    tripId: v.id("trips"),
    legId: v.id("transport_legs"),
    fromLabel: v.optional(v.string()),
    toLabel: v.optional(v.string()),
    distanceKm: v.optional(v.number()),
    durationMinutes: v.optional(v.number()),
    routeNotes: v.optional(v.string()),
    tollOrParkingNote: v.optional(v.string()),
    dayNumber: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);

    const existing = await ctx.db.get(args.legId);
    if (!existing || existing.tripId !== args.tripId) {
      throw new ConvexError("Route leg not found in this trip.");
    }

    const patch: Record<string, unknown> = {};
    if (args.fromLabel !== undefined) {
      patch.fromLabel = sanitizeRequiredLabel(args.fromLabel, "Origin");
    }
    if (args.toLabel !== undefined) {
      patch.toLabel = sanitizeRequiredLabel(args.toLabel, "Destination");
    }
    if (args.distanceKm !== undefined) {
      patch.distanceKm = validateDistanceKm(args.distanceKm);
    }
    if (args.durationMinutes !== undefined) {
      patch.durationMinutes = validateDurationMinutes(args.durationMinutes);
    }
    if (args.routeNotes !== undefined) {
      patch.routeNotes = sanitizeOptionalNote(args.routeNotes, 240) ?? "";
    }
    if (args.tollOrParkingNote !== undefined) {
      patch.tollOrParkingNote = sanitizeOptionalNote(args.tollOrParkingNote, 160) ?? "";
    }
    if (args.dayNumber !== undefined && Number.isFinite(args.dayNumber) && args.dayNumber >= 1) {
      patch.dayNumber = Math.round(args.dayNumber);
    }

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(args.legId, patch);
    }
    return args.legId;
  },
});

export const deleteTransportLeg = appMutation({
  args: {
    tripId: v.id("trips"),
    legId: v.id("transport_legs"),
  },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);

    const existing = await ctx.db.get(args.legId);
    if (!existing || existing.tripId !== args.tripId) {
      throw new ConvexError("Route leg not found in this trip.");
    }

    await ctx.db.delete(args.legId);

    const remaining = await ctx.db
      .query("transport_legs")
      .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
      .collect();
    const sorted = [...remaining].sort((a, b) => a.order - b.order);
    for (let idx = 0; idx < sorted.length; idx += 1) {
      const targetOrder = idx + 1;
      if (sorted[idx].order !== targetOrder) {
        await ctx.db.patch(sorted[idx]._id, { order: targetOrder });
      }
    }
    return args.legId;
  },
});
