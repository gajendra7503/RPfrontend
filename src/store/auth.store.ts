import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "../types/auth.types";


interface AuthState {
  user: User | null;
  token: string | null;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  logout: () => void;
}


export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,

      setUser: (user) => set({ user }),
      setToken: (token) => set({ token }),

      logout: () => {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("user");
        set({ user: null, token: null });
      },
    }),
    {
      name: "auth-storage",
      // Only persist user — token is already in localStorage for the axios interceptor
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
);
