export type AffiliatePartnerId =
  | "booking"
  | "vrbo"
  | "expedia"
  | "agoda"
  | "hotels"
  | "liteapi"
  | "tripcom"
  | "getyourguide"
  | "discovercars"
  | "duffel"
  | "airbnb"
  | "custom";

export type StayPropertyType = "any" | "apartment_villa" | "hotel" | "boutique" | "hostel";

export interface AffiliateConfig {
  travelpayoutsMarker?: string;
  bookingAid?: string;
  vrboCamref?: string;
  expediaAffcid?: string;
  agodaCid?: string;
  stay22Lmaid?: string;
}

export interface StaySearchParams {
  destination: string;
  checkIn?: string; // ISO YYYY-MM-DD
  checkOut?: string; // ISO YYYY-MM-DD
  guests: number;
  rooms?: number;
  currency: string;
  maxTotalPerPerson?: number;
  propertyType?: StayPropertyType;
  amenities?: string[];
  language?: "en" | "uk";
}

export interface PartnerDeepLink {
  partner: AffiliatePartnerId;
  partnerLabel: string;
  tagline: string;
  dealId: string;
  goPath: string;
  targetUrl: string;
  monetized: boolean;
}

export interface CandidateCompareLink {
  partner: AffiliatePartnerId;
  partnerLabel: string;
  dealId: string;
  goPath: string;
}

export interface StayCandidate {
  id: string;
  title: string;
  provider: AffiliatePartnerId;
  providerLabel: string;
  propertyType: string;
  locationLabel: string;
  imageUrl?: string;
  rating?: number;
  reviewCount?: number;
  totalCost: number;
  pricePerNight: number;
  perPersonTotal: number;
  nights: number;
  currency: string;
  guestCapacity: number;
  freeCancellationUntil?: string;
  amenities: string[];
  latitude?: number;
  longitude?: number;
  boardName?: string;
  breakfastIncluded?: boolean;
  isRefundable?: boolean;
  fitStatus: "fits" | "close" | "above";
  fitLabel: string;
  dealId: string;
  goPath: string;
  compareLinks?: CandidateCompareLink[];
  externalUrl?: string;
  isLivePrice: boolean;
  priceCheckedAt: number;
}

export interface StaySearchResult {
  query: StaySearchParams;
  nights: number;
  sourceMode: "live_api" | "affiliate_deeplinks";
  isSandbox?: boolean;
  candidates: StayCandidate[];
  partnerLinks: PartnerDeepLink[];
  checkedAt: number;
}

export interface StaySearchCardPayload {
  destination: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  nights: number;
  currency: string;
  sourceMode: "live_api" | "affiliate_deeplinks";
  isSandbox?: boolean;
  candidates: StayCandidate[];
  partnerLinks: PartnerDeepLink[];
  checkedAt: number;
}

export interface StayBookingNote {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: number;
}

export interface StaySearchProvider {
  readonly id: AffiliatePartnerId;
  isConfigured(): boolean;
  search(params: StaySearchParams): Promise<Omit<StayCandidate, "dealId" | "goPath">[]>;
}
