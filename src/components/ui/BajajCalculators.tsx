/**
 * Bajaj Capital — Complete Financial Calculator Suite
 * Formulas sourced from: Retirement & Goal Calculator - Google Docs.pdf
 *
 * Calculators:
 *   1. Retirement     (PDF pg 1-3) — PV of Growing Annuity, PreROR/PostROR
 *   2. Goal           (PDF pg 3)   — Step-up SIP
 *   3. Education      (PDF pg 3-5) — NPV of fees
 *   4. EMI            (PDF pg 5-7) — with Down Payment + amortization
 *   5. Investment     (PDF pg 7-9) — MF + Fixed Income maturity
 *   6. What-If        — Retirement scenario sliders with delta
 *   7. Insurance Need — HLV + Needs-based life & health cover
 *   8. Inflation      — Purchasing power erosion over time
 */

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import axiosInstance from "../../api/axios";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";

// ── Formatters ─────────────────────────────────────────────────────────────

const fmt  = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const fmtS = (v: number) => {
  if (v >= 1_00_00_000) return `₹${(v / 1_00_00_000).toFixed(2)} Cr`;
  if (v >= 1_00_000)    return `₹${(v / 1_00_000).toFixed(2)} L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

// ── Shared slider ───────────────────────────────────────────────────────────

const Slider = ({
  label, value, min, max, step, display, onChange, note,
}: {
  label: string; value: number; min: number; max: number;
  step: number; display: string; onChange: (v: number) => void; note?: string;
}) => (
  <div>
    <div className="flex justify-between items-center mb-1">
      <label className="text-xs font-medium text-gray-600">{label}</label>
      <span className="text-xs font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded">{display}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full accent-primary h-1.5 rounded-full cursor-pointer" />
    {note && <p className="text-[10px] text-gray-400 mt-0.5">{note}</p>}
  </div>
);

const ResultRow = ({ label, value, sub, highlight }: {
  label: string; value: string; sub?: string; highlight?: boolean;
}) => (
  <div className={`flex justify-between items-center py-2.5 border-b border-gray-50 last:border-0
    ${highlight ? "bg-primary/5 -mx-2 px-2 rounded-lg" : ""}`}>
    <div>
      <p className={`text-xs font-medium ${highlight ? "text-primary" : "text-gray-700"}`}>{label}</p>
      {sub && <p className="text-[10px] text-gray-400">{sub}</p>}
    </div>
    <p className={`text-sm font-bold ${highlight ? "text-primary" : "text-gray-900"}`}>{value}</p>
  </div>
);

// ══════════════════════════════════════════════════════════════════════════════
// 1. RETIREMENT CALCULATOR — Bajaj PDF formulas
// ══════════════════════════════════════════════════════════════════════════════

const RetirementCalc = ({ clientId, onPlanSaved }: { clientId?: number; onPlanSaved?: () => void }) => {
  const [saving, setSaving] = useState(false);
  const [age,            setAge]            = useState(35);
  const [retAge,         setRetAge]         = useState(60);
  const [lifeExpectancy, setLifeExpectancy] = useState(85);
  const [retExpense,     setRetExpense]     = useState(50_000);
  const [currentSav,     setCurrentSav]     = useState(10_000);   // monthly SIP
  const [inflation,      setInflation]      = useState(6);
  const [preROR,         setPreROR]         = useState(12);
  const [postROR,        setPostROR]        = useState(8);

  const result = useMemo(() => {
    const yearsToRetire    = retAge - age;                          // accumulation years
    const yearsInRetirement = lifeExpectancy - retAge;              // drawdown years (YIR)
    if (yearsToRetire <= 0 || yearsInRetirement <= 0) return null;

    const inf  = inflation / 100;
    const pre  = preROR   / 100;
    const post = postROR  / 100;

    // Step 1: Inflated monthly expense at retirement
    // = RetirementExpense * (1 + Inflation)^yearsToRetire
    const inflatedExpense = retExpense * Math.pow(1 + inf, yearsToRetire);

    // Step 2: Retirement Corpus — PV of growing annuity
    // = InflatedExpense * 12 * ((1 - ((1+Inf)/(1+PostROR))^YIR) / (PostROR - Inf))
    let retCorpus: number;
    if (Math.abs(post - inf) < 0.0001) {
      // Edge case: PostROR ≈ Inflation → use limit formula
      retCorpus = inflatedExpense * 12 * yearsInRetirement / (1 + post);
    } else {
      retCorpus = inflatedExpense * 12
        * ((1 - Math.pow((1 + inf) / (1 + post), yearsInRetirement))
          / (post - inf));
    }

    // Step 3: Future value of current monthly savings at retirement
    // = CurrentSav * 12 * (((1 + PreROR)^yearsToRetire - 1) / PreROR)
    // (annual SIP FV — simplified annual compounding)
    const savingsRY = currentSav * 12
      * ((Math.pow(1 + pre, yearsToRetire) - 1) / pre);

    // Step 4: Shortage at retirement
    const shortageRY = Math.max(0, retCorpus - savingsRY);

    // Step 5: Lumpsum needed today to cover shortage
    // = ShortageRY / (1 + PreROR)^yearsToRetire  [PV of lumpsum]
    const lumpsum = shortageRY / Math.pow(1 + pre, yearsToRetire);

    // Step 6: Annual SIP required to cover shortage
    // = ShortageRY / (((1+PreROR)^yearsToRetire - 1) / PreROR)
    // Monthly SIP = annual / 12
    const annualFVFactor = (Math.pow(1 + pre, yearsToRetire) - 1) / pre;
    const sipRequired    = (shortageRY / annualFVFactor) / 12;

    // Projection data for chart
    const chartData = [];
    for (let y = 0; y <= yearsToRetire; y++) {
      const sav = currentSav * 12 * ((Math.pow(1 + pre, y) - 1) / pre);
      const target = retCorpus; // constant target line
      chartData.push({ year: y, savings: Math.round(sav), target: Math.round(target) });
    }

    return {
      yearsToRetire, yearsInRetirement,
      inflatedExpense, retCorpus, savingsRY, shortageRY,
      lumpsum, sipRequired: Math.max(0, sipRequired),
      chartData,
    };
  }, [age, retAge, lifeExpectancy, retExpense, currentSav, inflation, preROR, postROR]);

  return (
    <div className="space-y-5">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700">
        <strong>Formula:</strong> Retirement Corpus uses PV of Growing Annuity with separate Pre-retirement &amp; Post-retirement returns.
        SIP uses FV annuity formula. <span className="text-blue-500">(Source: Bajaj Capital Calculator Spec)</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inputs */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Inputs</p>
          <Slider label="Current Age" value={age} min={18} max={75} step={1}
            display={`${age} yrs`} onChange={v => { setAge(v); if (v >= retAge) setRetAge(v+1); }} />
          <Slider label="Retirement Age" value={retAge} min={age+1} max={80} step={1}
            display={`${retAge} yrs`} onChange={setRetAge} />
          <Slider label="Life Expectancy" value={lifeExpectancy} min={retAge+1} max={100} step={1}
            display={`${lifeExpectancy} yrs`} onChange={setLifeExpectancy}
            note="YearsInRetirement = LifeExpectancy − RetirementAge" />
          <Slider label="Monthly Expense Required at Retirement (today's ₹)" value={retExpense}
            min={10000} max={500000} step={5000} display={fmt(retExpense)} onChange={setRetExpense} />
          <Slider label="Current Monthly Savings / SIP" value={currentSav}
            min={0} max={200000} step={1000} display={fmt(currentSav)} onChange={setCurrentSav} />
          <Slider label="Inflation Rate" value={inflation} min={2} max={15} step={0.5}
            display={`${inflation}%`} onChange={setInflation} />
          <Slider label="Pre-Retirement Return (PreROR)" value={preROR} min={4} max={25} step={0.5}
            display={`${preROR}%`} onChange={setPreROR}
            note="Expected return during accumulation phase" />
          <Slider label="Post-Retirement Return (PostROR)" value={postROR} min={4} max={20} step={0.5}
            display={`${postROR}%`} onChange={setPostROR}
            note="Expected return during drawdown phase" />
        </div>

        {/* Results */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Calculated Values</p>

          {result ? (
            <>
              {/* Key corpus card */}
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Retirement Corpus Required</p>
                <p className="text-3xl font-extrabold text-primary">{fmtS(result.retCorpus)}</p>
                <p className="text-xs text-gray-400 mt-1">
                  To sustain ₹{fmt(result.inflatedExpense)}/mo for {result.yearsInRetirement} yrs
                </p>
              </div>

              <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-0">
                <ResultRow label="Years to Retirement"       value={`${result.yearsToRetire} years`} />
                <ResultRow label="Years in Retirement"       value={`${result.yearsInRetirement} years`} />
                <ResultRow label="Inflated Monthly Expense"  value={fmt(result.inflatedExpense)}
                  sub={`${retExpense.toLocaleString("en-IN")} × (1+${inflation}%)^${result.yearsToRetire}`} />
                <ResultRow label="Corpus from Current SIP"   value={fmtS(result.savingsRY)} />
                <ResultRow label="Shortage at Retirement"    value={fmtS(result.shortageRY)}
                  highlight={result.shortageRY > 0} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Lumpsum Needed Today</p>
                  <p className="text-xl font-extrabold text-green-700">{fmtS(result.lumpsum)}</p>
                  <p className="text-[10px] text-gray-400 mt-1">To cover shortage as lumpsum</p>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Additional SIP Needed</p>
                  <p className="text-xl font-extrabold text-blue-700">{fmt(result.sipRequired)}/mo</p>
                  <p className="text-[10px] text-gray-400 mt-1">Over &amp; above current SIP</p>
                </div>
              </div>

              {/* Projection chart */}
              <div>
                <p className="text-xs font-semibold text-gray-500 mb-2">Savings Growth vs Target</p>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={result.chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                    <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={52} tickLine={false} />
                    <Tooltip formatter={(v) => fmtS(Number(v))} contentStyle={{ fontSize: 11 }} />
                    <Legend wrapperStyle={{ fontSize: 10 }}
                      formatter={v => v === "savings" ? "Projected Savings" : "Target Corpus"} />
                    <Line type="monotone" dataKey="target"  stroke="#E5E7EB" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="savings" stroke="#ED1C25" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              {/* Save as Plan */}
              {clientId && result && (
                <button
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await axiosInstance.post(`/clients/${clientId}/plans`, {
                        currentAge:     age,
                        retirementAge:  retAge,
                        monthlyExpense: retExpense,
                        inflationRate:  inflation,
                        expectedReturn: preROR,
                        currentSavings: currentSav * 12,
                        // Bajaj extras
                        lifeExpectancy:        lifeExpectancy,
                        postRetirementReturn:  postROR,
                        shortageAtRetirement:  result.shortageRY,
                        lumpsumRequired:       result.lumpsum,
                        additionalSipRequired: result.sipRequired,
                        yearsInRetirement:     result.yearsInRetirement,
                        calculatorSource:      "BAJAJ",
                      });
                      toast.success("Retirement plan saved ✓");
                      onPlanSaved?.();
                    } catch (e: any) {
                      toast.error(e?.response?.data?.message || "Save failed");
                    } finally { setSaving(false); }
                  }}
                  className="w-full bg-primary text-white font-semibold text-sm py-3 rounded-xl hover:bg-red-700 transition disabled:opacity-60"
                >
                  {saving ? "⏳ Saving..." : "💾 Save as Retirement Plan"}
                </button>
              )}
            </>
          ) : (
            <p className="text-gray-400 text-sm text-center py-8">Adjust inputs to see results</p>
          )}
        </div>
      </div>
    </div>
  );
};

// GoalCalc and EducationCalc moved to GoalCalculators.tsx (Financial Goals tab)
// ──────────────────────────────────────────────────────────────────────────────

// ══════════════════════════════════════════════════════════════════════════════
// 2. EMI CALCULATOR — with Down Payment + full amortization
// ══════════════════════════════════════════════════════════════════════════════

const EMICalc = () => {
  const [loanAmt,   setLoanAmt]   = useState(25_00_000);
  const [downPay,   setDownPay]   = useState(5_00_000);
  const [intRate,   setIntRate]   = useState(8.5);
  const [years,     setYears]     = useState(20);
  const [loanType,  setLoanType]  = useState("Home Loan");

  const result = useMemo(() => {
    // NLoanAmt = LoanAmt - DownPay
    const nLoan  = Math.max(0, loanAmt - downPay);
    const r      = intRate / 12 / 100;
    const n      = years * 12;

    if (nLoan === 0 || r === 0) return null;

    // EMI = (NLoanAmt × r × (1+r)^n) / ((1+r)^n − 1)
    const emi = nLoan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);

    const totalPayment  = emi * n;
    const totalInterest = totalPayment - nLoan;

    // Full amortization schedule (yearly summary)
    const yearlyData = [];
    let balance = nLoan;
    for (let y = 1; y <= years; y++) {
      let principal = 0, interest = 0;
      for (let m = 0; m < 12; m++) {
        const intPart = balance * r;
        const prinPart = Math.min(emi - intPart, balance);
        interest  += intPart;
        principal += prinPart;
        balance   -= prinPart;
        if (balance <= 0) break;
      }
      yearlyData.push({
        year: y,
        principal: Math.round(principal),
        interest:  Math.round(interest),
        balance:   Math.max(0, Math.round(balance)),
      });
    }

    return { nLoan, emi, totalPayment, totalInterest, yearlyData };
  }, [loanAmt, downPay, intRate, years]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Loan Type</label>
            <select value={loanType} onChange={e => setLoanType(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary">
              {["Home Loan","Car Loan","Personal Loan","Education Loan","Business Loan"].map(t => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <Slider label="Loan Amount (₹)" value={loanAmt} min={100000} max={50000000} step={100000}
            display={fmtS(loanAmt)} onChange={setLoanAmt} />
          <Slider label="Down Payment (₹)" value={downPay} min={0} max={loanAmt} step={50000}
            display={fmtS(downPay)} onChange={setDownPay}
            note={`Net Loan = ${fmtS(Math.max(0, loanAmt - downPay))}`} />
          <Slider label="Annual Interest Rate" value={intRate} min={4} max={24} step={0.1}
            display={`${intRate}%`} onChange={setIntRate} />
          <Slider label="Loan Tenure" value={years} min={1} max={30} step={1}
            display={`${years} years (${years * 12} months)`} onChange={setYears} />

          {result && (
            <>
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Monthly EMI</p>
                <p className="text-3xl font-extrabold text-primary">{fmt(Math.round(result.emi))}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { l: "Principal",     v: fmtS(result.nLoan),         c: "text-blue-600" },
                  { l: "Total Interest",v: fmtS(result.totalInterest),  c: "text-red-500"  },
                  { l: "Total Payable", v: fmtS(result.totalPayment),   c: "text-gray-900" },
                ].map(({ l, v, c }) => (
                  <div key={l} className="bg-gray-50 rounded-xl p-2.5 text-center border border-gray-100">
                    <p className="text-[10px] text-gray-400">{l}</p>
                    <p className={`text-xs font-bold mt-0.5 ${c}`}>{v}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {result && (
          <div className="space-y-4">
            <p className="text-xs font-semibold text-gray-500">Principal vs Interest Paid (Yearly)</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={result.yearlyData} margin={{ top: 0, right: 8, left: -10, bottom: 0 }} barSize={8}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
                <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={52} tickLine={false} />
                <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="principal" name="Principal" fill="#3B82F6" radius={[2,2,0,0]} />
                <Bar dataKey="interest"  name="Interest"  fill="#EF4444" radius={[2,2,0,0]} />
              </BarChart>
            </ResponsiveContainer>

            {/* Amortization table — first 6 months */}
            <div>
              <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Repayment Schedule (first 5 years)</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[10px] text-gray-400 border-b border-gray-100">
                    {["Year","Principal","Interest","Balance"].map(h => (
                      <th key={h} className="pb-1 text-right font-medium first:text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.yearlyData.slice(0, 5).map(r => (
                    <tr key={r.year} className="border-b border-gray-50 last:border-0">
                      <td className="py-1 text-gray-600">{r.year}</td>
                      <td className="py-1 text-right text-blue-600 font-medium">{fmtS(r.principal)}</td>
                      <td className="py-1 text-right text-red-500 font-medium">{fmtS(r.interest)}</td>
                      <td className="py-1 text-right text-gray-700 font-bold">{fmtS(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 5. INVESTMENT GROWTH CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const InvestmentGrowthCalc = () => {
  const [currentME,   setCurrentME]   = useState(20_00_000);
  const [currentFI,   setCurrentFI]   = useState(5_00_000);
  const [expRetME,    setExpRetME]     = useState(12);
  const [expRetFI,    setExpRetFI]     = useState(6);
  const [years,       setYears]        = useState(10);

  const result = useMemo(() => {
    const rME = expRetME / 100;
    const rFI = expRetFI / 100;

    // Maturity Value of MF/Equity = CurrentValueME * (1 + ExpRetME)^Years
    const maturityME  = currentME * Math.pow(1 + rME, years);
    // Maturity Value of FI = CurrentValueFI * (1 + ExpectedRetFI)^Years
    const maturityFI  = currentFI * Math.pow(1 + rFI, years);
    // Total = ME + FI
    const total       = maturityME + maturityFI;

    // Year-wise growth
    const chartData = Array.from({ length: years + 1 }, (_, y) => ({
      year: y,
      equity: Math.round(currentME * Math.pow(1 + rME, y)),
      fixed:  Math.round(currentFI * Math.pow(1 + rFI, y)),
      total:  Math.round(currentME * Math.pow(1 + rME, y) + currentFI * Math.pow(1 + rFI, y)),
    }));

    const totalInvested = currentME + currentFI;
    const totalGain     = total - totalInvested;
    const xirr          = ((total / totalInvested) ** (1 / years) - 1) * 100;

    return { maturityME, maturityFI, total, chartData, totalInvested, totalGain, xirr };
  }, [currentME, currentFI, expRetME, expRetFI, years]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Current Value — MF / Equity (₹)" value={currentME}
            min={0} max={50000000} step={100000} display={fmtS(currentME)} onChange={setCurrentME} />
          <Slider label="Expected Return — MF / Equity" value={expRetME}
            min={4} max={25} step={0.5} display={`${expRetME}%`} onChange={setExpRetME} />
          <Slider label="Current Value — Fixed Income (₹)" value={currentFI}
            min={0} max={20000000} step={100000} display={fmtS(currentFI)} onChange={setCurrentFI} />
          <Slider label="Expected Return — Fixed Income" value={expRetFI}
            min={2} max={15} step={0.5} display={`${expRetFI}%`} onChange={setExpRetFI} />
          <Slider label="Investment Horizon" value={years}
            min={1} max={30} step={1} display={`${years} years`} onChange={setYears} />

          {/* Summary */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Total Portfolio Value in {years} Years</p>
            <p className="text-3xl font-extrabold text-primary">{fmtS(result.total)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { l: "MF/Equity Value",      v: fmtS(result.maturityME),  c: "text-green-600" },
              { l: "Fixed Income Value",    v: fmtS(result.maturityFI),  c: "text-blue-600"  },
              { l: "Total Invested",        v: fmtS(result.totalInvested), c: "text-gray-700" },
              { l: `Gain (Blended ${result.xirr.toFixed(1)}%)`, v: fmtS(result.totalGain), c: "text-primary" },
            ].map(({ l, v, c }) => (
              <div key={l} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                <p className="text-[10px] text-gray-400">{l}</p>
                <p className={`text-xs font-bold mt-0.5 ${c}`}>{v}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-gray-500 mb-3">Portfolio Growth Over {years} Years</p>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={result.chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false}
                label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 9, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={56} tickLine={false} />
              <Tooltip formatter={(v) => fmtS(Number(v))} labelFormatter={y => `Year ${y}`} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
                formatter={v => v === "equity" ? "MF/Equity" : v === "fixed" ? "Fixed Income" : "Total"} />
              <Line type="monotone" dataKey="equity" stroke="#10B981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="fixed"  stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="total"  stroke="#ED1C25" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 6. WHAT-IF SIMULATOR
// ══════════════════════════════════════════════════════════════════════════════

interface WhatIfProps {
  baseCurrentAge?: number; baseRetirementAge?: number;
  baseMonthlySavings?: number; baseCurrentSavings?: number;
  baseExpectedReturn?: number; baseMonthlyExpense?: number;
  baseInflationRate?: number;
}

const WhatIfCalc = ({
  baseCurrentAge = 30, baseRetirementAge = 60,
  baseMonthlySavings = 15_000, baseCurrentSavings = 5_00_000,
  baseExpectedReturn = 12, baseMonthlyExpense = 50_000,
  baseInflationRate = 6,
}: WhatIfProps) => {
  const [currentAge,     setCurrentAge]     = useState(baseCurrentAge);
  const [retirementAge,  setRetirementAge]  = useState(baseRetirementAge);
  const [monthlySavings, setMonthlySavings] = useState(baseMonthlySavings);
  const [currentSavings, setCurrentSavings] = useState(baseCurrentSavings);
  const [expectedReturn, setExpectedReturn] = useState(baseExpectedReturn);
  const [monthlyExpense, setMonthlyExpense] = useState(baseMonthlyExpense);

  function calcCorpus(cAge: number, rAge: number, mSav: number, cSav: number, ret: number, exp: number) {
    const years = rAge - cAge; if (years <= 0) return { corpus: 0, needed: 0, gap: 0 };
    const inf = baseInflationRate / 100; const r = ret / 100; const mr = r / 12; const months = years * 12;
    const fvSav = cSav * Math.pow(1 + r, years);
    const fvSIP = mSav > 0 ? mSav * ((Math.pow(1 + mr, months) - 1) / mr) : 0;
    const corpus = Math.round(fvSav + fvSIP);
    const futureExp = exp * Math.pow(1 + inf, years);
    const needed = Math.round(futureExp * 12 * 25);
    return { corpus, needed, gap: needed - corpus };
  }

  const base    = calcCorpus(baseCurrentAge, baseRetirementAge, baseMonthlySavings, baseCurrentSavings, baseExpectedReturn, baseMonthlyExpense);
  const current = calcCorpus(currentAge, retirementAge, monthlySavings, currentSavings, expectedReturn, monthlyExpense);
  const diff    = current.corpus - base.corpus;

  const reset = () => {
    setCurrentAge(baseCurrentAge); setRetirementAge(baseRetirementAge);
    setMonthlySavings(baseMonthlySavings); setCurrentSavings(baseCurrentSavings);
    setExpectedReturn(baseExpectedReturn); setMonthlyExpense(baseMonthlyExpense);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">Move sliders to see how each variable impacts the retirement corpus instantly.</p>
        <button onClick={reset} className="text-xs text-primary hover:underline font-medium">↺ Reset to plan values</button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Current Age" value={currentAge} min={20} max={70} step={1}
            display={`${currentAge} yrs`} onChange={v => { setCurrentAge(v); if (v >= retirementAge) setRetirementAge(v+1); }} />
          <Slider label="Retirement Age" value={retirementAge} min={currentAge+1} max={80} step={1}
            display={`${retirementAge} yrs`} onChange={setRetirementAge} />
          <Slider label="Monthly SIP" value={monthlySavings} min={0} max={200000} step={500}
            display={`${fmtS(monthlySavings)}/mo`} onChange={setMonthlySavings} />
          <Slider label="Current Savings" value={currentSavings} min={0} max={10000000} step={10000}
            display={fmtS(currentSavings)} onChange={setCurrentSavings} />
          <Slider label="Expected Return" value={expectedReturn} min={4} max={25} step={0.5}
            display={`${expectedReturn}%`} onChange={setExpectedReturn} />
          <Slider label="Monthly Expense Today" value={monthlyExpense} min={10000} max={500000} step={5000}
            display={`${fmtS(monthlyExpense)}/mo`} onChange={setMonthlyExpense} />
        </div>
        <div className="space-y-4">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Projected Corpus</p>
            <p className="text-3xl font-extrabold text-primary">{fmtS(current.corpus)}</p>
            <p className="text-xs text-gray-400 mt-1">{retirementAge - currentAge} years to retire</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-center">
              <p className="text-[10px] text-gray-400">Target Needed</p>
              <p className="text-sm font-bold text-gray-900">{fmtS(current.needed)}</p>
            </div>
            <div className={`rounded-xl p-3 border text-center ${current.gap > 0 ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"}`}>
              <p className="text-[10px] text-gray-400">{current.gap > 0 ? "Shortfall" : "Surplus"}</p>
              <p className={`text-sm font-bold ${current.gap > 0 ? "text-red-600" : "text-green-600"}`}>
                {current.gap > 0 ? "-" : "+"}{fmtS(Math.abs(current.gap))}
              </p>
            </div>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
            <p className="text-xs font-semibold text-gray-600 mb-1">vs. Original Plan</p>
            <p className={`text-xl font-extrabold ${diff >= 0 ? "text-green-600" : "text-red-500"}`}>
              {diff >= 0 ? "+" : ""}{fmtS(diff)}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {diff > 0 ? "Your changes build more wealth." : diff < 0 ? "Your changes reduce projected corpus." : "No change."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 7. INSURANCE NEED CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const InsuranceCalc = () => {
  const [annualIncome,    setAnnualIncome]    = useState(12_00_000);
  const [age,             setAge]             = useState(35);
  const [retirementAge,   setRetirementAge]   = useState(60);
  const [dependents,      setDependents]      = useState(2);
  const [existingCover,   setExistingCover]   = useState(0);
  const [outstandingLoan, setOutstandingLoan] = useState(20_00_000);
  const [currentSavings,  setCurrentSavings]  = useState(10_00_000);
  const [cityTier,        setCityTier]        = useState<"metro"|"tier2">("metro");

  const yearsToRetire = Math.max(retirementAge - age, 1);
  const multiplier    = dependents >= 3 ? 15 : dependents === 2 ? 12 : 10;
  const hlvCover      = annualIncome * multiplier;
  const needsBased    = Math.max(0, (annualIncome * yearsToRetire * 0.7) + outstandingLoan - currentSavings);
  const recommended   = Math.max(0, Math.max(hlvCover, needsBased) - existingCover);
  const healthCover   = cityTier === "metro" ? (dependents >= 3 ? 10_00_000 : 5_00_000) : (dependents >= 3 ? 5_00_000 : 3_00_000);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Annual Income" value={annualIncome} min={200000} max={10000000} step={50000}
            display={fmtS(annualIncome)} onChange={setAnnualIncome} />
          <Slider label="Current Age" value={age} min={20} max={65} step={1}
            display={`${age} yrs`} onChange={setAge} />
          <Slider label="Retirement Age" value={retirementAge} min={age+1} max={75} step={1}
            display={`${retirementAge} yrs`} onChange={setRetirementAge} />
          <Slider label="Dependents" value={dependents} min={0} max={6} step={1}
            display={`${dependents}`} onChange={setDependents} />
          <Slider label="Outstanding Loans" value={outstandingLoan} min={0} max={20000000} step={100000}
            display={fmtS(outstandingLoan)} onChange={setOutstandingLoan} />
          <Slider label="Existing Savings" value={currentSavings} min={0} max={10000000} step={100000}
            display={fmtS(currentSavings)} onChange={setCurrentSavings} />
          <Slider label="Existing Life Cover" value={existingCover} min={0} max={20000000} step={100000}
            display={fmtS(existingCover)} onChange={setExistingCover} />
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">City Tier</label>
            <select value={cityTier} onChange={e => setCityTier(e.target.value as "metro"|"tier2")}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary">
              <option value="metro">Metro (Mumbai, Delhi, Bangalore, Chennai)</option>
              <option value="tier2">Tier 2 / Tier 3 City</option>
            </select>
          </div>
        </div>
        <div className="space-y-4">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
            <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Life Insurance Need</p>
            {[
              { label: "HLV Method",        value: hlvCover,   desc: `Income × ${multiplier}x` },
              { label: "Needs-Based",        value: needsBased, desc: "Income repl. + loans − savings" },
              { label: "Existing Cover",     value: existingCover, desc: "Already covered" },
            ].map(({ label, value, desc }) => (
              <div key={label} className="flex justify-between items-start py-2 border-b border-primary/10 last:border-0">
                <div><p className="text-xs font-medium text-gray-700">{label}</p><p className="text-[10px] text-gray-400">{desc}</p></div>
                <p className="text-sm font-bold text-gray-900">{fmtS(value)}</p>
              </div>
            ))}
            <div className="mt-3 pt-2">
              <p className="text-xs text-gray-500 mb-1">Additional Cover Recommended</p>
              <p className="text-2xl font-extrabold text-primary">{fmtS(recommended)}</p>
              <p className="text-[10px] text-gray-400 mt-1">Pure term plan for {yearsToRetire} years.</p>
            </div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">Health Insurance</p>
            <p className="text-2xl font-extrabold text-green-700">{fmtS(healthCover)}</p>
            <p className="text-xs text-gray-500 mt-1">
              Family floater for {dependents + 1} member{dependents > 0 ? "s" : ""} in {cityTier === "metro" ? "a metro" : "Tier 2/3"} city.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 8. INFLATION IMPACT CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const InflationCalc = () => {
  const [amount,    setAmount]    = useState(1_00_000);
  const [inflation, setInflation] = useState(6);
  const [years,     setYears]     = useState(20);

  const data = useMemo(() => Array.from({ length: years + 1 }, (_, y) => ({
    year:    y,
    real:    Math.round(amount / Math.pow(1 + inflation / 100, y)),
    nominal: Math.round(amount * Math.pow(1 + inflation / 100, y)),
  })), [amount, inflation, years]);

  const last = data[data.length - 1];
  const loss = ((amount - last.real) / amount * 100).toFixed(1);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Amount Today (₹)" value={amount} min={10000} max={10000000} step={10000}
            display={fmtS(amount)} onChange={setAmount} />
          <Slider label="Inflation Rate" value={inflation} min={2} max={15} step={0.5}
            display={`${inflation}%`} onChange={setInflation} />
          <Slider label="Years" value={years} min={1} max={40} step={1}
            display={`${years} years`} onChange={setYears} />
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Purchasing Power After {years} Years</p>
            <p className="text-2xl font-extrabold text-red-600">{fmtS(last.real)}</p>
            <p className="text-xs text-gray-500 mt-1">{loss}% purchasing power lost</p>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">You'll Need in {years} Years</p>
            <p className="text-2xl font-extrabold text-blue-600">{fmtS(last.nominal)}</p>
            <p className="text-xs text-gray-500 mt-1">To match today's {fmtS(amount)} value</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
            <p className="text-xs font-bold text-gray-600">Real-Life Impact in {years} Years</p>
            {[
              { item: "This amount", today: amount, future: last.nominal },
              { item: "Child's Education (₹10L today)", today: 10_00_000, future: Math.round(10_00_000 * Math.pow(1+inflation/100, years)) },
              { item: "House worth ₹50L today",   today: 50_00_000, future: Math.round(50_00_000 * Math.pow(1+inflation/100, years)) },
            ].map(ex => (
              <div key={ex.item} className="flex justify-between text-xs">
                <span className="text-gray-500 flex-1">{ex.item}</span>
                <span className="font-bold text-red-500">{fmtS(ex.future)}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-3">Real vs Nominal Value</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={56} tickLine={false} />
              <Tooltip formatter={(v) => fmtS(Number(v))} labelFormatter={y => `Year ${y}`} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} formatter={v => v === "nominal" ? "Nominal (need)" : "Real (power)"} />
              <Line type="monotone" dataKey="nominal" stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="real"    stroke="#EF4444" strokeWidth={2} dot={false} strokeDasharray="5 4" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// MAIN TABBED CONTAINER
// ══════════════════════════════════════════════════════════════════════════════

// Goal & Education calculators moved to Financial Goals tab (GoalCalculators.tsx)
type CalcTab = "emi" | "investment" | "whatif" | "insurance" | "inflation";

const TABS: { key: CalcTab; icon: string; label: string }[] = [
  { key: "emi",        icon: "🏦", label: "EMI"          },
  { key: "investment", icon: "📈", label: "Investment"   },
  { key: "whatif",     icon: "🔮", label: "What-If"      },
  { key: "insurance",  icon: "🛡️", label: "Insurance"    },
  { key: "inflation",  icon: "📉", label: "Inflation"    },
];

interface BajajProps extends WhatIfProps {
  clientId?: number;
  onPlanSaved?: () => void;
}

const BajajCalculators = ({
  baseCurrentAge, baseRetirementAge, baseMonthlySavings,
  baseCurrentSavings, baseExpectedReturn, baseMonthlyExpense, baseInflationRate,
  clientId, onPlanSaved,
}: BajajProps) => {
  const [active, setActive] = useState<CalcTab>("emi");

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      {/* Header */}
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">🇮🇳</span>
        <h3 className="text-sm font-bold text-gray-900">Financial Calculators</h3>
        <span className="ml-auto text-[10px] text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
          Bajaj Capital Official Formulas
        </span>
      </div>
      <p className="text-xs text-gray-400 mb-4">
        EMI, Investment Growth, What-If, Insurance &amp; Inflation. Goal &amp; Education calculators are in the Financial Goals tab.
      </p>

      {/* Scrollable tab bar */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-5 overflow-x-auto no-scrollbar">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setActive(t.key)}
            className={`flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold px-3 py-2 rounded-lg transition flex-shrink-0
              ${active === t.key ? "bg-white text-primary shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {active === "emi"        && <EMICalc />}
      {active === "investment" && <InvestmentGrowthCalc />}
      {active === "whatif"     && (
        <WhatIfCalc
          baseCurrentAge={baseCurrentAge} baseRetirementAge={baseRetirementAge}
          baseMonthlySavings={baseMonthlySavings} baseCurrentSavings={baseCurrentSavings}
          baseExpectedReturn={baseExpectedReturn} baseMonthlyExpense={baseMonthlyExpense}
          baseInflationRate={baseInflationRate}
        />
      )}
      {active === "insurance"  && <InsuranceCalc />}
      {active === "inflation"  && <InflationCalc />}
    </div>
  );
};

export default BajajCalculators;
