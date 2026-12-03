"use client";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { useMemo, type ReactNode } from "react";
import { ConvexBackedAuthProvider, LocalDemoAuthProvider } from "@/lib/auth-state";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const client = useMemo(
    () => (convexUrl ? new ConvexReactClient(convexUrl, { unsavedChangesWarning: false }) : null),
    []
  );

  if (!client) {
    return <LocalDemoAuthProvider>{children}</LocalDemoAuthProvider>;
  }

  return (
    <ConvexAuthProvider client={client}>
      <ConvexBackedAuthProvider>{children}</ConvexBackedAuthProvider>
    </ConvexAuthProvider>
  );
}
