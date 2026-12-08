import type { TripRoom } from "./types";

export type IcsTripInput = Pick<TripRoom, "slug" | "title" | "itinerary">;

function escapeIcs(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function parseTimeToMinutes(timeStr: string): { hours: number; minutes: number } {
  const match = timeStr.match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (!match) {
    const lower = timeStr.toLowerCase();
    if (lower.includes("morning")) return { hours: 9, minutes: 30 };
    if (lower.includes("afternoon")) return { hours: 14, minutes: 0 };
    if (lower.includes("evening")) return { hours: 19, minutes: 30 };
    return { hours: 9, minutes: 0 };
  }
  let hours = Number(match[1]);
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === "PM" && hours < 12) {
    hours += 12;
  } else if (meridiem === "AM" && hours === 12) {
    hours = 0;
  }
  return { hours: Math.min(23, Math.max(0, hours)), minutes };
}

function addDaysToIsoDate(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatIcsDateTime(isoDate: string, hours: number, minutes: number): string {
  const cleanDate = isoDate.replace(/-/g, "");
  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  return `${cleanDate}T${hh}${mm}00`;
}

/**
 * Pure RFC 5545 VCALENDAR generator (no DOM/browser dependencies).
 */
export function generateTripIcs(trip: IcsTripInput): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Facie Travel//AI Group Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(trip.title)}`,
  ];

  for (const day of trip.itinerary) {
    if (day.day <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(day.isoDate)) continue;
    for (const activity of day.activities) {
      const { hours, minutes } = parseTimeToMinutes(activity.time);
      const dtStart = formatIcsDateTime(day.isoDate, hours, minutes);

      const totalEndMinutes = hours * 60 + minutes + 120;
      const dayOverflow = Math.floor(totalEndMinutes / (24 * 60));
      const remMinutes = totalEndMinutes % (24 * 60);
      const endHours = Math.floor(remMinutes / 60);
      const endMins = remMinutes % 60;
      const endDate = dayOverflow > 0 ? addDaysToIsoDate(day.isoDate, dayOverflow) : day.isoDate;
      const dtEnd = formatIcsDateTime(endDate, endHours, endMins);

      lines.push(
        "BEGIN:VEVENT",
        `UID:${trip.slug}-day${day.day}-${activity.id}@facie.name`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${escapeIcs(`[Day ${day.day}] ${activity.title}`)}`,
        `DESCRIPTION:${escapeIcs(activity.description)}`,
        `LOCATION:${escapeIcs(activity.location)}`,
        "END:VEVENT"
      );
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
