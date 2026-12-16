import { sanitizeExternalHttpUrl } from "./affiliate/deeplinks";
import { isTransportCategory, readTransportMetadata } from "./transport-helpers";
import type {
  ItineraryActivity,
  ItineraryDay,
  ScheduleCategory,
  ScheduleSlot,
  TripBooking,
  TripRoom,
} from "./types";

export interface ScheduleActivityInput {
  id?: string;
  day: number;
  slot?: ScheduleSlot;
  time?: string;
  category: ScheduleCategory;
  title: string;
  description?: string;
  location?: string;
  estimatedCostPerPerson?: number;
  externalUrl?: string;
  bookingDealId?: string;
}

export interface ScheduleActivityPatch {
  day?: number;
  slot?: ScheduleSlot;
  time?: string;
  category?: ScheduleCategory;
  title?: string;
  description?: string;
  location?: string;
  estimatedCostPerPerson?: number | null;
  externalUrl?: string;
}

export interface DayAnchorItem {
  id: string;
  kind: "stay_checkin" | "stay_checkout" | "transport";
  label: string;
  detail: string;
}

const SLOT_DEFAULT_TIME: Record<ScheduleSlot, string> = {
  morning: "09:30",
  afternoon: "14:00",
  evening: "19:30",
  unscheduled: "Flexible",
};

const VALID_SLOTS = new Set<ScheduleSlot>(["morning", "afternoon", "evening", "unscheduled"]);

export function canUpdateScheduleItem(
  item: Pick<ItineraryActivity, "createdByUserId">,
  userId: string,
  isOrganizer: boolean
): boolean {
  if (isOrganizer) return true;
  return Boolean(item.createdByUserId && userId && item.createdByUserId === userId);
}

export function canRemoveScheduleItem(isOrganizer: boolean): boolean {
  return Boolean(isOrganizer);
}

export function canLockScheduleItem(isOrganizer: boolean): boolean {
  return Boolean(isOrganizer);
}

export function canEditDayMeta(isOrganizer: boolean): boolean {
  return Boolean(isOrganizer);
}

export function resolveTripTimezone(trip: Pick<TripRoom, "candidateWindows">): string {
  const locked = trip.candidateWindows.find((w) => w.locked) ?? trip.candidateWindows[0];
  return locked?.timezone?.trim() || "Destination local time";
}

export function parseLocalTimeMinutes(timeStr: string | undefined): number | null {
  if (!timeStr) return null;
  const match = timeStr.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  if (!Number.isFinite(hours) || hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

export function deriveLocalTimePeriod(timeStr: string | undefined): ScheduleSlot {
  const mins = parseLocalTimeMinutes(timeStr);
  if (mins !== null) {
    if (mins < 12 * 60) return "morning";
    if (mins < 17 * 60) return "afternoon";
    return "evening";
  }
  const lower = (timeStr ?? "").toLowerCase();
  if (lower.includes("morning")) return "morning";
  if (lower.includes("afternoon")) return "afternoon";
  if (lower.includes("evening") || lower.includes("night")) return "evening";
  return "unscheduled";
}

export function inferScheduleSlot(activity: Pick<ItineraryActivity, "slot" | "time">): ScheduleSlot {
  const derived = deriveLocalTimePeriod(activity.time);
  if (derived !== "unscheduled") return derived;
  if (activity.slot && VALID_SLOTS.has(activity.slot) && activity.slot !== "unscheduled") {
    return activity.slot;
  }
  return "unscheduled";
}

export function sortActivitiesByLocalTime(
  activities: readonly ItineraryActivity[]
): ItineraryActivity[] {
  return activities
    .map((item, idx) => ({ item, idx, mins: parseLocalTimeMinutes(item.time) }))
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

function normalizeStopTime(rawTime: string | undefined, fallbackSlot?: ScheduleSlot): string {
  const clean = rawTime?.trim();
  if (clean) return clean.slice(0, 24);
  if (fallbackSlot && fallbackSlot !== "unscheduled") {
    return SLOT_DEFAULT_TIME[fallbackSlot];
  }
  return "Anytime";
}

export function addDaysToIso(isoDate: string, daysToAdd: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + daysToAdd));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDayDateLabel(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function resolveTripStartIso(
  trip: Pick<TripRoom, "candidateWindows" | "itinerary">
): string | undefined {
  const locked = trip.candidateWindows.find((w) => w.locked);
  const preferred = locked || trip.candidateWindows[0];
  if (preferred?.start && /^\d{4}-\d{2}-\d{2}$/.test(preferred.start)) {
    return preferred.start;
  }
  const firstExistingDay = (trip.itinerary || []).find(
    (d) => d.day >= 1 && /^\d{4}-\d{2}-\d{2}$/.test(d.isoDate)
  );
  return firstExistingDay?.isoDate;
}

const GENERIC_PLACEHOLDERS = new Set(["voting open", "destination", "flexible", "custom", "tbd"]);

function isMeaningfulLabel(raw: string | undefined): raw is string {
  const clean = raw?.trim();
  return Boolean(clean && !GENERIC_PLACEHOLDERS.has(clean.toLowerCase()));
}

export function resolveTripDestinationLabel(
  trip: Pick<TripRoom, "locationSummary"> &
    Partial<Pick<TripRoom, "destinationCandidates" | "regionLabel">>
): string {
  if (isMeaningfulLabel(trip.locationSummary)) return trip.locationSummary.trim();
  const candidates = trip.destinationCandidates ?? [];
  const topCandidate = [...candidates].sort((a, b) => b.votes - a.votes)[0];
  if (
    topCandidate &&
    (topCandidate.votes > 0 || candidates.length === 1) &&
    isMeaningfulLabel(topCandidate.name)
  ) {
    return topCandidate.name.trim();
  }
  if (isMeaningfulLabel(trip.regionLabel)) return trip.regionLabel.trim();
  return "";
}

export function resolveActivityCreatorName(
  activity: Pick<ItineraryActivity, "createdByUserId" | "createdByName">,
  participants: Array<Pick<TripRoom["participants"][number], "userId" | "name">>,
  currentUserId: string
): string | undefined {
  if (activity.createdByUserId && activity.createdByUserId === currentUserId) {
    return "You";
  }
  if (activity.createdByUserId) {
    const member = participants.find((p) => p.userId === activity.createdByUserId);
    const memberName = member?.name?.trim();
    if (memberName && memberName !== "Your friend") return memberName;
  }
  const stored = activity.createdByName?.trim();
  if (stored && stored !== "Your friend") return stored;
  return undefined;
}

function isLegacyPlaceholderTitle(title: string | undefined): boolean {
  if (!title) return true;
  const clean = title.trim();
  return /^Arrival & Destination$/i.test(clean) || /^Day \d+ in Destination$/i.test(clean);
}

function buildEmptyDay(
  dayNumber: number,
  startIso: string | undefined,
  defaultLocation: string
): ItineraryDay {
  if (dayNumber <= 0) {
    return {
      day: 0,
      dateLabel: "Flexible Backlog",
      isoDate: "",
      title: "Unscheduled Ideas",
      status: "voting",
      statusBadge: "Ideas",
      locationTag: defaultLocation,
      activities: [],
    };
  }
  const isoDate = startIso ? addDaysToIso(startIso, dayNumber - 1) : "";
  const dateLabel = isoDate ? formatDayDateLabel(isoDate) : `Day ${dayNumber}`;
  const title = defaultLocation
    ? dayNumber === 1
      ? `Arrival in ${defaultLocation}`
      : `Day ${dayNumber} · ${defaultLocation}`
    : dayNumber === 1
      ? "Arrival Day"
      : `Day ${dayNumber}`;
  return {
    day: dayNumber,
    dateLabel,
    isoDate,
    title,
    status: "voting",
    statusBadge: "Open Planning",
    locationTag: defaultLocation,
    activities: [],
  };
}

/**
 * Ensures all scheduled trip days `1..N` exist from confirmed/candidate dates,
 * merged with persisted `trip.itinerary`, plus separates `day: 0` into `ideasDay`.
 */
export function scaffoldTripDays(
  trip: Pick<TripRoom, "candidateWindows" | "nightsCount" | "locationSummary" | "itinerary"> &
    Partial<Pick<TripRoom, "destinationCandidates" | "regionLabel">>
): { days: ItineraryDay[]; ideasDay: ItineraryDay } {
  const startIso = resolveTripStartIso(trip);
  const defaultLoc = resolveTripDestinationLabel(trip);

  const persisted = trip.itinerary || [];
  const existingByDay = new Map<number, ItineraryDay>();
  let maxPersistedDay = 0;

  for (const row of persisted) {
    if (row.day > maxPersistedDay) maxPersistedDay = row.day;
    existingByDay.set(row.day, row);
  }

  const targetDayCount = Math.max(
    1,
    Math.min(14, Math.max((trip.nightsCount || 0) + 1, maxPersistedDay))
  );

  const days: ItineraryDay[] = [];
  for (let dayNum = 1; dayNum <= targetDayCount; dayNum += 1) {
    const base = buildEmptyDay(dayNum, startIso, defaultLoc);
    const saved = existingByDay.get(dayNum);
    if (saved) {
      const cleanLoc = isMeaningfulLabel(saved.locationTag) ? saved.locationTag.trim() : base.locationTag;
      days.push({
        ...base,
        ...saved,
        title: isLegacyPlaceholderTitle(saved.title) ? base.title : saved.title,
        isoDate: saved.isoDate || base.isoDate,
        dateLabel: saved.dateLabel || base.dateLabel,
        locationTag: cleanLoc,
      });
    } else {
      days.push(base);
    }
  }

  const savedIdeas = existingByDay.get(0);
  const baseIdeas = buildEmptyDay(0, startIso, defaultLoc);
  const ideasDay: ItineraryDay = savedIdeas ? { ...baseIdeas, ...savedIdeas } : baseIdeas;

  return { days, ideasDay };
}

function formatTransportAnchorLabel(
  booking: TripBooking,
  meta: ReturnType<typeof readTransportMetadata>
): string {
  const base =
    meta.originLabel && meta.destinationLabel
      ? `${meta.originLabel} → ${meta.destinationLabel}`
      : booking.title;
  if (
    meta.carrierNumber &&
    !base.toLowerCase().includes(meta.carrierNumber.toLowerCase())
  ) {
    return `${base} (${meta.carrierNumber})`;
  }
  return base;
}

function formatTransportAnchorDetail(
  booking: TripBooking,
  meta: ReturnType<typeof readTransportMetadata>,
  label: string,
  isReturn: boolean
): string {
  const timePart = isReturn
    ? meta.arrivalTimeLocal || meta.departureTimeLocal
    : meta.departureTimeLocal && meta.arrivalTimeLocal
      ? `${meta.departureTimeLocal} → ${meta.arrivalTimeLocal}`
      : meta.departureTimeLocal || meta.arrivalTimeLocal;
  const locationPart = booking.locationLabel?.trim() || "";
  const includeLoc =
    Boolean(locationPart) && !label.toLowerCase().includes(locationPart.toLowerCase());
  const parts = [timePart, includeLoc ? locationPart : ""].filter(Boolean);
  return parts.join(" · ") || booking.provider || "";
}

function appendTransportBookingAnchor(
  anchors: DayAnchorItem[],
  booking: TripBooking,
  dayNumber: number,
  isoDate: string
): void {
  const meta = readTransportMetadata(booking);
  const isStart = booking.startDateIso
    ? Boolean(isoDate && booking.startDateIso === isoDate)
    : dayNumber === 1;
  const isEnd = Boolean(
    booking.endDateIso && isoDate && booking.endDateIso === isoDate && !isStart
  );
  if (!isStart && !isEnd) return;

  const label = formatTransportAnchorLabel(booking, meta);
  if (isStart) {
    anchors.push({
      id: `anchor_transport_in_${booking.id}`,
      kind: "transport",
      label,
      detail: formatTransportAnchorDetail(booking, meta, label, false),
    });
  }
  if (isEnd) {
    const endLabel =
      booking.category === "vehicle"
        ? `Drop-off: ${booking.title}`
        : `Return: ${label}`;
    anchors.push({
      id: `anchor_transport_out_${booking.id}`,
      kind: "transport",
      label: endLabel,
      detail: formatTransportAnchorDetail(booking, meta, endLabel, true),
    });
  }
}

function appendBookingAnchors(
  anchors: DayAnchorItem[],
  bookings: TripRoom["bookings"],
  dayNumber: number,
  isoDate: string,
  totalDays: number
): void {
  for (const booking of bookings) {
    if (booking.status !== "confirmed" && booking.status !== "locked") continue;
    if (isTransportCategory(booking.category)) {
      appendTransportBookingAnchor(anchors, booking, dayNumber, isoDate);
      continue;
    }

    const isStart = booking.startDateIso
      ? Boolean(isoDate && booking.startDateIso === isoDate)
      : dayNumber === 1;
    const isEnd = booking.endDateIso
      ? Boolean(isoDate && booking.endDateIso === isoDate)
      : dayNumber === totalDays && booking.category === "accommodation";

    if (isStart) {
      anchors.push({
        id: `anchor_in_${booking.id}`,
        kind: "stay_checkin",
        label: booking.category === "accommodation" ? `Check-in: ${booking.title}` : booking.title,
        detail: booking.locationLabel,
      });
    }
    if (isEnd && (!isStart || dayNumber === totalDays)) {
      anchors.push({
        id: `anchor_out_${booking.id}`,
        kind: "stay_checkout",
        label: `Check-out: ${booking.title}`,
        detail: booking.locationLabel,
      });
    }
  }
}

/**
 * Pulls read-only confirmed stay check-in/out and transport leg anchors onto each day card.
 */
export function extractTripAnchorsForDay(
  trip: Pick<TripRoom, "bookings" | "transportLegs" | "nightsCount">,
  dayNumber: number,
  isoDate: string,
  totalDays: number
): DayAnchorItem[] {
  if (dayNumber <= 0) return [];
  const anchors: DayAnchorItem[] = [];
  appendBookingAnchors(anchors, trip.bookings, dayNumber, isoDate, totalDays);

  for (const leg of trip.transportLegs) {
    const mappedDay = leg.order >= 1 && leg.order <= totalDays ? leg.order : 1;
    if (mappedDay === dayNumber) {
      anchors.push({
        id: `anchor_leg_${leg.id}`,
        kind: "transport",
        label: `${leg.fromLabel} → ${leg.toLabel}`,
        detail: leg.durationLabel,
      });
    }
  }

  return anchors;
}

/**
 * Builds a multi-stop Google Maps directions URL when at least 2 activities have locations.
 */
export function buildDayGoogleMapsUrl(day: Pick<ItineraryDay, "activities">): string | null {
  const uniqueLocations: string[] = [];
  for (const act of day.activities) {
    const clean = act.location.trim();
    if (!clean) continue;
    if (!uniqueLocations.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
      uniqueLocations.push(clean);
    }
  }
  if (uniqueLocations.length < 2) return null;

  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", uniqueLocations[0]);
  url.searchParams.set("destination", uniqueLocations[uniqueLocations.length - 1]);
  if (uniqueLocations.length > 2) {
    url.searchParams.set("waypoints", uniqueLocations.slice(1, -1).join("|"));
  }
  return url.toString();
}

function materializeScaffold(
  trip: TripRoom
): { map: Map<number, ItineraryDay>; sortedDays: () => ItineraryDay[] } {
  const { days, ideasDay } = scaffoldTripDays(trip);
  const map = new Map<number, ItineraryDay>();
  map.set(0, ideasDay);
  for (const day of days) {
    map.set(day.day, day);
  }
  const sortedDays = () => Array.from(map.values()).sort((a, b) => a.day - b.day);
  return { map, sortedDays };
}

export function applyAddScheduleActivity(
  trip: TripRoom,
  input: ScheduleActivityInput,
  actor: { userId: string; name: string },
  now = Date.now()
): TripRoom {
  const cleanTitle = input.title.trim().slice(0, 140);
  if (!cleanTitle) return trip;

  const { map, sortedDays } = materializeScaffold(trip);
  const targetDayNum = map.has(input.day) ? input.day : 1;
  const targetDay = map.get(targetDayNum);
  if (!targetDay) return trip;

  const resolvedTime = normalizeStopTime(input.time, input.slot);
  const derivedSlot: ScheduleSlot =
    targetDayNum === 0 ? "unscheduled" : deriveLocalTimePeriod(resolvedTime);

  const newActivity: ItineraryActivity = {
    id: input.id || `act_${now}`,
    time: resolvedTime,
    slot: derivedSlot,
    category: input.category,
    status: "proposed",
    icon: input.category,
    title: cleanTitle,
    description: (input.description ?? "").trim().slice(0, 400),
    location: (input.location ?? "").trim().slice(0, 140),
    estimatedCostPerPerson:
      typeof input.estimatedCostPerPerson === "number" &&
      Number.isFinite(input.estimatedCostPerPerson) &&
      input.estimatedCostPerPerson >= 0
        ? Math.round(input.estimatedCostPerPerson * 100) / 100
        : undefined,
    externalUrl: sanitizeExternalHttpUrl(input.externalUrl),
    bookingDealId: input.bookingDealId,
    createdByUserId: actor.userId,
    createdByName: actor.name,
    upvoterIds: [actor.userId],
    verifiedAt: now,
    freshnessStatus: "unverified",
  };

  const nextList = [...targetDay.activities, newActivity];
  map.set(targetDayNum, {
    ...targetDay,
    activities: targetDayNum > 0 ? sortActivitiesByLocalTime(nextList) : nextList,
  });

  return { ...trip, itinerary: sortedDays() };
}

function resolveUpdatedCost(
  rawCost: number | null | undefined,
  fallback: number | undefined
): number | undefined {
  if (rawCost === undefined) return fallback;
  if (rawCost === null || !Number.isFinite(rawCost) || rawCost < 0) return undefined;
  return Math.round(rawCost * 100) / 100;
}

function mergeUpdatedActivity(
  existing: ItineraryActivity,
  patch: ScheduleActivityPatch,
  targetDayNum: number
): ItineraryActivity | null {
  const nextTitle = patch.title !== undefined ? patch.title.trim().slice(0, 140) : existing.title;
  if (!nextTitle) return null;

  const nextTime =
    patch.time !== undefined ? patch.time.trim().slice(0, 24) || "Anytime" : existing.time;
  const nextSlot: ScheduleSlot =
    targetDayNum === 0 ? "unscheduled" : deriveLocalTimePeriod(nextTime);

  return {
    ...existing,
    slot: nextSlot,
    time: nextTime,
    category: patch.category ?? existing.category,
    icon: patch.category ?? existing.icon,
    title: nextTitle,
    description:
      patch.description !== undefined
        ? patch.description.trim().slice(0, 400)
        : existing.description,
    location:
      patch.location !== undefined ? patch.location.trim().slice(0, 140) : existing.location,
    estimatedCostPerPerson: resolveUpdatedCost(
      patch.estimatedCostPerPerson,
      existing.estimatedCostPerPerson
    ),
    externalUrl:
      patch.externalUrl !== undefined
        ? sanitizeExternalHttpUrl(patch.externalUrl)
        : existing.externalUrl,
  };
}

export function applyUpdateScheduleActivity(
  trip: TripRoom,
  dayNumber: number,
  activityId: string,
  patch: ScheduleActivityPatch,
  actor: { userId: string; isOrganizer: boolean }
): TripRoom {
  const { map, sortedDays } = materializeScaffold(trip);
  const sourceDay = map.get(dayNumber);
  if (!sourceDay) return trip;

  const existing = sourceDay.activities.find((a) => a.id === activityId);
  if (!existing || !canUpdateScheduleItem(existing, actor.userId, actor.isOrganizer)) {
    return trip;
  }

  const destDayNum =
    patch.day !== undefined && map.has(patch.day) ? patch.day : dayNumber;
  const updated = mergeUpdatedActivity(existing, patch, destDayNum);
  if (!updated) return trip;

  if (destDayNum === dayNumber) {
    const mapped = sourceDay.activities.map((a) => (a.id === activityId ? updated : a));
    map.set(dayNumber, {
      ...sourceDay,
      activities: dayNumber > 0 ? sortActivitiesByLocalTime(mapped) : mapped,
    });
    return { ...trip, itinerary: sortedDays() };
  }

  const destDay = map.get(destDayNum);
  if (!destDay) return trip;
  map.set(dayNumber, {
    ...sourceDay,
    activities: sourceDay.activities.filter((a) => a.id !== activityId),
  });
  const appended = [...destDay.activities, updated];
  map.set(destDayNum, {
    ...destDay,
    activities: destDayNum > 0 ? sortActivitiesByLocalTime(appended) : appended,
  });
  return { ...trip, itinerary: sortedDays() };
}

export function applyRemoveScheduleActivity(
  trip: TripRoom,
  dayNumber: number,
  activityId: string,
  isOrganizer: boolean
): TripRoom {
  if (!canRemoveScheduleItem(isOrganizer)) return trip;
  const { map, sortedDays } = materializeScaffold(trip);
  const targetDay = map.get(dayNumber);
  if (!targetDay) return trip;

  map.set(dayNumber, {
    ...targetDay,
    activities: targetDay.activities.filter((a) => a.id !== activityId),
  });
  return { ...trip, itinerary: sortedDays() };
}

function findSlotSwapIndex(
  activities: ItineraryActivity[],
  dayNumber: number,
  index: number,
  direction: "up" | "down"
): number {
  const step = direction === "up" ? -1 : 1;
  if (dayNumber <= 0) {
    const candidate = index + step;
    return candidate >= 0 && candidate < activities.length ? candidate : -1;
  }
  const targetMins = parseLocalTimeMinutes(activities[index].time);
  const candidate = index + step;
  if (candidate < 0 || candidate >= activities.length) return -1;
  return parseLocalTimeMinutes(activities[candidate].time) === targetMins ? candidate : -1;
}

export function applyMoveScheduleActivity(
  trip: TripRoom,
  params: {
    fromDay: number;
    toDay: number;
    activityId: string;
    direction?: "up" | "down";
  },
  actor: { userId: string; isOrganizer: boolean }
): TripRoom {
  const { map, sortedDays } = materializeScaffold(trip);
  const sourceDay = map.get(params.fromDay);
  if (!sourceDay) return trip;

  const baseList =
    params.fromDay > 0 ? sortActivitiesByLocalTime(sourceDay.activities) : sourceDay.activities;
  const index = baseList.findIndex((a) => a.id === params.activityId);
  if (index === -1) return trip;
  const target = baseList[index];
  if (!canUpdateScheduleItem(target, actor.userId, actor.isOrganizer)) return trip;

  if (params.fromDay === params.toDay && params.direction) {
    const swapIndex = findSlotSwapIndex(baseList, params.fromDay, index, params.direction);
    if (swapIndex === -1) return trip;
    const reordered = [...baseList];
    const tmp = reordered[swapIndex];
    reordered[swapIndex] = target;
    reordered[index] = tmp;
    map.set(params.fromDay, { ...sourceDay, activities: reordered });
    return { ...trip, itinerary: sortedDays() };
  }

  const destDay = map.get(params.toDay);
  if (!destDay || params.fromDay === params.toDay) return trip;

  map.set(params.fromDay, {
    ...sourceDay,
    activities: sourceDay.activities.filter((a) => a.id !== params.activityId),
  });
  const destList = [
    ...destDay.activities,
    {
      ...target,
      slot: params.toDay === 0 ? "unscheduled" : deriveLocalTimePeriod(target.time),
    },
  ];
  map.set(params.toDay, {
    ...destDay,
    activities: params.toDay > 0 ? sortActivitiesByLocalTime(destList) : destList,
  });
  return { ...trip, itinerary: sortedDays() };
}

export function applyToggleScheduleVote(
  trip: TripRoom,
  dayNumber: number,
  activityId: string,
  userId: string
): TripRoom {
  if (!userId) return trip;
  const { map, sortedDays } = materializeScaffold(trip);
  const targetDay = map.get(dayNumber);
  if (!targetDay) return trip;

  map.set(dayNumber, {
    ...targetDay,
    activities: targetDay.activities.map((act) => {
      if (act.id !== activityId) return act;
      const current = new Set(act.upvoterIds || []);
      if (current.has(userId)) {
        current.delete(userId);
      } else {
        current.add(userId);
      }
      return { ...act, upvoterIds: Array.from(current) };
    }),
  });
  return { ...trip, itinerary: sortedDays() };
}

export function applyToggleScheduleLock(
  trip: TripRoom,
  dayNumber: number,
  activityId: string,
  isOrganizer: boolean
): TripRoom {
  if (!canLockScheduleItem(isOrganizer)) return trip;
  const { map, sortedDays } = materializeScaffold(trip);
  const targetDay = map.get(dayNumber);
  if (!targetDay) return trip;

  map.set(dayNumber, {
    ...targetDay,
    activities: targetDay.activities.map((act) => {
      if (act.id !== activityId) return act;
      const nextStatus = act.status === "locked" ? "proposed" : "locked";
      return { ...act, status: nextStatus };
    }),
  });
  return { ...trip, itinerary: sortedDays() };
}

export function applyUpdateScheduleDayMeta(
  trip: TripRoom,
  dayNumber: number,
  patch: { title?: string; locationTag?: string },
  isOrganizer: boolean
): TripRoom {
  if (!canEditDayMeta(isOrganizer)) return trip;
  const { map, sortedDays } = materializeScaffold(trip);
  const targetDay = map.get(dayNumber);
  if (!targetDay) return trip;

  const nextTitle = patch.title !== undefined ? patch.title.trim().slice(0, 120) : targetDay.title;
  const nextLoc =
    patch.locationTag !== undefined
      ? patch.locationTag.trim().slice(0, 80)
      : targetDay.locationTag;

  map.set(dayNumber, {
    ...targetDay,
    title: nextTitle || targetDay.title,
    locationTag: nextLoc || targetDay.locationTag,
  });
  return { ...trip, itinerary: sortedDays() };
}

export interface HourlyTimelineBucket {
  hour: number;
  label: string;
  period: "morning" | "afternoon" | "evening";
  activities: ItineraryActivity[];
}

export function buildDayHourlyTimeline(
  day: Pick<ItineraryDay, "activities">
): {
  hours: HourlyTimelineBucket[];
  anytime: ItineraryActivity[];
} {
  const sorted = sortActivitiesByLocalTime(day.activities);
  const anytime: ItineraryActivity[] = [];
  const byHour = new Map<number, ItineraryActivity[]>();
  let minHour = 8;
  let maxHour = 22;

  for (const act of sorted) {
    const mins = parseLocalTimeMinutes(act.time);
    if (mins === null) {
      anytime.push(act);
      continue;
    }
    const hour = Math.max(0, Math.min(23, Math.floor(mins / 60)));
    if (hour < minHour) minHour = hour;
    if (hour > maxHour) maxHour = hour;
    const list = byHour.get(hour) ?? [];
    list.push(act);
    byHour.set(hour, list);
  }

  const hours: HourlyTimelineBucket[] = [];
  for (let hour = minHour; hour <= maxHour; hour += 1) {
    const period: HourlyTimelineBucket["period"] =
      hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    hours.push({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      period,
      activities: byHour.get(hour) ?? [],
    });
  }

  return { hours, anytime };
}

export function hasDistinctDayLocation(
  day: Pick<ItineraryDay, "title" | "locationTag">
): boolean {
  const tag = day.locationTag.trim();
  if (!tag) return false;
  return !day.title.toLowerCase().includes(tag.toLowerCase());
}

const ISO_DAY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function parseIsoDayUtcMs(iso: string | undefined): number | null {
  if (!iso) return null;
  const match = iso.trim().match(ISO_DAY_REGEX);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const verify = new Date(ms);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function formatIsoDateRangeLabel(startIso: string, endIso: string): string {
  const startMs = parseIsoDayUtcMs(startIso);
  const endMs = parseIsoDayUtcMs(endIso);
  if (startMs === null || endMs === null) return startIso;
  const startDate = new Date(startMs);
  const endDate = new Date(endMs);
  const fmtMonthDay = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  if (startMs === endMs) return fmtMonthDay.format(startDate);
  if (
    startDate.getUTCFullYear() === endDate.getUTCFullYear() &&
    startDate.getUTCMonth() === endDate.getUTCMonth()
  ) {
    return `${fmtMonthDay.format(startDate)}–${endDate.getUTCDate()}`;
  }
  return `${fmtMonthDay.format(startDate)} – ${fmtMonthDay.format(endDate)}`;
}

export interface TripDateReschedulePreview {
  valid: boolean;
  error?: string;
  dayCount: number;
  nightsCount: number;
  dateRangeLabel: string;
  keptStopsCount: number;
  movedToIdeasCount: number;
}

export function previewTripDateReschedule(
  trip: Pick<TripRoom, "candidateWindows" | "nightsCount" | "locationSummary" | "itinerary"> &
    Partial<Pick<TripRoom, "destinationCandidates" | "regionLabel">>,
  startIso: string,
  endIso: string
): TripDateReschedulePreview {
  const startMs = parseIsoDayUtcMs(startIso);
  const endMs = parseIsoDayUtcMs(endIso);
  if (startMs === null || endMs === null) {
    return {
      valid: false,
      error: "Choose both a valid start date and end date.",
      dayCount: 0,
      nightsCount: 0,
      dateRangeLabel: "",
      keptStopsCount: 0,
      movedToIdeasCount: 0,
    };
  }
  if (endMs < startMs) {
    return {
      valid: false,
      error: "End date must be on or after the start date.",
      dayCount: 0,
      nightsCount: 0,
      dateRangeLabel: "",
      keptStopsCount: 0,
      movedToIdeasCount: 0,
    };
  }
  const nightsCount = Math.round((endMs - startMs) / DAY_MS);
  const dayCount = nightsCount + 1;
  if (dayCount > 14) {
    return {
      valid: false,
      error: "Trip schedules support up to 14 days.",
      dayCount,
      nightsCount,
      dateRangeLabel: formatIsoDateRangeLabel(startIso, endIso),
      keptStopsCount: 0,
      movedToIdeasCount: 0,
    };
  }

  const { days } = scaffoldTripDays(trip);
  let keptStopsCount = 0;
  let movedToIdeasCount = 0;
  for (const day of days) {
    const dayMs = parseIsoDayUtcMs(day.isoDate);
    const inRange = dayMs !== null && dayMs >= startMs && dayMs <= endMs;
    if (inRange) keptStopsCount += day.activities.length;
    else movedToIdeasCount += day.activities.length;
  }

  return {
    valid: true,
    dayCount,
    nightsCount,
    dateRangeLabel: formatIsoDateRangeLabel(startIso, endIso),
    keptStopsCount,
    movedToIdeasCount,
  };
}

function isAutoGeneratedDayTitle(title: string): boolean {
  const clean = title.trim();
  return (
    /^Arrival (?:&|in) /i.test(clean) ||
    /^Arrival Day$/i.test(clean) ||
    /^Day \d+(?:\s*(?:in|·)\s*.*)?$/i.test(clean)
  );
}

export function applyUpdateTripDates(
  trip: TripRoom,
  startIso: string,
  endIso: string,
  isOrganizer: boolean
): TripRoom {
  if (!isOrganizer) return trip;
  const preview = previewTripDateReschedule(trip, startIso, endIso);
  if (!preview.valid) return trip;

  const startMs = parseIsoDayUtcMs(startIso)!;
  const endMs = parseIsoDayUtcMs(endIso)!;
  const defaultLoc = resolveTripDestinationLabel(trip);
  const { days: oldDays, ideasDay: oldIdeas } = scaffoldTripDays(trip);

  const nextDays: ItineraryDay[] = Array.from({ length: preview.dayCount }, (_, idx) =>
    buildEmptyDay(idx + 1, startIso, defaultLoc)
  );
  const movedActivities: ItineraryActivity[] = [];

  for (const oldDay of oldDays) {
    const oldMs = parseIsoDayUtcMs(oldDay.isoDate);
    if (oldMs !== null && oldMs >= startMs && oldMs <= endMs) {
      const targetIdx = Math.round((oldMs - startMs) / DAY_MS);
      const base = nextDays[targetIdx];
      if (base) {
        nextDays[targetIdx] = {
          ...base,
          title: isAutoGeneratedDayTitle(oldDay.title) ? base.title : oldDay.title,
          locationTag: isMeaningfulLabel(oldDay.locationTag)
            ? oldDay.locationTag.trim()
            : base.locationTag,
          status: oldDay.status,
          statusBadge: oldDay.statusBadge,
          activities: [...base.activities, ...oldDay.activities],
        };
      }
    } else if (oldDay.activities.length > 0) {
      movedActivities.push(
        ...oldDay.activities.map((act) => ({
          ...act,
          slot: "unscheduled" as const,
        }))
      );
    }
  }

  const nextIdeas: ItineraryDay = {
    ...oldIdeas,
    activities: [...oldIdeas.activities, ...movedActivities],
  };

  const existingWindows = trip.candidateWindows ?? [];
  const lockedIdx = existingWindows.findIndex((w) => w.locked);
  const targetWindowIdx = lockedIdx >= 0 ? lockedIdx : 0;
  const nextWindows =
    existingWindows.length > 0
      ? existingWindows.map((w, idx) =>
          idx === targetWindowIdx
            ? { ...w, start: startIso, end: endIso, label: preview.dateRangeLabel, locked: true }
            : { ...w, locked: false }
        )
      : [
          {
            id: "win_rescheduled",
            label: preview.dateRangeLabel,
            start: startIso,
            end: endIso,
            timezone: resolveTripTimezone(trip),
            locked: true,
          },
        ];

  return {
    ...trip,
    dateRangeLabel: preview.dateRangeLabel,
    nightsCount: preview.nightsCount,
    candidateWindows: nextWindows,
    itinerary: [nextIdeas, ...nextDays],
  };
}
