export type GoalType = "RETIREMENT" | "HOUSE" | "EDUCATION" | "MARRIAGE" | "EMERGENCY" | "VEHICLE" | "TRAVEL" | "OTHER";
export type GoalStatus = "ON_TRACK" | "AT_RISK" | "ACHIEVED";

export interface Goal {
  id: number;
  title: string;
  type: GoalType;
  targetAmount: number;
  targetYear: number;
  currentSavings: number;
  monthlyContribution: number;
  status: GoalStatus;
  notes?: string;
  clientId: number;
  createdAt: string;
}

export interface ClientPlan {
  id: number;
  currentAge: number;
  retirementAge: number;
  monthlyExpense: number;
  inflationRate: number;
  expectedReturn: number;
  currentSavings: number;
  futureMonthlyExpense: number;
  targetCorpus: number;
  monthlyInvestment: number;
  clientId: number;
  createdAt: string;
}

export interface Client {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  occupation?: string;
  notes?: string;
  profileImage?: string;
  userId: number;
  plans: ClientPlan[];
  goals: Goal[];
  _count?: { plans: number; goals: number };
  createdAt: string;
  updatedAt: string;
}
