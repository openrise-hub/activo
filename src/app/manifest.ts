import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Activo",
    short_name: "Activo",
    description:
      "Lightweight multi-tenant, offline-first inventory and invoicing PWA for local communities.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#14533c",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
