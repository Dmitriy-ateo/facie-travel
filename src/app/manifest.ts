import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Facie — AI-First Group Travel Planner",
    short_name: "Facie",
    description:
      "Plan group vacations in one conversational surface: consensus dates, private floor-bound budgets, offline itineraries, and non-custodial expense splits.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f4fbfa",
    theme_color: "#f4fbfa",
    categories: ["travel", "productivity", "lifestyle"],
    icons: [
      {
        src: "/brand/facie_app_icon_512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/facie_app_icon_512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
