import { makeFunctionReference } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  appMutation,
  assertRoomAccess,
  isSameUser,
  normalizeUserId,
  redactCardPanStrings,
} from "./auth";
import {
  createDealId,
  detectPartnerFromUrl,
  isAllowedPartnerRedirect,
  sanitizeHttpUrl,
} from "./affiliateLinks";
import { recordFunnelEventRef } from "./funnel";

const upgradeAffiliateDealRef = makeFunctionReference<
  "action",
  { dealId: string; targetUrl: string; subId?: string },
  void
>("travelpayouts:upgradeAffiliateDealWithTravelpayouts");

const syncSettlementsRef = makeFunctionReference<"mutation", { tripId: string }, void>(
  "settlements:syncSettlements"
);

function parseDateMs(raw: string | undefined, fallbackMs: number): number {
  if (!raw) return fallbackMs;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? `${raw.trim()}T15:00:00Z` : raw.trim();
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

function clampOptionalInt(val: number | undefined, min: number, max: number): number | undefined {
  if (typeof val !== "number" || !Number.isFinite(val)) return undefined;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeAmenities(items: string[] | undefined): string[] | undefined {
  if (!items) return undefined;
  return items
    .map((a) => redactCardPanStrings(a.trim()).slice(0, 40))
    .filter(Boolean)
    .slice(0, 10);
}

function sanitizeBookingMetadata(
  raw: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (!raw) return undefined;
  const entries = Object.entries(raw)
    .map(([k, val]) => [k.trim().slice(0, 40), redactCardPanStrings(val.trim()).slice(0, 160)] as const)
    .filter(([k, val]) => Boolean(k) && Boolean(val))
    .slice(0, 16);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function applyTextPatchFields(
  patch: Record<string, unknown>,
  args: { title?: string; provider?: string; locationLabel?: string; propertyType?: string }
): void {
  if (args.title !== undefined) {
    const clean = redactCardPanStrings(args.title.trim()).slice(0, 140);
    if (!clean) throw new ConvexError("Title cannot be empty.");
    patch.title = clean;
  }
  if (args.provider !== undefined) {
    patch.provider = redactCardPanStrings(args.provider.trim()).slice(0, 64) || "Direct Site";
  }
  if (args.locationLabel !== undefined) {
    patch.locationLabel = redactCardPanStrings(args.locationLabel.trim()).slice(0, 120);
  }
  if (args.propertyType !== undefined) {
    patch.propertyType = args.propertyType.trim().slice(0, 48);
  }
}

function buildBookingPatch(args: {
  title?: string;
  provider?: string;
  locationLabel?: string;
  totalCost?: number;
  startDateIso?: string;
  endDateIso?: string;
  nights?: number;
  guestCapacity?: number;
  propertyType?: string;
  freeCancellationUntilIso?: string;
  currentStartAt: number;
  currentEndAt?: number;
}): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  applyTextPatchFields(patch, args);
  if (args.totalCost !== undefined) {
    if (!Number.isFinite(args.totalCost) || args.totalCost < 0 || args.totalCost > 500000) {
      throw new ConvexError("Total cost must be a valid non-negative number.");
    }
    patch.totalCost = Math.round(args.totalCost * 100) / 100;
  }
  if (args.startDateIso !== undefined) {
    patch.startAt = parseDateMs(args.startDateIso, args.currentStartAt);
  }
  if (args.endDateIso !== undefined) {
    patch.endAt = args.endDateIso
      ? parseDateMs(args.endDateIso, args.currentEndAt ?? args.currentStartAt)
      : undefined;
  }
  const nights = clampOptionalInt(args.nights, 1, 60);
  if (nights !== undefined) patch.nights = nights;
  const capacity = clampOptionalInt(args.guestCapacity, 1, 50);
  if (capacity !== undefined) patch.guestCapacity = capacity;
  if (args.freeCancellationUntilIso !== undefined) {
    patch.freeCancellationUntil = args.freeCancellationUntilIso
      ? parseDateMs(args.freeCancellationUntilIso, 0) || undefined
      : undefined;
  }
  return patch;
}

function clampOptionalRating(rating: number | undefined): number | undefined {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return undefined;
  return Math.max(0, Math.min(10, rating));
}

function buildInitialNotes(
  rawNote: string | undefined,
  userId: string,
  userName: string,
  now: number
) {
  const cleanNote = rawNote ? redactCardPanStrings(rawNote.trim()).slice(0, 280) : "";
  return cleanNote ? [{ id: `note_${now}`, userId, userName, text: cleanNote, createdAt: now }] : [];
}

function parseOptionalDateMs(iso: string | undefined): number | undefined {
  return iso ? parseDateMs(iso, 0) || undefined : undefined;
}

function resolveBookingDates(
  candidateWindows: Array<{ start: string; end: string; locked: boolean }>,
  startDateIso: string | undefined,
  endDateIso: string | undefined,
  now: number
): { startAt: number; endAt: number | undefined } {
  // Missing dates fall back to the trip's locked candidate window (the group's agreed
  // dates) before the legacy +14d guess — a silent wrong date must not survive re-hydration.
  const lockedWindow = candidateWindows.find((w) => w.locked) ?? candidateWindows[0];
  const windowStartMs = parseDateMs(lockedWindow?.start, NaN);
  const windowEndMs = parseDateMs(lockedWindow?.end, NaN);
  const hasWindowStart = Number.isFinite(windowStartMs);
  const hasWindowEnd = Number.isFinite(windowEndMs);
  const startAt = parseDateMs(startDateIso, hasWindowStart ? windowStartMs : now + 86400000 * 14);
  let endAt: number | undefined;
  if (endDateIso) {
    endAt = parseDateMs(endDateIso, hasWindowEnd ? windowEndMs : startAt + 86400000 * 4);
  } else if (hasWindowEnd && !startDateIso) {
    endAt = windowEndMs;
  }
  return { startAt, endAt };
}

function resolveBookingPayload(params: {
  tripId: import("convex/values").GenericId<"trips">;
  tripDefaultLocation: string;
  tripCurrency: string;
  userId: string;
  userName: string;
  now: number;
  candidateWindows: Array<{ start: string; end: string; locked: boolean }>;
  dealId?: string;
  safeExternalUrl?: string;
  detectedLabel: string;
  args: {
    category?:
      | "accommodation"
      | "flight"
      | "train"
      | "bus"
      | "vehicle"
      | "transfer"
      | "activity"
      | "dining";
    title: string;
    provider?: string;
    status?: "proposed" | "confirmed";
    startDateIso?: string;
    endDateIso?: string;
    locationLabel?: string;
    totalCost: number;
    currency: string;
    nights?: number;
    guestCapacity?: number;
    propertyType?: string;
    rating?: number;
    reviewCount?: number;
    imageUrl?: string;
    amenities?: string[];
    freeCancellationUntilIso?: string;
    sourceType?: "ai_search" | "manual_search" | "custom_link";
    note?: string;
    bookingRef?: string;
    pnr?: string;
    metadata?: Record<string, string>;
  };
}) {
  const { args, now } = params;
  const cleanTitle = redactCardPanStrings(args.title.trim()).slice(0, 140);
  const status = args.status ?? "proposed";
  const isConfirmed = status === "confirmed";
  const currency = args.currency.trim().toUpperCase().slice(0, 6) || params.tripCurrency;
  const { startAt, endAt } = resolveBookingDates(
    params.candidateWindows,
    args.startDateIso,
    args.endDateIso,
    now
  );
  const cleanRef = args.bookingRef
    ? redactCardPanStrings(args.bookingRef.trim()).slice(0, 48)
    : undefined;
  const cleanPnr = args.pnr
    ? redactCardPanStrings(args.pnr.trim()).slice(0, 32)
    : undefined;

  return {
    tripId: params.tripId,
    category: args.category ?? ("accommodation" as const),
    title: cleanTitle,
    provider: redactCardPanStrings(args.provider?.trim() || params.detectedLabel).slice(0, 64),
    bookingRef: cleanRef,
    pnr: cleanPnr,
    status,
    startAt,
    endAt,
    locationLabel: redactCardPanStrings(args.locationLabel?.trim() || params.tripDefaultLocation).slice(0, 120),
    totalCost: Math.round(args.totalCost * 100) / 100,
    currency,
    paidByUserId: isConfirmed ? params.userId : undefined,
    freeCancellationUntil: parseOptionalDateMs(args.freeCancellationUntilIso),
    affiliateDealId: params.dealId,
    qrCodeData: isConfirmed
      ? `FACIE-VOUCHER:${cleanRef || "CUSTOM"}:${cleanTitle.toUpperCase().slice(0, 16)}`
      : undefined,
    metadata: sanitizeBookingMetadata(args.metadata),
    sourceType: args.sourceType ?? ("custom_link" as const),
    externalUrl: params.safeExternalUrl,
    imageUrl: sanitizeHttpUrl(args.imageUrl),
    rating: clampOptionalRating(args.rating),
    reviewCount: clampOptionalInt(args.reviewCount, 0, 1000000),
    nights: clampOptionalInt(args.nights, 1, 60),
    guestCapacity: clampOptionalInt(args.guestCapacity, 1, 50),
    propertyType: args.propertyType?.trim().slice(0, 48),
    amenities: sanitizeAmenities(args.amenities),
    proposedByUserId: params.userId,
    proposedByName: params.userName,
    upvoterIds: isConfirmed ? [] : [params.userId],
    downvoterIds: [] as string[],
    notes: buildInitialNotes(args.note, params.userId, params.userName, now),
    priceCheckedAt: now,
    createdAt: now,
  };
}

/**
 * Saves an accommodation candidate (from AI search, Bookings search, or pasted URL like Airbnb)
 * onto the shared group shortlist (`status: "proposed"`), or directly as `"confirmed"`.
 */
export const saveStayOption = appMutation({
  args: {
    tripId: v.id("trips"),
    category: v.optional(
      v.union(
        v.literal("accommodation"),
        v.literal("flight"),
        v.literal("train"),
        v.literal("bus"),
        v.literal("vehicle"),
        v.literal("transfer"),
        v.literal("activity"),
        v.literal("dining")
      )
    ),
    title: v.string(),
    provider: v.optional(v.string()),
    status: v.optional(v.union(v.literal("proposed"), v.literal("confirmed"))),
    startDateIso: v.optional(v.string()),
    endDateIso: v.optional(v.string()),
    locationLabel: v.optional(v.string()),
    totalCost: v.number(),
    currency: v.string(),
    nights: v.optional(v.number()),
    guestCapacity: v.optional(v.number()),
    propertyType: v.optional(v.string()),
    rating: v.optional(v.number()),
    reviewCount: v.optional(v.number()),
    imageUrl: v.optional(v.string()),
    amenities: v.optional(v.array(v.string())),
    freeCancellationUntilIso: v.optional(v.string()),
    affiliateDealId: v.optional(v.string()),
    externalUrl: v.optional(v.string()),
    sourceType: v.optional(
      v.union(v.literal("ai_search"), v.literal("manual_search"), v.literal("custom_link"))
    ),
    note: v.optional(v.string()),
    bookingRef: v.optional(v.string()),
    pnr: v.optional(v.string()),
    metadata: v.optional(v.record(v.string(), v.string())),
    alsoLogExpense: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const cleanTitle = redactCardPanStrings(args.title.trim()).slice(0, 140);
    if (!cleanTitle) throw new ConvexError("Please provide a title for this option.");
    if (!Number.isFinite(args.totalCost) || args.totalCost < 0 || args.totalCost > 500000) {
      throw new ConvexError("Total cost must be a valid non-negative number.");
    }

    const now = Date.now();
    const safeExternalUrl = sanitizeHttpUrl(args.externalUrl);
    const detected = detectPartnerFromUrl(safeExternalUrl);

    let dealId = args.affiliateDealId?.trim() || undefined;
    if (!dealId && safeExternalUrl && isAllowedPartnerRedirect(safeExternalUrl)) {
      dealId = createDealId(detected.partner);
      const boundedTargetUrl = safeExternalUrl.slice(0, 1024);
      await ctx.db.insert("affiliate_deals", {
        dealId,
        tripId: args.tripId,
        tripSlug: trip.inviteSlug,
        partner: detected.partner,
        targetUrl: boundedTargetUrl,
        searchSummary: cleanTitle,
        createdAt: now,
        expiresAt: now + 90 * 86400000,
      });
      await ctx.scheduler.runAfter(0, upgradeAffiliateDealRef, {
        dealId,
        targetUrl: boundedTargetUrl,
        subId: trip.inviteSlug,
      });
    }

    const doc = resolveBookingPayload({
      tripId: args.tripId,
      tripDefaultLocation: trip.locationSummary || trip.confirmedDestination || "Destination",
      tripCurrency: trip.budgetRule.currency,
      userId,
      userName: membership.name,
      now,
      candidateWindows: trip.candidateWindows,
      dealId,
      safeExternalUrl,
      detectedLabel: detected.label,
      args,
    });
    const bookingId = await ctx.db.insert("bookings", doc);

    if (doc.status === "confirmed" && args.alsoLogExpense && doc.totalCost > 0) {
      const participants = await ctx.db
        .query("trip_participants")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect();
      const activeIds = Array.from(
        new Set(
          participants
            .filter((p) => p.leftAt === undefined)
            .map((p) => normalizeUserId(p.userId))
            .filter(Boolean)
        )
      );
      if (activeIds.length > 0) {
        const expenseId = await ctx.db.insert("expenses", {
          tripId: args.tripId,
          payerId: userId,
          amount: doc.totalCost,
          currency: doc.currency,
          fxRate: 1,
          description: doc.title,
          splitType: "equal",
          taggedParticipantIds: activeIds,
          status: "logged",
          incurredAt: now,
          createdAt: now,
        });
        await ctx.db.patch(bookingId, { linkedExpenseId: expenseId });
      }
    }

    return bookingId;
  },
});

/**
 * Updates a shortlisted or confirmed booking option.
 * RBAC: only the option proposer or trip organizer may edit.
 */
export const updateStayOption = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    title: v.optional(v.string()),
    provider: v.optional(v.string()),
    locationLabel: v.optional(v.string()),
    totalCost: v.optional(v.number()),
    startDateIso: v.optional(v.string()),
    endDateIso: v.optional(v.string()),
    nights: v.optional(v.number()),
    guestCapacity: v.optional(v.number()),
    propertyType: v.optional(v.string()),
    externalUrl: v.optional(v.string()),
    freeCancellationUntilIso: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, booking] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.bookingId),
    ]);
    if (!trip || !booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Booking option not found in this trip room.");
    }

    const canEdit =
      membership.role === "organizer" ||
      isSameUser(trip.organizerId, userId) ||
      isSameUser(booking.proposedByUserId, userId) ||
      isSameUser(booking.paidByUserId, userId);
    if (!canEdit) {
      throw new ConvexError("Only the option author or trip organizer can edit this stay.");
    }

    const patch = buildBookingPatch({
      title: args.title,
      provider: args.provider,
      locationLabel: args.locationLabel,
      totalCost: args.totalCost,
      startDateIso: args.startDateIso,
      endDateIso: args.endDateIso,
      nights: args.nights,
      guestCapacity: args.guestCapacity,
      propertyType: args.propertyType,
      freeCancellationUntilIso: args.freeCancellationUntilIso,
      currentStartAt: booking.startAt,
      currentEndAt: booking.endAt,
    });

    if (args.externalUrl !== undefined) {
      const safe = sanitizeHttpUrl(args.externalUrl);
      patch.externalUrl = safe;
      if (safe && isAllowedPartnerRedirect(safe)) {
        const detected = detectPartnerFromUrl(safe);
        const dealId = createDealId(detected.partner);
        const boundedTargetUrl = safe.slice(0, 1024);
        await ctx.db.insert("affiliate_deals", {
          dealId,
          tripId: args.tripId,
          tripSlug: trip.inviteSlug,
          bookingId: args.bookingId,
          partner: detected.partner,
          targetUrl: boundedTargetUrl,
          searchSummary: (patch.title as string | undefined) || booking.title,
          createdAt: Date.now(),
          expiresAt: Date.now() + 90 * 86400000,
        });
        await ctx.scheduler.runAfter(0, upgradeAffiliateDealRef, {
          dealId,
          targetUrl: boundedTargetUrl,
          subId: trip.inviteSlug,
        });
        patch.affiliateDealId = dealId;
      } else {
        patch.affiliateDealId = undefined;
      }
    }

    await ctx.db.patch(args.bookingId, patch);
  },
});

/**
 * Removes a proposed shortlist option (or cancels a confirmed booking if organizer).
 * RBAC: author or organizer only.
 */
export const removeStayOption = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, booking] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.bookingId),
    ]);
    if (!trip || !booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Booking option not found in this trip room.");
    }

    const isOrg = membership.role === "organizer" || isSameUser(trip.organizerId, userId);
    const isAuthor = isSameUser(booking.proposedByUserId, userId);
    if (!isOrg && !isAuthor) {
      throw new ConvexError("Only the option author or trip organizer can remove this option.");
    }
    if (booking.status === "confirmed" && !isOrg) {
      throw new ConvexError("Only the trip organizer can remove a confirmed reservation.");
    }

    await ctx.db.delete(args.bookingId);
  },
});

/**
 * Toggles an upvote or downvote on a shortlisted stay option.
 */
export const voteStayOption = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    vote: v.union(v.literal("up"), v.literal("down"), v.literal("clear")),
  },
  handler: async (ctx, args) => {
    const { userId } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    const booking = await ctx.db.get(args.bookingId);
    if (!booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Shortlist option not found.");
    }
    if (booking.status !== "proposed") {
      throw new ConvexError("Voting is only open on shortlisted options.");
    }

    const prevUp = booking.upvoterIds ?? [];
    const prevDown = booking.downvoterIds ?? [];
    const alreadyUp = prevUp.some((id) => isSameUser(id, userId));
    const alreadyDown = prevDown.some((id) => isSameUser(id, userId));

    const nextUp = prevUp.filter((id) => !isSameUser(id, userId));
    const nextDown = prevDown.filter((id) => !isSameUser(id, userId));

    if (args.vote === "up" && !alreadyUp) {
      nextUp.push(userId);
    } else if (args.vote === "down" && !alreadyDown) {
      nextDown.push(userId);
    }

    await ctx.db.patch(args.bookingId, {
      upvoterIds: nextUp,
      downvoterIds: nextDown,
    });
  },
});

/**
 * Adds a short collaborative review note to a shortlisted stay (PAN-redacted).
 */
export const addStayNote = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const booking = await ctx.db.get(args.bookingId);
    if (!booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Shortlist option not found.");
    }
    const clean = redactCardPanStrings(args.text.trim()).slice(0, 280);
    if (!clean) {
      throw new ConvexError("Note cannot be empty.");
    }
    const now = Date.now();
    const existing = booking.notes ?? [];
    await ctx.db.patch(args.bookingId, {
      notes: [
        ...existing.slice(-24),
        {
          id: `note_${now}_${Math.random().toString(36).slice(2, 6)}`,
          userId,
          userName: membership.name,
          text: clean,
          createdAt: now,
        },
      ],
    });
  },
});

/**
 * Deletes a review note from a shortlisted stay (author or organizer).
 */
export const deleteStayNote = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    noteId: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, booking] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.bookingId),
    ]);
    if (!trip || !booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Shortlist option not found.");
    }
    const existing = booking.notes ?? [];
    const target = existing.find((n) => n.id === args.noteId);
    if (!target) return;
    const canDelete =
      isSameUser(target.userId, userId) ||
      membership.role === "organizer" ||
      isSameUser(trip.organizerId, userId);
    if (!canDelete) {
      throw new ConvexError("Only the note author or trip organizer can delete this note.");
    }
    await ctx.db.patch(args.bookingId, {
      notes: existing.filter((n) => n.id !== args.noteId),
    });
  },
});

function resolveConfirmDetails(
  booking: { totalCost: number; bookingRef?: string; freeCancellationUntil?: number },
  args: { bookingRef?: string; finalTotalCost?: number; freeCancellationUntilIso?: string }
) {
  const hasValidFinal =
    args.finalTotalCost !== undefined &&
    Number.isFinite(args.finalTotalCost) &&
    args.finalTotalCost >= 0;
  const totalCost = hasValidFinal
    ? Math.round((args.finalTotalCost as number) * 100) / 100
    : booking.totalCost;
  const cleanRef =
    redactCardPanStrings(args.bookingRef?.trim() || "").slice(0, 48) ||
    booking.bookingRef ||
    `#FAC-${Math.floor(1000 + Math.random() * 9000)}`;
  const freeCancelMs = args.freeCancellationUntilIso
    ? parseDateMs(args.freeCancellationUntilIso, 0) || undefined
    : booking.freeCancellationUntil;
  return { totalCost, cleanRef, freeCancelMs };
}

/**
 * Promotes a shortlisted option to a confirmed reservation, records confirmation details,
 * optionally logs a shared expense in the ledger, and posts a concise room update.
 */
export const confirmStayBooking = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    bookingRef: v.optional(v.string()),
    finalTotalCost: v.optional(v.number()),
    freeCancellationUntilIso: v.optional(v.string()),
    alsoLogExpense: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const booking = await ctx.db.get(args.bookingId);
    if (!booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Shortlist option not found.");
    }
    if (booking.status === "confirmed") {
      return;
    }

    const { totalCost, cleanRef, freeCancelMs } = resolveConfirmDetails(booking, args);

    const now = Date.now();
    let linkedExpenseId = booking.linkedExpenseId;

    if (args.alsoLogExpense && totalCost > 0 && !linkedExpenseId) {
      const participants = await ctx.db
        .query("trip_participants")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect();
      const activeIds = Array.from(
        new Set(
          participants
            .filter((p) => p.leftAt === undefined)
            .map((p) => normalizeUserId(p.userId))
            .filter(Boolean)
        )
      );
      if (activeIds.length > 0) {
        linkedExpenseId = await ctx.db.insert("expenses", {
          tripId: args.tripId,
          payerId: userId,
          amount: totalCost,
          currency: booking.currency,
          fxRate: 1,
          description: booking.title,
          splitType: "equal",
          taggedParticipantIds: activeIds,
          status: "logged",
          incurredAt: now,
          createdAt: now,
        });
      }
    }

    await ctx.db.patch(args.bookingId, {
      status: "confirmed",
      bookingRef: cleanRef,
      totalCost,
      paidByUserId: userId,
      freeCancellationUntil: freeCancelMs,
      linkedExpenseId,
      qrCodeData: `FACIE-VOUCHER:${cleanRef}:${booking.title.toUpperCase().slice(0, 16)}`,
    });

    // Event-based lifecycle promotion: confirming a stay marks pre-trip rooms as "booked".
    if (booking.category === "accommodation") {
      const tripRow = await ctx.db.get(args.tripId);
      if (
        tripRow &&
        (tripRow.status === "draft_setup" ||
          tripRow.status === "onboarding" ||
          tripRow.status === "consensus_reached" ||
          tripRow.status === "planning")
      ) {
        await ctx.db.patch(args.tripId, { status: "booked" });
      }
    }

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} confirmed "${booking.title}" (${cleanRef}) for ${booking.currency} ${totalCost.toFixed(2)}.${
        args.alsoLogExpense && totalCost > 0 ? " Shared expense logged to Ledger." : ""
      }`,
      cardType: "ledger_update",
      createdAt: now,
    });

    // Funnel: Monetization KPI counts trips with ≥1 AFFILIATE booking — direct/manual
    // confirms are intentionally not recorded here.
    if (booking.affiliateDealId) {
      const trip = await ctx.db.get(args.tripId);
      await ctx.runMutation(recordFunnelEventRef, {
        step: "booking_confirmed",
        tripId: args.tripId,
        tripSlug: trip?.inviteSlug,
        actorUserId: userId,
        detail: booking.affiliateDealId.slice(0, 128),
      });
    }
  },
});

/** Shared edit permission for a reservation of ANY status: organizer, proposer, or payer. */
function assertBookingEditor(
  ctx: Parameters<typeof assertRoomAccess>[0],
  trip: {
    organizerId: string;
  },
  booking: {
    proposedByUserId?: string;
    paidByUserId?: string;
  },
  userId: string,
  membership: { role: string }
) {
  const allowed =
    membership.role === "organizer" ||
    isSameUser(trip.organizerId, userId) ||
    (booking.proposedByUserId !== undefined && isSameUser(booking.proposedByUserId, userId)) ||
    (booking.paidByUserId !== undefined && isSameUser(booking.paidByUserId, userId));
  if (!allowed) {
    throw new ConvexError(
      "Only the organizer, the person who added it, or the payer can change this reservation."
    );
  }
}

type BookingUpdateArgs = {
  title?: string;
  provider?: string;
  bookingRef?: string;
  pnr?: string;
  totalCost?: number;
  startDateIso?: string;
  endDateIso?: string;
  locationLabel?: string;
  freeCancellationUntilIso?: string;
  metadata?: Record<string, string>;
};

function buildBookingTextPatch(args: BookingUpdateArgs): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (args.title !== undefined) {
    const clean = redactCardPanStrings(args.title.trim()).slice(0, 140);
    if (!clean) throw new ConvexError("Title cannot be empty.");
    patch.title = clean;
  }
  const optionalText: Array<[string | undefined, string, number]> = [
    [args.provider, "provider", 64],
    [args.bookingRef, "bookingRef", 48],
    [args.pnr, "pnr", 32],
    [args.locationLabel, "locationLabel", 160],
  ];
  for (const [raw, key, max] of optionalText) {
    if (raw === undefined) continue;
    const clean = redactCardPanStrings(raw.trim()).slice(0, max);
    if (clean) patch[key] = clean;
  }
  return patch;
}

function buildBookingUpdatePatch(
  args: BookingUpdateArgs,
  booking: { totalCost: number; startAt: number; endAt?: number; bookingRef?: string; title: string }
): { patch: Record<string, unknown>; costChanged: boolean } {
  const patch = buildBookingTextPatch(args);
  let costChanged = false;
  if (args.totalCost !== undefined) {
    if (!Number.isFinite(args.totalCost) || args.totalCost < 0 || args.totalCost > 500000) {
      throw new ConvexError("Total cost must be a valid non-negative number.");
    }
    const rounded = Math.round(args.totalCost * 100) / 100;
    patch.totalCost = rounded;
    costChanged = rounded !== booking.totalCost;
  }
  if (args.startDateIso !== undefined) {
    patch.startAt = parseDateMs(args.startDateIso, booking.startAt);
  }
  if (args.endDateIso !== undefined) {
    patch.endAt = args.endDateIso
      ? parseDateMs(args.endDateIso, booking.endAt ?? booking.startAt)
      : undefined;
  }
  if (args.freeCancellationUntilIso !== undefined) {
    patch.freeCancellationUntil = parseOptionalDateMs(args.freeCancellationUntilIso);
  }
  if (args.metadata !== undefined) {
    patch.metadata = sanitizeBookingMetadata(args.metadata);
  }
  if ((patch.title || patch.bookingRef) && booking.bookingRef) {
    patch.qrCodeData = `FACIE-VOUCHER:${(patch.bookingRef as string | undefined) || booking.bookingRef}:${String(
      (patch.title as string | undefined) || booking.title
    ).toUpperCase().slice(0, 16)}`;
  }
  return { patch, costChanged };
}

/**
 * Updates a reservation of any status (dates, cost, ref, …). Cost changes also patch the
 * linked ledger row and refresh the settlement registry so balances never drift.
 * RBAC: organizer, proposer, or payer. (The shortlist stay-editor path keeps using
 * `updateStayOption`, which additionally handles stay-specific fields.)
 */
export const updateBooking = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
    title: v.optional(v.string()),
    provider: v.optional(v.string()),
    bookingRef: v.optional(v.string()),
    pnr: v.optional(v.string()),
    totalCost: v.optional(v.number()),
    startDateIso: v.optional(v.string()),
    endDateIso: v.optional(v.string()),
    locationLabel: v.optional(v.string()),
    freeCancellationUntilIso: v.optional(v.string()),
    metadata: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, booking] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.bookingId),
    ]);
    if (!trip || !booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Reservation not found in this trip room.");
    }
    if (booking.status === "cancelled") {
      throw new ConvexError("This reservation is already cancelled.");
    }
    assertBookingEditor(ctx, trip, booking, userId, membership);

    const { patch, costChanged } = buildBookingUpdatePatch(args, booking);
    if (Object.keys(patch).length === 0) {
      throw new ConvexError("Nothing to update.");
    }

    await ctx.db.patch(args.bookingId, patch);

    // Cost edits follow the linked ledger row (the settlement registry is derived from it).
    if (costChanged && booking.linkedExpenseId) {
      const linked = await ctx.db.get(booking.linkedExpenseId);
      if (linked && linked.status === "logged" && linked.currency === booking.currency) {
        await ctx.db.patch(booking.linkedExpenseId, {
          amount: patch.totalCost as number,
        });
        await ctx.runMutation(syncSettlementsRef, { tripId: args.tripId });
      }
    }

    const newTitle = (patch.title as string | undefined) || booking.title;
    const newRef = (patch.bookingRef as string | undefined) || booking.bookingRef || "";
    const costLine = costChanged
      ? ` · ${booking.currency} ${(patch.totalCost as number).toFixed(2)} — ledger & splits recalculated`
      : "";
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} updated the reservation “${newTitle}”${newRef ? ` (${newRef})` : ""}${costLine}.`,
      cardType: "ledger_update",
      createdAt: Date.now(),
    });

    return true;
  },
});

/**
 * Cancels a reservation (soft delete: row kept for audit, disappears from the Booked tab
 * and shortlist via their status filters). The linked ledger row is intentionally
 * untouched — money actually spent is a ledger fact; correcting it is the expense path.
 * RBAC: organizer, proposer, or payer.
 */
export const cancelBooking = appMutation({
  args: {
    tripId: v.id("trips"),
    bookingId: v.id("bookings"),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, booking] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.bookingId),
    ]);
    if (!trip || !booking || booking.tripId !== args.tripId) {
      throw new ConvexError("Reservation not found in this trip room.");
    }
    if (booking.status === "cancelled") {
      throw new ConvexError("This reservation is already cancelled.");
    }
    assertBookingEditor(ctx, trip, booking, userId, membership);

    await ctx.db.patch(args.bookingId, { status: "cancelled" });
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} cancelled the reservation “${booking.title}” (${booking.bookingRef || "n/a"}). Removed from the plan — any ledger entry is untouched.`,
      cardType: "ledger_update",
      createdAt: Date.now(),
    });

    return true;
  },
});
