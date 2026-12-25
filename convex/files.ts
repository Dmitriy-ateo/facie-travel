import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { assertRoomAccess } from "./auth";

/**
 * Spike 2: Direct client-to-Convex private file storage for receipt & voucher uploads.
 */
export const generateUploadUrl = mutationGeneric({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);
    return await ctx.storage.generateUploadUrl();
  },
});

export const getFileUrl = queryGeneric({
  args: {
    tripId: v.id("trips"),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);

    const tripExpenses = await ctx.db
      .query("expenses")
      .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
      .collect();
    const isTripReceipt = tripExpenses.some(
      (expense) => expense.receiptFileId === args.storageId
    );

    if (!isTripReceipt) {
      const tripBookings = await ctx.db
        .query("bookings")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect();
      const isTripVoucher = tripBookings.some(
        (booking) => booking.voucherFileId === args.storageId
      );

      if (!isTripVoucher) {
        const tripMessages = await ctx.db
          .query("messages")
          .withIndex("by_trip_and_scope", (q) => q.eq("tripId", args.tripId))
          .collect();
        const isTripVoiceNote = tripMessages.some(
          (msg) => msg.audioFileId === args.storageId
        );

        if (!isTripVoiceNote) {
          throw new Error("Forbidden: File does not belong to this trip room.");
        }
      }
    }

    return await ctx.storage.getUrl(args.storageId);
  },
});
