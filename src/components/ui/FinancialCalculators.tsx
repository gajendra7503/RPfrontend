import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
} from "recharts";

// ── Formatters ────────────────────────────────────────────────────────────────

const fmt = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return fmt(v);
};

// ── Slider ────────────────────────────────────────────────────────────────────

const Slider = ({ label, value, min, max, step, unit = "", onChange }: {
  label: string; value: number; min: number; max: number;
  step: number; unit?: string; onChange: (v: number) => void;
}) => {
  const [inputVal, setInputVal] = useState(String(value));
  const [editing,  setEditing]  = useState(false);
  const syncedDisplay = editing ? inputVal : String(value);

  const commit = (raw: string) => {
    const n = parseFloat(raw);
    if (!isNaN(n)) {
      const clamped = Math.min(max, Math.max(min, n));
      onChange(clamped);
      setInputVal(String(clamped));
    } else {
      setInputVal(String(value));
    }
    setEditing(false);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <label className="text-xs font-medium text-gray-600">{label}</label>
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={syncedDisplay}
            onFocus={() => { setEditing(true); setInputVal(String(value)); }}
            onChange={e => setInputVal(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-20 text-xs font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md text-right border border-transparent focus:border-primary focus:bg-white focus:outline-none transition"
          />
          {unit && <span className="text-xs text-gray-500">{unit}</span>}
        </div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => { onChange(Number(e.target.value)); setInputVal(e.target.value); }}
        className="w-full accent-primary h-1.5 rounded-full cursor-pointer" />
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 1. INSURANCE NEED CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const InsuranceCalculator = () => {
  const [annualIncome,    setAnnualIncome]    = useState(1_200_000);
  const [age,             setAge]             = useState(35);
  const [retirementAge,   setRetirementAge]   = useState(60);
  const [dependents,      setDependents]      = useState(2);
  const [existingCover,   setExistingCover]   = useState(0);
  const [outstandingLoan, setOutstandingLoan] = useState(2_000_000);
  const [currentSavings,  setCurrentSavings]  = useState(1_000_000);
  const [cityTier,        setCityTier]        = useState<"metro"|"tier2">("metro");

  const yearsToRetire = Math.max(retirementAge - age, 1);

  // HLV Method: Income × Years to retirement × income multiplier
  const multiplier = dependents >= 3 ? 15 : dependents === 2 ? 12 : 10;
  const hlvCover   = annualIncome * multiplier;

  // Needs-based: income replacement + loans - savings
  const needsBased = (annualIncome * yearsToRetire * 0.7) + outstandingLoan - currentSavings;

  // Recommended = higher of the two - existing cover
  const recommended = Math.max(0, Math.max(hlvCover, needsBased) - existingCover);

  // Health insurance recommendation
  const healthCover = cityTier === "metro"
    ? dependents >= 3 ? 1_000_000 : 500_000
    : dependents >= 3 ? 500_000   : 300_000;

  return (
    <div className="space-y-5">
      <p className="text-xs text-gray-400">
        Calculates recommended life & health insurance using the <strong>Human Life Value (HLV)</strong> and <strong>Needs Analysis</strong> methods.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-4">
          <Slider label="Annual Income (₹)" value={annualIncome} min={200000} max={10000000} step={50000}
            unit="₹" onChange={setAnnualIncome} />
          <Slider label="Current Age" value={age} min={20} max={65} step={1}
            unit="yrs" onChange={setAge} />
          <Slider label="Retirement Age" value={retirementAge} min={age + 1} max={75} step={1}
            unit="yrs" onChange={setRetirementAge} />
          <Slider label="Dependents" value={dependents} min={0} max={6} step={1}
            onChange={setDependents} />
          <Slider label="Outstanding Loans (₹)" value={outstandingLoan} min={0} max={20000000} step={100000}
            unit="₹" onChange={setOutstandingLoan} />
          <Slider label="Existing Savings (₹)" value={currentSavings} min={0} max={10000000} step={100000}
            unit="₹" onChange={setCurrentSavings} />
          <Slider label="Existing Life Cover (₹)" value={existingCover} min={0} max={20000000} step={100000}
            unit="₹" onChange={setExistingCover} />
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">City Tier</label>
            <select value={cityTier} onChange={e => setCityTier(e.target.value as any)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary">
              <option value="metro">Metro (Mumbai, Delhi, Bangalore, Chennai)</option>
              <option value="tier2">Tier 2 / Tier 3 City</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {/* Life Insurance Result */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
            <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Life Insurance</p>
            <div className="space-y-3">
              {[
                { label: "HLV Method",         value: hlvCover,   desc: `Income × ${multiplier}x multiplier` },
                { label: "Needs-Based Method",  value: Math.max(0, needsBased), desc: "Income replacement + loans − savings" },
                { label: "Existing Cover",      value: existingCover, desc: "Already covered" },
              ].map(({ label, value, desc }) => (
                <div key={label} className="flex justify-between items-start">
                  <div>
                    <p className="text-xs font-medium text-gray-700">{label}</p>
                    <p className="text-[10px] text-gray-400">{desc}</p>
                  </div>
                  <p className="text-sm font-bold text-gray-900">{fmtShort(value)}</p>
                </div>
              ))}
              <div className="border-t border-primary/20 pt-3">
                <div className="flex justify-between items-center">
                  <p className="text-sm font-bold text-gray-800">Additional Cover Needed</p>
                  <p className="text-xl font-extrabold text-primary">{fmtShort(recommended)}</p>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  Consider a pure term plan for {yearsToRetire} years.
                  Premiums are lower when bought young.
                </p>
              </div>
            </div>
          </div>

          {/* Health Insurance Result */}
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">Health Insurance</p>
            <p className="text-2xl font-extrabold text-green-700">{fmtShort(healthCover)}</p>
            <p className="text-xs text-gray-500 mt-1">
              Recommended family floater for {dependents + 1} member{dependents > 0 ? "s" : ""} in {cityTier === "metro" ? "a metro" : "a Tier 2/3"} city.
              Consider a top-up plan to enhance cover cost-effectively.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 2. LOAN EMI CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const LoanEMICalculator = () => {
  const [loanAmount,   setLoanAmount]   = useState(2_500_000);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenureYears,  setTenureYears]  = useState(20);
  const [loanType,     setLoanType]     = useState("Home Loan");

  const months    = tenureYears * 12;
  const mr        = interestRate / 12 / 100;
  const emi       = mr === 0 ? loanAmount / months
    : loanAmount * mr * Math.pow(1 + mr, months) / (Math.pow(1 + mr, months) - 1);
  const totalPay  = emi * months;
  const totalInt  = totalPay - loanAmount;

  // Amortization — build yearly summary
  const yearlyData = useMemo(() => {
    const data = [];
    let balance = loanAmount;
    for (let y = 1; y <= tenureYears; y++) {
      let principal = 0, interest = 0;
      for (let m = 0; m < 12; m++) {
        const intPart = balance * mr;
        const prinPart = emi - intPart;
        interest  += intPart;
        principal += prinPart;
        balance   -= prinPart;
      }
      data.push({
        year:      y,
        principal: Math.round(principal),
        interest:  Math.round(interest),
        balance:   Math.max(0, Math.round(balance)),
      });
    }
    return data;
  }, [loanAmount, interestRate, tenureYears]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
          <Slider label="Loan Amount (₹)" value={loanAmount} min={100000} max={20000000} step={100000}
            unit="₹" onChange={setLoanAmount} />
          <Slider label="Interest Rate" value={interestRate} min={4} max={24} step={0.1}
            unit="% p.a." onChange={setInterestRate} />
          <Slider label="Loan Tenure" value={tenureYears} min={1} max={30} step={1}
            unit="yrs" onChange={setTenureYears} />

          {/* EMI result */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Monthly EMI</p>
            <p className="text-3xl font-extrabold text-primary">{fmt(Math.round(emi))}</p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Principal",    value: fmtShort(loanAmount), color: "text-blue-600" },
              { label: "Total Interest", value: fmtShort(totalInt), color: "text-red-500" },
              { label: "Total Payable", value: fmtShort(totalPay),  color: "text-gray-900" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-gray-50 rounded-xl p-2.5 text-center border border-gray-100">
                <p className="text-[10px] text-gray-400">{label}</p>
                <p className={`text-xs font-bold mt-0.5 ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Amortization chart */}
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-3">Principal vs Interest (Yearly)</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={yearlyData} margin={{ top: 0, right: 8, left: -10, bottom: 0 }} barSize={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 9, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 9 }} tickLine={false} tickFormatter={fmtShort} width={52} />
              <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="principal" name="Principal" fill="#3B82F6" radius={[2,2,0,0]} />
              <Bar dataKey="interest"  name="Interest"  fill="#EF4444" radius={[2,2,0,0]} />
            </BarChart>
          </ResponsiveContainer>

          {/* First 5 years amortization table */}
          <div className="mt-3">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide mb-1">Yearly Summary (first 5 years)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] text-gray-400 border-b border-gray-100">
                  {["Year","Principal","Interest","Balance"].map(h => (
                    <th key={h} className="pb-1 text-right font-medium first:text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {yearlyData.slice(0, 5).map(r => (
                  <tr key={r.year} className="border-b border-gray-50 last:border-0">
                    <td className="py-1 text-gray-600">{r.year}</td>
                    <td className="py-1 text-right text-blue-600 font-medium">{fmtShort(r.principal)}</td>
                    <td className="py-1 text-right text-red-500 font-medium">{fmtShort(r.interest)}</td>
                    <td className="py-1 text-right text-gray-700 font-bold">{fmtShort(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 3. INFLATION IMPACT CALCULATOR
// ══════════════════════════════════════════════════════════════════════════════

const InflationCalculator = () => {
  const [amount,    setAmount]    = useState(100_000);
  const [inflation, setInflation] = useState(6);
  const [years,     setYears]     = useState(20);

  const data = useMemo(() => {
    const rows = [];
    for (let y = 0; y <= years; y++) {
      const real    = amount / Math.pow(1 + inflation / 100, y);
      const nominal = amount * Math.pow(1 + inflation / 100, y);
      rows.push({ year: y, real: Math.round(real), nominal: Math.round(nominal) });
    }
    return rows;
  }, [amount, inflation, years]);

  const last = data[data.length - 1];
  const purchasingPowerLoss = ((amount - last.real) / amount * 100).toFixed(1);
  const nominalValue = last.nominal;

  // Real-life examples
  const examples = [
    { item: "Monthly Expense of today", today: amount, future: Math.round(amount * Math.pow(1 + inflation / 100, years)) },
    { item: "Child's Education (₹10L today)", today: 1_000_000, future: Math.round(1_000_000 * Math.pow(1 + inflation / 100, years)) },
    { item: "House worth ₹50L today", today: 5_000_000, future: Math.round(5_000_000 * Math.pow(1 + inflation / 100, years)) },
  ];

  return (
    <div className="space-y-5">
      <p className="text-xs text-gray-400">
        See how inflation erodes purchasing power over time — and why starting early matters.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Amount Today (₹)" value={amount} min={10000} max={10000000} step={10000}
            unit="₹" onChange={setAmount} />
          <Slider label="Inflation Rate" value={inflation} min={2} max={15} step={0.5}
            unit="% p.a." onChange={setInflation} />
          <Slider label="Years" value={years} min={1} max={40} step={1}
            unit="yrs" onChange={setYears} />

          {/* Key results */}
          <div className="space-y-3">
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <p className="text-xs text-gray-500 mb-1">Purchasing Power After {years} Years</p>
              <p className="text-2xl font-extrabold text-red-600">{fmtShort(last.real)}</p>
              <p className="text-xs text-gray-500 mt-1">
                {purchasingPowerLoss}% loss — ₹{fmtShort(amount)} today buys only {fmtShort(last.real)} worth of goods in {years} years.
              </p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <p className="text-xs text-gray-500 mb-1">You'll Need in {years} Years to Match Today's Value</p>
              <p className="text-2xl font-extrabold text-blue-600">{fmtShort(nominalValue)}</p>
              <p className="text-xs text-gray-500 mt-1">
                Your investments must grow to at least this to maintain the same lifestyle.
              </p>
            </div>
          </div>

          {/* Real-life examples */}
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
            <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Real-Life Impact in {years} Years</p>
            <div className="space-y-2">
              {examples.map(ex => (
                <div key={ex.item} className="flex justify-between items-start text-xs">
                  <span className="text-gray-500 flex-1">{ex.item}</span>
                  <span className="font-bold text-red-500 ml-2">{fmtShort(ex.future)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-3">Real vs Nominal Value Over Time</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false}
                label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 9, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 9 }} tickLine={false} tickFormatter={fmtShort} width={56} />
              <Tooltip formatter={(v) => fmtShort(Number(v))} labelFormatter={y => `Year ${y}`} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
                formatter={v => v === "nominal" ? "Nominal (you need)" : "Real (purchasing power)"} />
              <Line type="monotone" dataKey="nominal" name="nominal" stroke="#3B82F6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="real"    name="real"    stroke="#EF4444" strokeWidth={2} dot={false} strokeDasharray="5 4" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT — tabbed container for all 3 calculators
// ══════════════════════════════════════════════════════════════════════════════

type CalcTab = "insurance" | "emi" | "inflation";

const CALC_TABS: { key: CalcTab; icon: string; label: string }[] = [
  { key: "insurance", icon: "🛡️", label: "Insurance Need" },
  { key: "emi",       icon: "🏦", label: "Loan EMI" },
  { key: "inflation", icon: "📉", label: "Inflation Impact" },
];

const FinancialCalculators = () => {
  const [active, setActive] = useState<CalcTab>("insurance");

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-lg">🧮</span>
        <h3 className="text-sm font-bold text-gray-900">Financial Calculators</h3>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-5">
        {CALC_TABS.map(t => (
          <button key={t.key} onClick={() => setActive(t.key)}
            className={`flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold py-2 rounded-lg transition
              ${active === t.key ? "bg-white text-primary shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {active === "insurance" && <InsuranceCalculator />}
      {active === "emi"       && <LoanEMICalculator />}
      {active === "inflation" && <InflationCalculator />}
    </div>
  );
};

export default FinancialCalculators;
