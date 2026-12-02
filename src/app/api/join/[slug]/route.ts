import { NextResponse, type NextRequest } from "next/server";

export const runtime = "edge";

/**
 * Resolves facie.to/join/:slug -> app.facie.name/join/:slug with zero app-store barrier.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const appBase = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const destination = new URL(`/join/${encodeURIComponent(slug)}`, appBase);
  return NextResponse.redirect(destination, { status: 302 });
}
