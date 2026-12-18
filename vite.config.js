import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/phuclager/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "apple-touch-icon-v3.png", "masked-icon.svg"],
      manifest: {
        name: "Phúc Lager App",
        short_name: "Phúc Lager",
        description: "Ứng dụng cá nhân Phúc Lager",
        start_url: "/phuclager/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#b71c1c",
        lang: "en",
        scope: "/phuclager/",
        icons: [
          {
            src: "/phuclager/apple-touch-icon-v3.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/phuclager/apple-touch-icon-v3.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
});
