export interface TravelpayoutsLinksConfig {
  apiToken: string;
  marker: number;
  trs: number;
  shorten?: boolean;
}

export interface TravelpayoutsLinkInput {
  url: string;
  subId?: string;
}

const ALREADY_WRAPPED_HOSTS: readonly string[] = [
  "tp.media",
  "tp.click",
  "tp.st",
  "tpx.lv",
  "tpk.lv",
  "travelpayouts.com",
  "awin1.com",
  "anrdoezrs.net",
  "jdoqocy.com",
  "dpbolvw.net",
  "tkqlhce.com",
  "kqzyfj.com",
];

function parsePositiveInt(raw: string | undefined): number | null {
  const trimmed = raw?.trim() || "";
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function hostMatchesSuffix(hostname: string, suffix: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === suffix || lower.endsWith(`.${suffix}`);
}

export function parseTravelpayoutsLinksConfig(env: {
  apiToken?: string;
  marker?: string;
  trs?: string;
}): TravelpayoutsLinksConfig | null {
  const apiToken = env.apiToken?.trim() || "";
  if (!apiToken) return null;
  const marker = parsePositiveInt(env.marker);
  const trs = parsePositiveInt(env.trs);
  if (!marker || !trs) return null;
  return { apiToken, marker, trs };
}

export function chunkLinksForTravelpayouts<T>(
  items: readonly T[],
  maxBatchSize = 10
): T[][] {
  if (items.length === 0) return [];
  const size = Math.max(1, Math.min(10, Math.floor(maxBatchSize)));
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

export function sanitizeTravelpayoutsSubId(subId?: string): string | undefined {
  if (!subId) return undefined;
  const clean = subId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return clean || undefined;
}

export function buildTravelpayoutsCreatePayload(
  config: TravelpayoutsLinksConfig,
  items: readonly TravelpayoutsLinkInput[]
) {
  return {
    trs: config.trs,
    marker: config.marker,
    shorten: Boolean(config.shorten),
    links: items.map((item) => {
      const cleanSub = sanitizeTravelpayoutsSubId(item.subId);
      return cleanSub ? { url: item.url, sub_id: cleanSub } : { url: item.url };
    }),
  };
}

export function shouldAttemptTravelpayoutsMonetization(
  rawUrl: string,
  isAllowedRedirect: (url: string) => boolean
): boolean {
  if (!isAllowedRedirect(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    return !ALREADY_WRAPPED_HOSTS.some((host) => hostMatchesSuffix(parsed.hostname, host));
  } catch {
    return false;
  }
}

export function extractMonetizedUrlMap(
  responseJson: unknown,
  isAllowedRedirect: (url: string) => boolean
): Map<string, string> {
  const result = new Map<string, string>();
  const links = (responseJson as { result?: { links?: unknown[] } } | null | undefined)?.result
    ?.links;
  if (!Array.isArray(links)) return result;

  for (const item of links) {
    const entry = item as { code?: unknown; url?: unknown; partner_url?: unknown } | null;
    if (!entry || entry.code !== "success") continue;
    if (typeof entry.url !== "string" || !entry.url) continue;
    if (typeof entry.partner_url !== "string" || !entry.partner_url) continue;
    if (entry.partner_url.length > 1024) continue;
    if (!isAllowedRedirect(entry.partner_url)) continue;
    result.set(entry.url, entry.partner_url);
  }
  return result;
}
