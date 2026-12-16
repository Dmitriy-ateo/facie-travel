"use client";

import "leaflet/dist/leaflet.css";
import type * as LeafletTypes from "leaflet";
import { Compass, MapPin, Plane } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { RankedStayCandidate, StayMapAnchor } from "@/lib/stay-decision";

// Keyless OpenStreetMap tiles by default. Set NEXT_PUBLIC_MAP_TILE_URL (and optionally
// NEXT_PUBLIC_MAP_TILE_ATTRIBUTION) to use a keyed provider such as MapTiler or Stadia.
const DEFAULT_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const DEFAULT_TILE_ATTRIBUTION = "&copy; OpenStreetMap contributors";
const MAP_TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILE_URL;
const MAP_TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION || DEFAULT_TILE_ATTRIBUTION;

interface StayContextMapProps {
  candidates: RankedStayCandidate[];
  anchors: StayMapAnchor[];
  selectedCandidateId: string | null;
  hoveredCandidateId: string | null;
  onSelectCandidate: (candidateId: string) => void;
  onHoverCandidate: (candidateId: string | null) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPriceBadge(amount: number, currency: string): string {
  const rounded = Math.round(amount);
  const upper = currency.toUpperCase();
  if (upper === "EUR") return `€${rounded}`;
  if (upper === "USD") return `$${rounded}`;
  if (upper === "GBP") return `£${rounded}`;
  return `${rounded} ${upper}`;
}

function buildHotelPinHtml(
  entry: RankedStayCandidate,
  isSelected: boolean,
  isHovered: boolean
): string {
  const { candidate } = entry;
  const priceText = escapeHtml(formatPriceBadge(candidate.perPersonTotal, candidate.currency));
  const bg =
    isSelected
      ? "#00355f"
      : candidate.fitStatus === "fits"
        ? "#006c53"
        : candidate.fitStatus === "close"
          ? "#b45309"
          : "#ba1a1a";
  const border = isSelected || isHovered ? "2px solid #ffffff" : "1.5px solid rgba(255,255,255,0.92)";
  const scale = isSelected ? "scale(1.12)" : isHovered ? "scale(1.07)" : "scale(1)";
  const shadow =
    isSelected || isHovered
      ? "0 6px 14px rgba(13,28,46,0.32)"
      : "0 2px 6px rgba(13,28,46,0.22)";

  return `<div style="display:inline-flex;align-items:center;justify-content:center;padding:3px 8px;border-radius:9999px;background:${bg};color:#ffffff;font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;border:${border};box-shadow:${shadow};transform:translate(-50%,-50%) ${scale};transition:transform 120ms ease;">${priceText}/pp</div>`;
}

function buildAnchorPinHtml(anchor: StayMapAnchor): string {
  const label = escapeHtml(anchor.label);
  const bg =
    anchor.kind === "hub"
      ? "#00355f"
      : anchor.kind === "schedule"
        ? "#b45309"
        : "#0d1c2e";
  const tag =
    anchor.kind === "hub"
      ? "Hub"
      : anchor.kind === "schedule" && anchor.dayNumber
        ? `D${anchor.dayNumber}`
        : "Center";

  return `<div title="${label}" style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:8px;background:#ffffff;color:#0d1c2e;font-size:10px;font-weight:600;white-space:nowrap;border:1.5px solid ${bg};box-shadow:0 2px 6px rgba(13,28,46,0.18);transform:translate(-50%,-50%);"><span style="display:inline-block;padding:1px 4px;border-radius:4px;background:${bg};color:#ffffff;font-size:9px;font-weight:700;">${escapeHtml(tag)}</span><span>${escapeHtml(anchor.label.slice(0, 22))}</span></div>`;
}

export function StayContextMap({
  candidates,
  anchors,
  selectedCandidateId,
  hoveredCandidateId,
  onSelectCandidate,
  onHoverCandidate,
}: StayContextMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const layerGroupRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const hotelMarkersRef = useRef<
    Map<string, { marker: LeafletTypes.Marker; entry: RankedStayCandidate }>
  >(new Map());
  const onSelectRef = useRef(onSelectCandidate);
  const onHoverRef = useRef(onHoverCandidate);
  const selectionRef = useRef({ selected: selectedCandidateId, hovered: hoveredCandidateId });
  selectionRef.current = { selected: selectedCandidateId, hovered: hoveredCandidateId };
  const [mapReady, setMapReady] = useState(false);
  const [includeHubsInBounds, setIncludeHubsInBounds] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectCandidate;
  }, [onSelectCandidate]);

  useEffect(() => {
    onHoverRef.current = onHoverCandidate;
  }, [onHoverCandidate]);

  useEffect(() => {
    let cancelled = false;
    const hotelMarkers = hotelMarkersRef.current;

    async function initMap() {
      const container = containerRef.current;
      if (!container || mapRef.current) return;

      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        zoomControl: true,
        scrollWheelZoom: false,
      });

      L.tileLayer(MAP_TILE_URL, {
        attribution: MAP_TILE_ATTRIBUTION,
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      leafletRef.current = L;
      mapRef.current = map;
      layerGroupRef.current = group;
      setMapReady(true);
    }

    void initMap();

    return () => {
      cancelled = true;
      setMapReady(false);
      hotelMarkers.clear();
      leafletRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!mapReady || !L || !map || !layerGroup) return;

    layerGroup.clearLayers();
    hotelMarkersRef.current.clear();
    const boundsCoords: Array<[number, number]> = [];

    anchors.forEach((anchor) => {
      const icon = L.divIcon({
        className: "facie-map-anchor-icon",
        html: buildAnchorPinHtml(anchor),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker([anchor.latitude, anchor.longitude], {
        icon,
        zIndexOffset: anchor.kind === "center" ? 200 : 150,
      });
      const subtitle = anchor.subtitle ? ` — ${escapeHtml(anchor.subtitle)}` : "";
      marker.bindTooltip(`${escapeHtml(anchor.label)}${subtitle}`, {
        direction: "top",
        offset: [0, -10],
      });
      marker.addTo(layerGroup);

      if (anchor.kind !== "hub" || includeHubsInBounds) {
        boundsCoords.push([anchor.latitude, anchor.longitude]);
      }
    });

    candidates.forEach((entry) => {
      const { latitude, longitude, id, title } = entry.candidate;
      if (typeof latitude !== "number" || typeof longitude !== "number") return;

      const isSelected = id === selectionRef.current.selected;
      const isHovered = id === selectionRef.current.hovered;
      const icon = L.divIcon({
        className: "facie-map-stay-icon",
        html: buildHotelPinHtml(entry, isSelected, isHovered),
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker([latitude, longitude], {
        icon,
        zIndexOffset: isSelected ? 800 : isHovered ? 650 : 350,
      });
      const distLabel =
        typeof entry.distanceToCenterKm === "number"
          ? ` · ${entry.distanceToCenterKm} km from center`
          : "";
      marker.bindTooltip(`${escapeHtml(title)}${escapeHtml(distLabel)}`, {
        direction: "top",
        offset: [0, -10],
      });
      marker.on("click", () => onSelectRef.current(id));
      marker.on("mouseover", () => onHoverRef.current(id));
      marker.on("mouseout", () => onHoverRef.current(null));
      marker.addTo(layerGroup);
      hotelMarkersRef.current.set(id, { marker, entry });
      boundsCoords.push([latitude, longitude]);
    });

    if (boundsCoords.length === 1) {
      map.setView(boundsCoords[0], 14);
    } else if (boundsCoords.length > 1) {
      map.fitBounds(boundsCoords, { padding: [34, 34], maxZoom: 15 });
    }
  }, [mapReady, candidates, anchors, includeHubsInBounds]);

  useEffect(() => {
    const L = leafletRef.current;
    if (!mapReady || !L) return;

    hotelMarkersRef.current.forEach(({ marker, entry }, id) => {
      const isSelected = id === selectedCandidateId;
      const isHovered = id === hoveredCandidateId;
      marker.setIcon(
        L.divIcon({
          className: "facie-map-stay-icon",
          html: buildHotelPinHtml(entry, isSelected, isHovered),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        })
      );
      marker.setZIndexOffset(isSelected ? 800 : isHovered ? 650 : 350);
    });
  }, [mapReady, selectedCandidateId, hoveredCandidateId]);

  const t = useTranslations("bookings");
  const hasHubs = anchors.some((a) => a.kind === "hub");

  return (
    <div className="relative z-0 isolate overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/70 bg-surface-container-low px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface">
          <Compass className="h-3.5 w-3.5 text-secondary" />
          <span>{t("mapTitle")}</span>
        </div>
        {hasHubs && (
          <button
            type="button"
            onClick={() => setIncludeHubsInBounds((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
              includeHubsInBounds
                ? "bg-primary text-on-primary"
                : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary"
            }`}
          >
            <Plane className="h-3 w-3" />
            {includeHubsInBounds ? t("showingTransitHubs") : t("includeTransitHubs")}
          </button>
        )}
      </div>

      <div ref={containerRef} className="h-[260px] sm:h-[310px] w-full bg-surface-container-low" />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-outline-variant/70 bg-surface-container-low px-3 py-2 text-[11px] text-on-surface-variant">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-secondary" />
          {t("legendFitsCap")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-warning" />
          {t("legendClose")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-error" />
          {t("legendOverCap")}
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3 w-3 text-primary" />
          {t("legendHubSchedule")}
        </span>
      </div>
    </div>
  );
}
