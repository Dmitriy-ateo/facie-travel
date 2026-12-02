# Convex Backend Rules (`convex/`)

These rules apply to all Convex schemas, queries, mutations, and Node.js actions under `convex/`.

## 1. Mandatory Authorization Guards
- **No Unauthenticated Trip Access:** Every trip-scoped query and mutation MUST begin with `await assertRoomAccess(ctx, tripId)` (or `await assertOrganizerAccess(ctx, tripId)` for organizer-only actions) from `./auth`.
- **Private Storage Ownership Verification:** Any query returning a signed file URL (`getFileUrl`) MUST verify both room membership (`assertRoomAccess`) and that the requested `storageId` belongs to an `expenses` (`receiptFileId`) or `bookings` (`voucherFileId`) record for that `tripId`.

## 2. Schema Separation & Privacy
- **Public vs. Private Tables:** Never add `budgetMaxPrivate`, `privateNotes`, or raw individual budget ceilings to the `trips` table. Store confidential member inputs exclusively in `trip_participants` and strip them with `maskParticipantBudgets()` before returning rosters to clients.
- **EU Data Residency:** All Convex deployments and file storage target `aws-eu-west-1`.

## 3. Type Safety & Execution Boundaries
- **No `any`:** Type helper contexts using `DataModelFromSchemaDefinition<typeof schema>` (or generated `QueryCtx` / `MutationCtx` after `npx convex dev`), never `GenericQueryCtx<any>` or `(q: any)`.
- **Deterministic Queries/Mutations vs. Actions:** Never invoke external HTTP APIs, Vercel AI Gateway, or third-party travel APIs inside Convex queries or mutations. Run all external I/O and LLM streaming exclusively in Convex Node.js actions (`"use node";`), writing progress updates back to the database via internal mutations.
