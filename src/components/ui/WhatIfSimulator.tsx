import { useState, useMemo } from "react";

interface Props {
  baseCurrentAge?:     number;
  baseRetirementAge?:  number;
  baseMonthlySavings?: number;
  baseCurrentSavings?: number;
  baseExpectedReturn?: number;
  baseMonthlyExpense?: number;
  baseInflationRate?:  number;
}

const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

function calcCorpus(
  currentAge: number, retirementAge: number,
  monthlySavings: number, currentSavings: number,
  expectedReturn: number, monthlyExpense: number, inflationRate: number,
) {
  const years = retirementAge - currentAge;
  if (years <= 0) return { corpus: 0, needed: 0, gap: 0, shortfall: false };
  const mr = expectedReturn / 12 / 100;
  const months = years * 12;
  const fvSavings  = currentSavings * Math.pow(1 + expectedReturn / 100, years);
  const fvSIP      = monthlySavings > 0 ? monthlySavings * ((Math.pow(1 + mr, months) - 1) / mr) : 0;
  const corpus     = Math.round(fvSavings + fvSIP);
  const futureExp  = monthlyExpense * Math.pow(1 + inflationRate / 100, years);
  const needed     = Math.round(futureExp * 12 * 25);
  const gap        = needed - corpus;
  return { corpus, needed, gap, shortfall: gap > 0 };
}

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
      <div className="flex justify-between text-[10px] text-gray-300 mt-0.5">
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
};

const ResultCard = ({ label, value, highlight, sub }: {
  label: string; value: string; highlight?: boolean; sub?: string;
}) => (
  <div className={`rounded-xl p-4 border text-center ${highlight ? "bg-primary/5 border-primary/20" : "bg-gray-50 border-gray-100"}`}>
    <p className="text-xs text-gray-500 mb-1">{label}</p>
    <p className={`text-lg font-extrabold ${highlight ? "text-primary" : "text-gray-900"}`}>{value}</p>
    {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
  </div>
);

const WhatIfSimulator = ({
  baseCurrentAge     = 30,
  baseRetirementAge  = 60,
  baseMonthlySavings = 15000,
  baseCurrentSavings = 500000,
  baseExpectedReturn = 12,
  baseMonthlyExpense = 50000,
  baseInflationRate  = 6,
}: Props) => {
  const [currentAge,     setCurrentAge]     = useState(baseCurrentAge);
  const [retirementAge,  setRetirementAge]  = useState(baseRetirementAge);
  const [monthlySavings, setMonthlySavings] = useState(baseMonthlySavings);
  const [currentSavings, setCurrentSavings] = useState(baseCurrentSavings);
  const [expectedReturn, setExpectedReturn] = useState(baseExpectedReturn);
  const [monthlyExpense, setMonthlyExpense] = useState(baseMonthlyExpense);

  const base = useMemo(() => calcCorpus(
    baseCurrentAge, baseRetirementAge, baseMonthlySavings, baseCurrentSavings,
    baseExpectedReturn, baseMonthlyExpense, baseInflationRate,
  ), []);

  const current = useMemo(() => calcCorpus(
    currentAge, retirementAge, monthlySavings, currentSavings,
    expectedReturn, monthlyExpense, baseInflationRate,
  ), [currentAge, retirementAge, monthlySavings, currentSavings, expectedReturn, monthlyExpense]);

  const diff = current.corpus - base.corpus;

  const reset = () => {
    setCurrentAge(baseCurrentAge); setRetirementAge(baseRetirementAge);
    setMonthlySavings(baseMonthlySavings); setCurrentSavings(baseCurrentSavings);
    setExpectedReturn(baseExpectedReturn); setMonthlyExpense(baseMonthlyExpense);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔮</span>
          <h3 className="text-sm font-bold text-gray-900">What-If Simulator</h3>
        </div>
        <button onClick={reset} className="text-xs text-primary hover:underline">↺ Reset</button>
      </div>
      <p className="text-xs text-gray-400 mb-5">
        Move the sliders to see how small changes dramatically impact retirement corpus.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sliders */}
        <div className="space-y-5">
          <Slider label="Current Age" value={currentAge} min={20} max={70} step={1}
            unit="yrs" onChange={v => { setCurrentAge(v); if (v >= retirementAge) setRetirementAge(v + 1); }} />
          <Slider label="Retirement Age" value={retirementAge} min={currentAge + 1} max={80} step={1}
            unit="yrs" onChange={setRetirementAge} />
          <Slider label="Monthly SIP (₹)" value={monthlySavings} min={0} max={200000} step={500}
            unit="₹/mo" onChange={setMonthlySavings} />
          <Slider label="Current Savings (₹)" value={currentSavings} min={0} max={10000000} step={10000}
            unit="₹" onChange={setCurrentSavings} />
          <Slider label="Expected Return" value={expectedReturn} min={4} max={25} step={0.5}
            unit="% p.a." onChange={setExpectedReturn} />
          <Slider label="Monthly Expense (₹)" value={monthlyExpense} min={10000} max={500000} step={5000}
            unit="₹/mo" onChange={setMonthlyExpense} />
        </div>

        {/* Results */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <ResultCard label="Projected Corpus" value={fmtShort(current.corpus)} highlight
              sub={`${retirementAge - currentAge} years to retire`} />
            <ResultCard label="Target Corpus Needed" value={fmtShort(current.needed)} />
          </div>

          {/* Gap indicator */}
          <div className={`rounded-xl p-4 border ${current.shortfall
            ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"}`}>
            <p className="text-xs font-semibold mb-1">
              {current.shortfall ? "⚠️ Corpus Shortfall" : "✅ Corpus Surplus"}
            </p>
            <p className={`text-xl font-extrabold ${current.shortfall ? "text-red-600" : "text-green-600"}`}>
              {current.shortfall ? "-" : "+"}{fmtShort(Math.abs(current.gap))}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {current.shortfall
                ? "Increase SIP or delay retirement to bridge the gap."
                : "You're on track — or ahead of target!"}
            </p>
          </div>

          {/* Delta vs base plan */}
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
            <p className="text-xs font-semibold text-gray-600 mb-1">vs. Original Plan</p>
            <p className={`text-lg font-extrabold ${diff >= 0 ? "text-green-600" : "text-red-500"}`}>
              {diff >= 0 ? "+" : ""}{fmtShort(diff)}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {diff > 0 ? "Your changes would build more wealth."
                : diff < 0 ? "Your changes reduce the projected corpus."
                : "No change from original plan."}
            </p>
          </div>

          {/* Retirement years */}
          <div className="grid grid-cols-2 gap-3">
            <ResultCard label="Years to Retire" value={`${Math.max(0, retirementAge - currentAge)} yrs`} />
            <ResultCard label="Monthly SIP" value={fmtShort(monthlySavings) + "/mo"} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatIfSimulator;
