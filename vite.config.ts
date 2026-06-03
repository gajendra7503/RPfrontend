import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType:  "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "pwa-192.svg", "pwa-512.svg"],

      manifest: {
        name:             "Retirement Planner",
        short_name:       "RetirePlanner",
        description:      "Your personal retirement & financial goals tracker",
        theme_color:      "#ED1C25",
        background_color: "#F4F5F7",
        display:          "standalone",
        orientation:      "portrait-primary",
        scope:            "/",
        start_url:        "/",
        icons: [
          {
            src:     "/pwa-192.svg",
            sizes:   "192x192",
            type:    "image/svg+xml",
            purpose: "any",
          },
          {
            src:     "/pwa-512.svg",
            sizes:   "512x512",
            type:    "image/svg+xml",
            purpose: "any maskable",
          },
        ],
        shortcuts: [
          {
            name:       "My Goals",
            short_name: "Goals",
            url:        "/client-portal",
            description: "View your financial goals",
          },
          {
            name:       "Clients",
            short_name: "Clients",
            url:        "/clients",
            description: "Manage your clients",
          },
        ],
      },

      workbox: {
        // Cache strategy: network-first for API, cache-first for assets
        runtimeCaching: [
          {
            // API requests — network first, fallback to cache
            urlPattern: /^https?:\/\/localhost:5000\/api\/.*/i,
            handler:    "NetworkFirst",
            options: {
              cacheName:         "api-cache",
              expiration:        { maxEntries: 50, maxAgeSeconds: 5 * 60 },  // 5 min
              networkTimeoutSeconds: 10,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Uploaded images (profile photos, documents)
            urlPattern: /^https?:\/\/localhost:5000\/uploads\/.*/i,
            handler:    "CacheFirst",
            options: {
              cacheName:  "uploads-cache",
              expiration: { maxEntries: 100, maxAgeSeconds: 7 * 24 * 60 * 60 }, // 7 days
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Google Fonts
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler:    "StaleWhileRevalidate",
            options: {
              cacheName: "google-fonts-cache",
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // QuickChart (PDF charts — cache aggressively)
            urlPattern: /^https:\/\/quickchart\.io\/.*/i,
            handler:    "CacheFirst",
            options: {
              cacheName:  "quickchart-cache",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],

        // Precache the app shell
        globPatterns: ["**/*.{js,css,html,ico,svg,woff2}"],

        // Offline fallback page
        navigateFallback:       "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
      },

      devOptions: {
        enabled: true,   // enable SW in dev so you can test offline behaviour
        type:    "module",
      },
    }),
  ],

  test: {
    environment: "jsdom",
    globals:     true,
    setupFiles:  ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      exclude:  ["src/test/**", "src/main.tsx"],
    },
  },
});
