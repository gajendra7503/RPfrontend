import { create } from "zustand";
import type { Client } from "../types/client.types";

interface ClientState {
  clients: Client[];
  selected: Client | null;
  loading: boolean;
  setClients: (clients: Client[]) => void;
  setSelected: (client: Client | null) => void;
  setLoading: (v: boolean) => void;
  removeClient: (id: number) => void;
}

export const useClientStore = create<ClientState>()((set) => ({
  clients: [],
  selected: null,
  loading: false,
  setClients: (clients) => set({ clients }),
  setSelected: (selected) => set({ selected }),
  setLoading: (loading) => set({ loading }),
  removeClient: (id) =>
    set((s) => ({ clients: s.clients.filter((c) => c.id !== id) })),
}));
