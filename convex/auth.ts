import type {
  DataModelFromSchemaDefinition,
  GenericMutationCtx,
  GenericQueryCtx,
} from "convex/server";
import type { GenericId } from "convex/values";
import type schema from "./schema";

type AppDataModel = DataModelFromSchemaDefinition<typeof schema>;
type AuthCtx = GenericQueryCtx<AppDataModel> | GenericMutationCtx<AppDataModel>;

/**
 * Mandatory in-code authorization guard (replaces Postgres RLS in Convex).
 * Every trip-scoped query or mutation MUST invoke assertRoomAccess before returning data.
 */
export async function assertRoomAccess(ctx: AuthCtx, tripId: GenericId<"trips">) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized: Authentication required to access this trip room.");
  }

  const membership = await ctx.db
    .query("trip_participants")
    .withIndex("by_trip_and_user", (q) =>
      q.eq("tripId", tripId).eq("userId", identity.subject)
    )
    .unique();

  if (!membership) {
    throw new Error("Forbidden: You are not a participant of this trip room.");
  }

  return { identity, membership };
}

export async function assertOrganizerAccess(ctx: AuthCtx, tripId: GenericId<"trips">) {
  const { identity, membership } = await assertRoomAccess(ctx, tripId);
  if (membership.role !== "organizer") {
    throw new Error("Forbidden: Organizer privileges are required for this action.");
  }
  return { identity, membership };
}

/**
 * Strips confidential budget fields from participant rows for everyone except the caller themselves.
 */
export function maskParticipantBudgets<T extends { userId: string; budgetMaxPrivate?: number }>(
  participants: T[],
  callerUserId: string
) {
  return participants.map((participant) => {
    if (participant.userId === callerUserId) {
      return {
        ...participant,
        budgetVisibility: "self" as const,
      };
    }
    const { budgetMaxPrivate: _redacted, ...publicFields } = participant;
    return {
      ...publicFields,
      budgetMaxPrivate: undefined,
      budgetVisibility: "masked" as const,
    };
  });
}
