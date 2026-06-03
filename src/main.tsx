import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerSW } from "virtual:pwa-register";

// Auto-update service worker — silently reloads when a new version is available
const updateSW = registerSW({
  onNeedRefresh() {
    // New content available — update and reload
    updateSW(true);
  },
  onOfflineReady() {
    console.info("[PWA] App ready to work offline");
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
