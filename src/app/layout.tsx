import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { CookieConsentManager } from "@/components/legal/cookie-consent-manager";
import { PwaRegister } from "@/components/pwa-register";
import { FacieStoreProvider } from "@/lib/store";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Facie — Plan the trip together",
  description:
    "AI-first, chat-native group travel planner with consensus voting, private floor-bound budgets, offline itineraries, and non-custodial expense splits.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Facie Travel",
  },
  icons: {
    icon: "/brand/facie_app_icon_512.png",
    apple: "/brand/facie_app_icon_512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f4fbfa",
  width: "device-width",
  initialScale: 1,
};

const TRAVELPAYOUTS_SCRIPT_SRC = "https://tpembars.com/NjEzMDcy.js?t=613072";
const TP_VERIFICATION_COMPLETE = process.env.NEXT_PUBLIC_TP_VERIFIED === "true";
const STAY22_LMA_ID = "6b16d317031bccc8461455c3";
const STAY22_SCRIPT_SRC = "https://lma.stay22.com/letmeallez.js";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${plusJakarta.variable} scroll-pb-32 sm:scroll-pb-20`}>
      <head>
        {!TP_VERIFICATION_COMPLETE && (
          <script
            async
            data-noptimize="1"
            data-cfasync="false"
            data-wpfc-render="false"
            data-cmp-ab="2"
            src={TRAVELPAYOUTS_SCRIPT_SRC}
          />
        )}
      </head>
      <body className="bg-surface text-on-surface font-sans antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary-container">
        <PwaRegister />
        <ConvexClientProvider>
          <FacieStoreProvider>{children}</FacieStoreProvider>
        </ConvexClientProvider>
        <CookieConsentManager
          scriptSrc={TRAVELPAYOUTS_SCRIPT_SRC}
          verificationComplete={TP_VERIFICATION_COMPLETE}
          stay22LmaId={STAY22_LMA_ID}
          stay22ScriptSrc={STAY22_SCRIPT_SRC}
        />
      </body>
    </html>
  );
}
