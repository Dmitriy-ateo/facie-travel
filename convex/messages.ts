import { v } from "convex/values";
import { appMutation, appQuery, assertRoomAccess, redactCardPanStrings } from "./auth";

export const listRoomMessages = appQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);
    return await ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) =>
        q.eq("tripId", args.tripId).eq("scope", "room_chat")
      )
      .collect();
  },
});

/**
 * Sends a team chat message with mandatory card PAN redaction.
 * Chat messages never auto-mutate the financial ledger; expenses are logged strictly
 * via interactive user confirmation cards or the Ledger/Bookings forms.
 */
export const sendRoomMessage = appMutation({
  args: {
    tripId: v.id("trips"),
    content: v.string(),
    audioFileId: v.optional(v.id("_storage")),
    audioMimeType: v.optional(v.string()),
    audioDurationSec: v.optional(v.number()),
    transcript: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const isVoice = Boolean(args.audioFileId);
    if (args.audioFileId) {
      const meta = await ctx.storage.getMetadata(args.audioFileId);
      if (!meta) {
        throw new Error("Voice recording not found in storage.");
      }
      if (meta.size > 4 * 1024 * 1024) {
        throw new Error("Voice recording exceeds the 4 MB limit.");
      }
      if (meta.contentType && !meta.contentType.toLowerCase().startsWith("audio/")) {
        throw new Error("Uploaded file must be an audio recording.");
      }
    }
    const sanitizedTranscript =
      typeof args.transcript === "string"
        ? redactCardPanStrings(args.transcript.trim()).slice(0, 2000)
        : undefined;
    const sanitizedContent =
      redactCardPanStrings(args.content.trim()).slice(0, 2000) ||
      sanitizedTranscript ||
      (isVoice ? "Voice message" : "");
    if (!sanitizedContent) {
      throw new Error("Message content cannot be empty.");
    }

    const duration =
      isVoice &&
      typeof args.audioDurationSec === "number" &&
      Number.isFinite(args.audioDurationSec)
        ? Math.min(60, Math.max(0.5, Math.round(args.audioDurationSec * 10) / 10))
        : undefined;

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: userId,
      senderName: membership.name,
      senderRole: membership.role,
      content: sanitizedContent,
      ...(isVoice
        ? {
            messageType: "voice" as const,
            audioFileId: args.audioFileId,
            audioMimeType: args.audioMimeType?.slice(0, 64),
            audioDurationSec: duration,
            transcript: sanitizedTranscript,
          }
        : {}),
      createdAt: Date.now(),
    });
  },
});
