import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Scarlett Boutique My Style",
    short_name: "Scarlett",
    description: "Sistema de punto de venta e inventario para Scarlett Boutique My Style",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8F6F2",
    theme_color: "#B69A67",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
