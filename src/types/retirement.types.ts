export interface RetirementFormData {
    customerName?: string;
    
    currentAge: number;
  
    retirementAge: number;
  
    monthlyExpense: number;
  
    inflationRate: number;
  
    expectedReturn: number;
  
    currentSavings: number;
  }
  
  export interface RetirementResult {
    futureMonthlyExpense: number;
  
    targetCorpus: number;
  
    monthlyInvestment: number;
  }

  export interface RetirementPlan {
    id: number;
  
    customerName?: string;
  
    currentAge: number;
  
    retirementAge: number;
  
    monthlyExpense: number;
  
    inflationRate: number;
  
    expectedReturn: number;
  
    currentSavings: number;
  
    futureMonthlyExpense: number;
  
    targetCorpus: number;
  
    monthlyInvestment: number;
  
    createdAt: string;
  }