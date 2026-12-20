"use client";

import {
  Bus,
  Car,
  Home,
  Navigation,
  PlaneTakeoff,
  Ticket,
  TrainFront,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { isTransportCategory } from "@/lib/transport-helpers";
import type { TripBooking } from "@/lib/types";

export const BOOKING_CATEGORY_ICON: Record<TripBooking["category"], LucideIcon> = {
  accommodation: Home,
  flight: PlaneTakeoff,
  train: TrainFront,
  bus: Bus,
  vehicle: Car,
  transfer: Navigation,
  activity: Ticket,
  dining: Utensils,
};

export function BookingCategoryIconTile({
  category,
  size = "md",
}: {
  category: TripBooking["category"];
  size?: "sm" | "md";
}) {
  const Icon = BOOKING_CATEGORY_ICON[category] ?? Home;
  const isTransport = isTransportCategory(category);
  const boxClass = size === "sm" ? "w-7 h-7" : "w-8 h-8";
  const iconClass = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";
  const toneClass = isTransport
    ? "bg-surface-container-high text-primary"
    : "bg-secondary-container text-on-secondary-container";

  return (
    <div className={`${boxClass} rounded-lg flex items-center justify-center shrink-0 ${toneClass}`}>
      <Icon className={iconClass} aria-hidden="true" />
    </div>
  );
}
