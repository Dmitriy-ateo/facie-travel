"use node";

import { internalActionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { isAllowedPartnerRedirect } from "./affiliateLinks";
import {
  buildTravelpayoutsCreatePayload,
  chunkLinksForTravelpayouts,
  extractMonetizedUrlMap,
  parseTravelpayoutsLinksConfig,
  shouldAttemptTravelpayoutsMonetization,
  type TravelpayoutsLinkInput,
  type TravelpayoutsLinksConfig,
} from "./travelpayoutsHelpers";

const TRAVELPAYOUTS_LINKS_ENDPOINT = "https://api.travelpayouts.com/links/v1/create";

const updateAffiliateDealTargetUrlRef = makeFunctionReference<
  "mutation",
  { dealId: string; targetUrl: string },
  void
>("telemetry:updateAffiliateDealTargetUrl");

export function readTravelpayoutsLinksConfig(): TravelpayoutsLinksConfig | null {
  return parseTravelpayoutsLinksConfig({
    apiToken: process.env.TRAVELPAYOUTS_API_TOKEN,
    marker: process.env.TRAVELPAYOUTS_MARKER,
    trs: process.env.TRAVELPAYOUTS_TRS,
  });
}

async function requestTravelpayoutsBatch(
  config: TravelpayoutsLinksConfig,
  batch: readonly TravelpayoutsLinkInput[]
): Promise<Map<string, string>> {
  try {
    const res = await fetch(TRAVELPAYOUTS_LINKS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Access-Token": config.apiToken,
      },
      body: JSON.stringify(
        buildTravelpayoutsCreatePayload({ ...config, shorten: false }, batch)
      ),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) {
      console.warn("[travelpayouts] Links API failed with status:", res.status);
      return new Map();
    }
    const json: unknown = await res.json();
    return extractMonetizedUrlMap(json, isAllowedPartnerRedirect);
  } catch (err) {
    console.warn(
      "[travelpayouts] Links API error:",
      err instanceof Error ? err.message : "unknown"
    );
    return new Map();
  }
}

export async function monetizeUrlsWithTravelpayouts(
  items: readonly TravelpayoutsLinkInput[]
): Promise<Map<string, string>> {
  const config = readTravelpayoutsLinksConfig();
  if (!config) return new Map();

  const seen = new Set<string>();
  const eligible: TravelpayoutsLinkInput[] = [];
  for (const item of items) {
    if (seen.has(item.url)) continue;
    if (!shouldAttemptTravelpayoutsMonetization(item.url, isAllowedPartnerRedirect)) continue;
    seen.add(item.url);
    eligible.push(item);
  }
  if (eligible.length === 0) return new Map();

  const batches = chunkLinksForTravelpayouts(eligible, 10);
  const maps = await Promise.all(batches.map((batch) => requestTravelpayoutsBatch(config, batch)));
  const merged = new Map<string, string>();
  for (const part of maps) {
    for (const [rawUrl, partnerUrl] of part) {
      merged.set(rawUrl, partnerUrl);
    }
  }
  return merged;
}

export const upgradeAffiliateDealWithTravelpayouts = internalActionGeneric({
  args: {
    dealId: v.string(),
    targetUrl: v.string(),
    subId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const map = await monetizeUrlsWithTravelpayouts([
      { url: args.targetUrl, subId: args.subId },
    ]);
    const monetized = map.get(args.targetUrl);
    if (monetized && monetized !== args.targetUrl) {
      await ctx.runMutation(updateAffiliateDealTargetUrlRef, {
        dealId: args.dealId,
        targetUrl: monetized,
      });
    }
  },
});
