import type { MetadataRoute } from "next";

// Next-native web app manifest -> served at /manifest.webmanifest and
// auto-linked in <head>. Makes NextRando installable (PWA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NextRando — Hit Next. Meet someone new.",
    short_name: "NextRando",
    description:
      "Free random chat for adults: instant text, photo and video chat with filters. No sign-up, moderated, 18+ only.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: "#5A32F4",
    background_color: "#FFF8EC",
    lang: "en",
    dir: "ltr",
    categories: ["social", "entertainment"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" }
    ],
    shortcuts: [
      {
        name: "Start Chat",
        short_name: "Start Chat",
        description: "Jump straight into a 1:1 random chat",
        url: "/?mode=solo",
        icons: [{ src: "/brand/icon-96.png", sizes: "96x96", type: "image/png" }]
      },
      {
        name: "Rooms",
        short_name: "Rooms",
        description: "Browse and join group chat rooms",
        url: "/?mode=rooms",
        icons: [{ src: "/brand/icon-96.png", sizes: "96x96", type: "image/png" }]
      }
    ]
  };
}
