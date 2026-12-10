import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ondar — Nigerian Online Store & Direct Bank Transfers",
    short_name: "Ondar",
    description:
      "Manage your Ondar storefront, inventory, and direct bank transfer orders.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FDFDFD",
    theme_color: "#00A859",
    orientation: "portrait",
    icons: [
      {
        src: "/ondar-icon.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/ondar-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
