export type TransportPartnerGroup = "intercity" | "local";
export type TransportPartnerIcon = "flight" | "train_bus" | "transfer" | "car";

export interface TransportPartnerOffer {
  dealId: string;
  partner: string;
  name: string;
  group: TransportPartnerGroup;
  icon: TransportPartnerIcon;
  categoryKey:
    | "partnerFlights"
    | "partnerTrainsBuses"
    | "partnerTransfers"
    | "partnerCarRentals";
  taglineKey:
    | "partnerKiwiTagline"
    | "partnerAviasalesTagline"
    | "partnerOmioTagline"
    | "partnerFlixbusTagline"
    | "partnerWelcomeTagline"
    | "partnerKiwitaxiTagline"
    | "partnerLocalrentTagline"
    | "partnerEconomyTagline";
  targetUrl: string;
  /** True when the brand is an active Travelpayouts program (Marker 818222). */
  travelpayoutsActive: boolean;
}

const TRAVELPAYOUTS_DEFAULT_MARKER = "818222";

function wrapWithTravelpayouts(rawUrl: string, subId: string): string {
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", TRAVELPAYOUTS_DEFAULT_MARKER);
  tp.searchParams.set("u", rawUrl);
  tp.searchParams.set("subid", subId);
  return tp.toString();
}

export const TRANSPORT_PARTNER_OFFERS: readonly TransportPartnerOffer[] = [
  // Getting There & Back (Flights, Trains & Buses)
  {
    dealId: "kiwi-flights",
    partner: "travelpayouts",
    name: "Kiwi.com",
    group: "intercity",
    icon: "flight",
    categoryKey: "partnerFlights",
    taglineKey: "partnerKiwiTagline",
    targetUrl: wrapWithTravelpayouts("https://www.kiwi.com/en/", "facie_transport_kiwi"),
    travelpayoutsActive: true,
  },
  {
    dealId: "aviasales-flights",
    partner: "travelpayouts",
    name: "Aviasales",
    group: "intercity",
    icon: "flight",
    categoryKey: "partnerFlights",
    taglineKey: "partnerAviasalesTagline",
    targetUrl: wrapWithTravelpayouts("https://www.aviasales.com/", "facie_transport_aviasales"),
    travelpayoutsActive: true,
  },
  {
    dealId: "omio-trains",
    partner: "travelpayouts",
    name: "Omio",
    group: "intercity",
    icon: "train_bus",
    categoryKey: "partnerTrainsBuses",
    taglineKey: "partnerOmioTagline",
    targetUrl: "https://www.omio.com/",
    travelpayoutsActive: false,
  },
  {
    dealId: "flixbus-buses",
    partner: "travelpayouts",
    name: "FlixBus",
    group: "intercity",
    icon: "train_bus",
    categoryKey: "partnerTrainsBuses",
    taglineKey: "partnerFlixbusTagline",
    targetUrl: "https://www.flixbus.com/",
    travelpayoutsActive: false,
  },

  // Local Mobility (Airport/Station Transfers & Car Rentals)
  {
    dealId: "welcome-pickups",
    partner: "travelpayouts",
    name: "Welcome Pickups",
    group: "local",
    icon: "transfer",
    categoryKey: "partnerTransfers",
    taglineKey: "partnerWelcomeTagline",
    targetUrl: wrapWithTravelpayouts("https://www.welcomepickups.com/", "facie_transport_welcome"),
    travelpayoutsActive: true,
  },
  {
    dealId: "kiwitaxi-transfer",
    partner: "travelpayouts",
    name: "Kiwitaxi",
    group: "local",
    icon: "transfer",
    categoryKey: "partnerTransfers",
    taglineKey: "partnerKiwitaxiTagline",
    targetUrl: wrapWithTravelpayouts("https://kiwitaxi.com/", "facie_transport_kiwitaxi"),
    travelpayoutsActive: true,
  },
  {
    dealId: "localrent-cars",
    partner: "travelpayouts",
    name: "Localrent",
    group: "local",
    icon: "car",
    categoryKey: "partnerCarRentals",
    taglineKey: "partnerLocalrentTagline",
    targetUrl: wrapWithTravelpayouts("https://localrent.com/en/", "facie_transport_localrent"),
    travelpayoutsActive: true,
  },
  {
    dealId: "economybookings-cars",
    partner: "travelpayouts",
    name: "Economybookings",
    group: "local",
    icon: "car",
    categoryKey: "partnerCarRentals",
    taglineKey: "partnerEconomyTagline",
    targetUrl: wrapWithTravelpayouts(
      "https://www.economybookings.com/",
      "facie_transport_economy"
    ),
    travelpayoutsActive: true,
  },
];

export const INTERCITY_PARTNER_OFFERS = TRANSPORT_PARTNER_OFFERS.filter(
  (o) => o.group === "intercity"
);

export const LOCAL_PARTNER_OFFERS = TRANSPORT_PARTNER_OFFERS.filter((o) => o.group === "local");

export const TRANSPORT_PARTNER_STATIC_DEALS: Record<string, { partner: string; url: string }> =
  Object.fromEntries(
    TRANSPORT_PARTNER_OFFERS.map((offer) => [
      offer.dealId,
      { partner: offer.partner, url: offer.targetUrl },
    ])
  );
