import type { MetadataRoute } from "next";

// Next-native web app manifest -> served at /manifest.webmanifest and
// auto-linked in <head>. Makes VibeBridge installable (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VibeBridge — Talk to Strangers Online",
    short_name: "VibeBridge",
    description:
      "Free random chat for adults: instant text, photo and video chat with filters. No sign-up, moderated, 18+ only.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: "#6D4AFF",
    background_color: "#F6F5FB",
    lang: "en",
    dir: "ltr",
    categories: ["social", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" }
    ],
    shortcuts: [
      {
        name: "Start Chat",
        short_name: "Start Chat",
        description: "Jump straight into a 1:1 random chat",
        url: "/?mode=solo",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }]
      },
      {
        name: "Rooms",
        short_name: "Rooms",
        description: "Browse and join group chat rooms",
        url: "/?mode=rooms",
        icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }]
      }
    ]
  };
}
