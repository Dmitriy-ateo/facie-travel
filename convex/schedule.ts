import { makeFunctionReference } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { GenericId } from "convex/values";
import { appMutation, assertRoomAccess, isSameUser, redactCardPanStrings, type AppMutationCtx } from "./auth";
import {
  createDealId,
  detectPartnerFromUrl,
  isAllowedPartnerRedirect,
  sanitizeHttpUrl,
} from "./affiliateLinks";

const upgradeAffiliateDealRef = makeFunctionReference<
  "action",
  { dealId: string; targetUrl: string; subId?: string },
  void
>("travelpayouts:upgradeAffiliateDealWithTravelpayouts");

const slotValidator = v.union(
  v.literal("morning"),
  v.literal("afternoon"),
  v.literal("evening"),
  v.literal("unscheduled")
);

const categoryValidator = v.union(
  v.literal("food"),
  v.literal("sightseeing"),
  v.literal("activity"),
  v.literal("transport"),
  v.literal("stay"),
  v.literal("downtime")
);

type SlotType = "morning" | "afternoon" | "evening" | "unscheduled";
type CategoryType = "food" | "sightseeing" | "activity" | "transport" | "stay" | "downtime";

interface StoredActivity {
  id?: string;
  time: string;
  slot?: SlotType;
  category?: CategoryType;
  status?: "proposed" | "locked";
  title: string;
  description: string;
  location: string;
  estimatedCostPerPerson?: number;
  externalUrl?: string;
  createdByUserId?: string;
  createdByName?: string;
  upvoterIds?: string[];
  verifiedAt: number;
  freshnessStatus: "verified" | "unverified";
  bookingDealId?: string;
}

interface StoredDay {
  day: number;
  dateLabel: string;
  isoDate?: string;
  title: string;
  status: "locked" | "voting" | "tickets_held";
  statusBadge: string;
  locationTag: string;
  imageUrl?: string;
  activities: StoredActivity[];
}

const SLOT_TIMES: Record<SlotType, string> = {
  morning: "09:30",
  afternoon: "14:00",
  evening: "19:30",
  unscheduled: "Flexible",
};

function addDaysIso(isoDate: string, offset: number): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offset));
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

function formatUtcDayLabel(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function parseTimeMinutes(timeStr: string | undefined): number | null {
  if (!timeStr) return null;
  const m = timeStr.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const mins = Math.min(59, Math.max(0, Number(m[2])));
  const mer = m[3]?.toUpperCase();
  if (mer === "PM" && hour < 12) hour += 12;
  if (mer === "AM" && hour === 12) hour = 0;
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return null;
  return hour * 60 + mins;
}

function inferSlot(activity: Pick<StoredActivity, "slot" | "time">): SlotType {
  const mins = parseTimeMinutes(activity.time);
  if (mins !== null) {
    if (mins < 12 * 60) return "morning";
    if (mins < 17 * 60) return "afternoon";
    return "evening";
  }
  const lower = activity.time.toLowerCase();
  if (lower.includes("morning")) return "morning";
  if (lower.includes("afternoon")) return "afternoon";
  if (lower.includes("evening") || lower.includes("night")) return "evening";
  if (activity.slot) return activity.slot;
  return "unscheduled";
}

function sortStoredActivitiesByTime(activities: readonly StoredActivity[]): StoredActivity[] {
  return activities
    .map((item, idx) => ({ item, idx, mins: parseTimeMinutes(item.time) }))
    .sort((a, b) => {
      if (a.mins !== null && b.mins !== null) {
        return a.mins !== b.mins ? a.mins - b.mins : a.idx - b.idx;
      }
      if (a.mins !== null) return -1;
      if (b.mins !== null) return 1;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

function findSwapIndex(
  activities: StoredActivity[],
  dayNum: number,
  index: number,
  direction: "up" | "down"
): number {
  const step = direction === "up" ? -1 : 1;
  if (dayNum <= 0) {
    const next = index + step;
    return next >= 0 && next < activities.length ? next : -1;
  }
  const targetMins = parseTimeMinutes(activities[index].time);
  const candidate = index + step;
  if (candidate < 0 || candidate >= activities.length) return -1;
  return parseTimeMinutes(activities[candidate].time) === targetMins ? candidate : -1;
}

function resolveStartIso(trip: {
  confirmedDateRange?: { start: string; end: string };
  candidateWindows: Array<{ start: string; end: string; locked: boolean }>;
  itinerary?: StoredDay[];
}): string | undefined {
  if (trip.confirmedDateRange?.start && /^\d{4}-\d{2}-\d{2}$/.test(trip.confirmedDateRange.start)) {
    return trip.confirmedDateRange.start;
  }
  const locked = trip.candidateWindows.find((w) => w.locked) ?? trip.candidateWindows[0];
  if (locked?.start && /^\d{4}-\d{2}-\d{2}$/.test(locked.start)) return locked.start;
  const existing = (trip.itinerary ?? []).find((d) => d.day >= 1 && d.isoDate);
  return existing?.isoDate;
}

function resolveDayCount(trip: {
  confirmedDateRange?: { start: string; end: string };
  candidateWindows: Array<{ start: string; end: string; locked: boolean }>;
  itinerary?: StoredDay[];
}): number {
  const maxExisting = (trip.itinerary ?? []).reduce((m, d) => Math.max(m, d.day), 0);
  const range =
    trip.confirmedDateRange?.start && trip.confirmedDateRange?.end
      ? trip.confirmedDateRange
      : trip.candidateWindows.find((x) => x.locked) ?? trip.candidateWindows[0];
  let spanDays = 1;
  if (range?.start && range?.end) {
    const startMs = Date.parse(`${range.start}T00:00:00Z`);
    const endMs = Date.parse(`${range.end}T00:00:00Z`);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      spanDays = Math.round((endMs - startMs) / 86400000) + 1;
    }
  }
  return Math.max(1, Math.min(14, Math.max(spanDays, maxExisting)));
}

function buildDayRecord(
  dayNum: number,
  startIso: string | undefined,
  defaultLoc: string
): StoredDay {
  if (dayNum <= 0) {
    return {
      day: 0,
      dateLabel: "Flexible Backlog",
      isoDate: "",
      title: "Unscheduled Ideas",
      status: "voting",
      statusBadge: "Ideas",
      locationTag: defaultLoc,
      activities: [],
    };
  }
  const isoDate = startIso ? addDaysIso(startIso, dayNum - 1) : undefined;
  return {
    day: dayNum,
    dateLabel: isoDate ? formatUtcDayLabel(isoDate) : `Day ${dayNum}`,
    isoDate,
    title: dayNum === 1 ? `Arrival & ${defaultLoc}` : `Day ${dayNum} in ${defaultLoc}`,
    status: "voting",
    statusBadge: "Open Planning",
    locationTag: defaultLoc,
    activities: [],
  };
}

function normalizeDaysWithIds(trip: {
  locationSummary?: string;
  confirmedDestination?: string;
  confirmedDateRange?: { start: string; end: string };
  candidateWindows: Array<{ start: string; end: string; locked: boolean }>;
  itinerary?: StoredDay[];
}): Map<number, StoredDay> {
  const defaultLoc = trip.locationSummary || trip.confirmedDestination || "Destination";
  const startIso = resolveStartIso(trip);
  const totalDays = resolveDayCount(trip);
  const map = new Map<number, StoredDay>();

  for (let d = 0; d <= totalDays; d += 1) {
    map.set(d, buildDayRecord(d, startIso, defaultLoc));
  }

  for (const row of trip.itinerary ?? []) {
    const base = map.get(row.day) ?? buildDayRecord(row.day, startIso, defaultLoc);
    const normalizedActs = row.activities.map((act, idx) => ({
      ...act,
      id: act.id || `day_${row.day}_act_${idx}`,
    }));
    map.set(row.day, {
      ...base,
      ...row,
      isoDate: row.isoDate || base.isoDate,
      activities: normalizedActs,
    });
  }
  return map;
}

function toSortedItinerary(map: Map<number, StoredDay>): StoredDay[] {
  return Array.from(map.values())
    .filter((d) => d.day >= 1 || d.activities.length > 0)
    .map((d) =>
      d.day > 0 ? { ...d, activities: sortStoredActivitiesByTime(d.activities) } : d
    )
    .sort((a, b) => a.day - b.day);
}

async function maybeCreateAffiliateDeal(
  ctx: AppMutationCtx,
  params: {
    tripId: GenericId<"trips">;
    tripSlug: string;
    rawUrl: string | undefined;
    summaryTitle: string;
    now: number;
  }
): Promise<{ safeExternalUrl?: string; bookingDealId?: string }> {
  const safeExternalUrl = sanitizeHttpUrl(params.rawUrl);
  if (!safeExternalUrl || !isAllowedPartnerRedirect(safeExternalUrl)) {
    return { safeExternalUrl };
  }
  const detected = detectPartnerFromUrl(safeExternalUrl);
  const dealId = createDealId(detected.partner);
  const boundedUrl = safeExternalUrl.slice(0, 1024);

  await ctx.db.insert("affiliate_deals", {
    dealId,
    tripId: params.tripId,
    tripSlug: params.tripSlug,
    partner: detected.partner,
    targetUrl: boundedUrl,
    searchSummary: params.summaryTitle,
    createdAt: params.now,
    expiresAt: params.now + 90 * 86400000,
  });
  await ctx.scheduler.runAfter(0, upgradeAffiliateDealRef, {
    dealId,
    targetUrl: boundedUrl,
    subId: params.tripSlug,
  });

  return { safeExternalUrl, bookingDealId: dealId };
}

function sanitizeCost(raw: number | null | undefined): number | undefined {
  if (raw === null || typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  if (raw < 0 || raw > 100000) {
    throw new ConvexError("Estimated cost per person must be between 0 and 100,000.");
  }
  return Math.round(raw * 100) / 100;
}

export const addActivity = appMutation({
  args: {
    tripId: v.id("trips"),
    id: v.optional(v.string()),
    day: v.number(),
    slot: v.optional(slotValidator),
    time: v.optional(v.string()),
    category: categoryValidator,
    title: v.string(),
    description: v.optional(v.string()),
    location: v.optional(v.string()),
    estimatedCostPerPerson: v.optional(v.number()),
    externalUrl: v.optional(v.string()),
    bookingDealId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const cleanTitle = redactCardPanStrings(args.title.trim()).slice(0, 140);
    if (!cleanTitle) throw new ConvexError("Please enter a stop title.");

    const now = Date.now();
    const daysMap = normalizeDaysWithIds(trip);
    const dayNum = daysMap.has(args.day) ? args.day : 1;
    const targetDay = daysMap.get(dayNum);
    if (!targetDay) throw new ConvexError("Invalid target day.");

    const dealResult = args.bookingDealId
      ? { safeExternalUrl: sanitizeHttpUrl(args.externalUrl), bookingDealId: args.bookingDealId }
      : await maybeCreateAffiliateDeal(ctx, {
          tripId: args.tripId,
          tripSlug: trip.inviteSlug,
          rawUrl: args.externalUrl,
          summaryTitle: cleanTitle,
          now,
        });

    const cleanTime = args.time?.trim()
      ? redactCardPanStrings(args.time.trim()).slice(0, 24)
      : args.slot
        ? SLOT_TIMES[args.slot]
        : "Anytime";
    const derivedSlot: SlotType =
      dayNum === 0 ? "unscheduled" : inferSlot({ slot: args.slot, time: cleanTime });

    const newActivity: StoredActivity = {
      id: args.id?.trim().slice(0, 64) || `act_${now}_${Math.floor(Math.random() * 1000)}`,
      time: cleanTime,
      slot: derivedSlot,
      category: args.category,
      status: "proposed",
      title: cleanTitle,
      description: redactCardPanStrings((args.description ?? "").trim()).slice(0, 400),
      location: redactCardPanStrings((args.location ?? "").trim()).slice(0, 140),
      estimatedCostPerPerson: sanitizeCost(args.estimatedCostPerPerson),
      externalUrl: dealResult.safeExternalUrl,
      bookingDealId: dealResult.bookingDealId,
      createdByUserId: userId,
      createdByName: membership.name,
      upvoterIds: [userId],
      verifiedAt: now,
      freshnessStatus: "unverified",
    };

    daysMap.set(dayNum, {
      ...targetDay,
      activities: [...targetDay.activities, newActivity],
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
    return newActivity.id;
  },
});

function buildPatchedActivity(
  existing: StoredActivity,
  targetDayNum: number,
  args: {
    slot?: SlotType;
    time?: string;
    category?: CategoryType;
    title?: string;
    description?: string;
    location?: string;
    estimatedCostPerPerson?: number | null;
  },
  urlUpdate: { safeExternalUrl?: string; bookingDealId?: string }
): StoredActivity {
  const nextTitle =
    args.title !== undefined
      ? redactCardPanStrings(args.title.trim()).slice(0, 140)
      : existing.title;
  const resolvedTime =
    args.time !== undefined
      ? redactCardPanStrings(args.time.trim()).slice(0, 24) || "Anytime"
      : existing.time;
  const nextSlot: SlotType =
    targetDayNum === 0 ? "unscheduled" : inferSlot({ slot: args.slot, time: resolvedTime });

  return {
    ...existing,
    slot: nextSlot,
    time: resolvedTime,
    category: args.category ?? existing.category,
    title: nextTitle,
    description:
      args.description !== undefined
        ? redactCardPanStrings(args.description.trim()).slice(0, 400)
        : existing.description,
    location:
      args.location !== undefined
        ? redactCardPanStrings(args.location.trim()).slice(0, 140)
        : existing.location,
    estimatedCostPerPerson:
      args.estimatedCostPerPerson !== undefined
        ? sanitizeCost(args.estimatedCostPerPerson)
        : existing.estimatedCostPerPerson,
    externalUrl: urlUpdate.safeExternalUrl,
    bookingDealId: urlUpdate.bookingDealId,
  };
}

export const updateActivity = appMutation({
  args: {
    tripId: v.id("trips"),
    day: v.number(),
    activityId: v.string(),
    targetDay: v.optional(v.number()),
    slot: v.optional(slotValidator),
    time: v.optional(v.string()),
    category: v.optional(categoryValidator),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    location: v.optional(v.string()),
    estimatedCostPerPerson: v.optional(v.union(v.number(), v.null())),
    externalUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const sourceDay = daysMap.get(args.day);
    if (!sourceDay) throw new ConvexError("Schedule day not found.");

    const existing = sourceDay.activities.find((a) => a.id === args.activityId);
    if (!existing) throw new ConvexError("Schedule item not found.");

    const isOrganizer = membership.role === "organizer";
    if (!isOrganizer && !isSameUser(existing.createdByUserId, userId)) {
      throw new ConvexError("Only the organizer or item creator can edit this stop.");
    }

    const nextTitle =
      args.title !== undefined ? redactCardPanStrings(args.title.trim()).slice(0, 140) : existing.title;
    if (!nextTitle) throw new ConvexError("Title cannot be empty.");

    const urlUpdate =
      args.externalUrl !== undefined && args.externalUrl !== existing.externalUrl
        ? await maybeCreateAffiliateDeal(ctx, {
            tripId: args.tripId,
            tripSlug: trip.inviteSlug,
            rawUrl: args.externalUrl,
            summaryTitle: nextTitle,
            now: Date.now(),
          })
        : { safeExternalUrl: existing.externalUrl, bookingDealId: existing.bookingDealId };

    const destDayNum =
      args.targetDay !== undefined && daysMap.has(args.targetDay) ? args.targetDay : args.day;
    const updated = buildPatchedActivity(existing, destDayNum, args, urlUpdate);

    if (destDayNum === args.day) {
      daysMap.set(args.day, {
        ...sourceDay,
        activities: sourceDay.activities.map((a) => (a.id === args.activityId ? updated : a)),
      });
    } else {
      const destDay = daysMap.get(destDayNum);
      if (!destDay) throw new ConvexError("Destination day not found.");
      daysMap.set(args.day, {
        ...sourceDay,
        activities: sourceDay.activities.filter((a) => a.id !== args.activityId),
      });
      daysMap.set(destDayNum, {
        ...destDay,
        activities: [...destDay.activities, updated],
      });
    }

    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});

export const removeActivity = appMutation({
  args: {
    tripId: v.id("trips"),
    day: v.number(),
    activityId: v.string(),
  },
  handler: async (ctx, args) => {
    const { membership } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    if (membership.role !== "organizer") {
      throw new ConvexError("Only the trip organizer can remove schedule stops.");
    }
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const targetDay = daysMap.get(args.day);
    if (!targetDay) return;

    daysMap.set(args.day, {
      ...targetDay,
      activities: targetDay.activities.filter((a) => a.id !== args.activityId),
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});

export const moveActivity = appMutation({
  args: {
    tripId: v.id("trips"),
    fromDay: v.number(),
    toDay: v.number(),
    activityId: v.string(),
    direction: v.optional(v.union(v.literal("up"), v.literal("down"))),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const sourceDay = daysMap.get(args.fromDay);
    if (!sourceDay) throw new ConvexError("Source day not found.");

    const baseList =
      args.fromDay > 0 ? sortStoredActivitiesByTime(sourceDay.activities) : sourceDay.activities;
    const index = baseList.findIndex((a) => a.id === args.activityId);
    if (index === -1) throw new ConvexError("Schedule item not found.");

    const target = baseList[index];
    if (membership.role !== "organizer" && !isSameUser(target.createdByUserId, userId)) {
      throw new ConvexError("Only the organizer or item creator can move this stop.");
    }

    if (args.fromDay === args.toDay && args.direction) {
      const swapIndex = findSwapIndex(baseList, args.fromDay, index, args.direction);
      if (swapIndex === -1) return;
      const reordered = [...baseList];
      reordered[index] = reordered[swapIndex];
      reordered[swapIndex] = target;
      daysMap.set(args.fromDay, { ...sourceDay, activities: reordered });
      await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
      return;
    }

    const destDay = daysMap.get(args.toDay);
    if (!destDay || args.fromDay === args.toDay) return;

    daysMap.set(args.fromDay, {
      ...sourceDay,
      activities: sourceDay.activities.filter((a) => a.id !== args.activityId),
    });
    daysMap.set(args.toDay, {
      ...destDay,
      activities: [
        ...destDay.activities,
        {
          ...target,
          slot: args.toDay === 0 ? "unscheduled" : inferSlot(target),
        },
      ],
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});

export const toggleActivityVote = appMutation({
  args: {
    tripId: v.id("trips"),
    day: v.number(),
    activityId: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const targetDay = daysMap.get(args.day);
    if (!targetDay) return;

    daysMap.set(args.day, {
      ...targetDay,
      activities: targetDay.activities.map((act) => {
        if (act.id !== args.activityId) return act;
        const existingVotes = act.upvoterIds ?? [];
        const hasVoted = existingVotes.some((id) => isSameUser(id, userId));
        const nextVotes = hasVoted
          ? existingVotes.filter((id) => !isSameUser(id, userId))
          : [...existingVotes, userId];
        return { ...act, upvoterIds: nextVotes };
      }),
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});

export const toggleActivityLock = appMutation({
  args: {
    tripId: v.id("trips"),
    day: v.number(),
    activityId: v.string(),
  },
  handler: async (ctx, args) => {
    const { membership } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    if (membership.role !== "organizer") {
      throw new ConvexError("Only the trip organizer can lock or unlock schedule stops.");
    }
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const targetDay = daysMap.get(args.day);
    if (!targetDay) return;

    daysMap.set(args.day, {
      ...targetDay,
      activities: targetDay.activities.map((act) => {
        if (act.id !== args.activityId) return act;
        return {
          ...act,
          status: act.status === "locked" ? "proposed" : "locked",
        };
      }),
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});

export const updateDayMeta = appMutation({
  args: {
    tripId: v.id("trips"),
    day: v.number(),
    title: v.optional(v.string()),
    locationTag: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { membership } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    if (membership.role !== "organizer") {
      throw new ConvexError("Only the trip organizer can edit day titles or locations.");
    }
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new ConvexError("Trip room not found.");

    const daysMap = normalizeDaysWithIds(trip);
    const targetDay = daysMap.get(args.day);
    if (!targetDay) return;

    const nextTitle =
      args.title !== undefined
        ? redactCardPanStrings(args.title.trim()).slice(0, 120)
        : targetDay.title;
    const nextLoc =
      args.locationTag !== undefined
        ? redactCardPanStrings(args.locationTag.trim()).slice(0, 80)
        : targetDay.locationTag;

    daysMap.set(args.day, {
      ...targetDay,
      title: nextTitle || targetDay.title,
      locationTag: nextLoc || targetDay.locationTag,
    });
    await ctx.db.patch(args.tripId, { itinerary: toSortedItinerary(daysMap) });
  },
});
