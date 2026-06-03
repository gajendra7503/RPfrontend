import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ThemeState {
  dark: boolean;
  toggle: () => void;
}

const applyDark = (on: boolean) => {
  if (on) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      dark: false,
      toggle: () => {
        const next = !get().dark;
        set({ dark: next });
        applyDark(next);
      },
    }),
    {
      name: "theme",
      onRehydrateStorage: () => (state) => {
        // Re-apply class after page reload
        if (state?.dark) applyDark(true);
      },
    }
  )
);
