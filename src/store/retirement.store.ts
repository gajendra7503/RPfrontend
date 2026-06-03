import { create } from "zustand";
import type { RetirementPlan, RetirementResult } from "../types/retirement.types";


interface RetirementState {
  // History list
  plans: RetirementPlan[];
  loading: boolean;
  search: string;
  setPlans: (plans: RetirementPlan[]) => void;
  setLoading: (loading: boolean) => void;
  setSearch: (search: string) => void;
  removePlan: (id: number) => void;

  // Calculator result
  result: RetirementResult | null;
  setResult: (result: RetirementResult | null) => void;
}


export const useRetirementStore = create<RetirementState>()((set) => ({
  plans: [],
  loading: false,
  search: "",
  result: null,

  setPlans: (plans) => set({ plans }),
  setLoading: (loading) => set({ loading }),
  setSearch: (search) => set({ search }),
  setResult: (result) => set({ result }),

  removePlan: (id) =>
    set((state) => ({
      plans: state.plans.filter((p) => p.id !== id),
    })),
}));
