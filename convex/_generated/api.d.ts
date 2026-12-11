/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as affiliateLinks from "../affiliateLinks.js";
import type * as ai from "../ai.js";
import type * as aiHelpers from "../aiHelpers.js";
import type * as auth from "../auth.js";
import type * as bookings from "../bookings.js";
import type * as emailTemplates from "../emailTemplates.js";
import type * as expenses from "../expenses.js";
import type * as files from "../files.js";
import type * as funnel from "../funnel.js";
import type * as gdprHelpers from "../gdprHelpers.js";
import type * as http from "../http.js";
import type * as messages from "../messages.js";
import type * as schedule from "../schedule.js";
import type * as settlementMath from "../settlementMath.js";
import type * as settlements from "../settlements.js";
import type * as shortCode from "../shortCode.js";
import type * as staysSearch from "../staysSearch.js";
import type * as staysSsoHelpers from "../staysSsoHelpers.js";
import type * as telemetry from "../telemetry.js";
import type * as travelpayouts from "../travelpayouts.js";
import type * as travelpayoutsHelpers from "../travelpayoutsHelpers.js";
import type * as trips from "../trips.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  affiliateLinks: typeof affiliateLinks;
  ai: typeof ai;
  aiHelpers: typeof aiHelpers;
  auth: typeof auth;
  bookings: typeof bookings;
  emailTemplates: typeof emailTemplates;
  expenses: typeof expenses;
  files: typeof files;
  funnel: typeof funnel;
  gdprHelpers: typeof gdprHelpers;
  http: typeof http;
  messages: typeof messages;
  schedule: typeof schedule;
  settlementMath: typeof settlementMath;
  settlements: typeof settlements;
  shortCode: typeof shortCode;
  staysSearch: typeof staysSearch;
  staysSsoHelpers: typeof staysSsoHelpers;
  telemetry: typeof telemetry;
  travelpayouts: typeof travelpayouts;
  travelpayoutsHelpers: typeof travelpayoutsHelpers;
  trips: typeof trips;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
