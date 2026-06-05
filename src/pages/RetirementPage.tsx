import { useState, useMemo } from "react";
import toast from "react-hot-toast";

import axiosInstance from "../api/axios";
import { useRetirementStore } from "../store/retirement.store";

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend,
  PieChart, Pie, Cell,
} from "recharts";

import DashboardLayout from "../layouts/DashboardLayout";

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

const fmtFull = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;

// ── Live calculation (mirrors backend logic) ──────────────────────────────────

function calcRetirement(
  currentAge: number, retirementAge: number,
  monthlyExpense: number, inflationRate: number,
  expectedReturn: number, currentSavings: number,
) {
  const years = Math.max(retirementAge - currentAge, 1);
  const mr    = expectedReturn / 12 / 100;
  const months = years * 12;

  const futureMonthlyExpense = monthlyExpense * Math.pow(1 + inflationRate / 100, years);
  const targetCorpus         = Math.round(futureMonthlyExpense * 12 * 25);
  const fvCurrentSavings     = currentSavings * Math.pow(1 + expectedReturn / 100, years);
  const remaining            = Math.max(0, targetCorpus - Math.round(fvCurrentSavings));
  const monthlyInvestment    = mr === 0
    ? remaining / months
    : remaining * mr / (Math.pow(1 + mr, months) - 1);

  return {
    futureMonthlyExpense: Math.round(futureMonthlyExpense),
    targetCorpus,
    fvCurrentSavings: Math.round(fvCurrentSavings),
    monthlyInvestment: Math.round(monthlyInvestment),
    years,
    shortfall: targetCorpus > Math.round(fvCurrentSavings),
  };
}

function buildCorpusProjection(
  currentAge: number, retirementAge: number,
  monthlySIP: number, currentSavings: number,
  expectedReturn: number,
) {
  const mr   = expectedReturn / 12 / 100;
  const rows = [];
  for (let y = 0; y <= retirementAge - currentAge; y++) {
    const months  = y * 12;
    const fvSav   = currentSavings * Math.pow(1 + expectedReturn / 100, y);
    const fvSIP   = mr === 0 ? monthlySIP * months
      : monthlySIP * ((Math.pow(1 + mr, months) - 1) / mr);
    rows.push({ age: currentAge + y, corpus: Math.round(fvSav + fvSIP) });
  }
  return rows;
}

// ── Slider with manual input ──────────────────────────────────────────────────

const Slider = ({ label, value, min, max, step, unit = "", onChange }: {
  label: string; value: number; min: number; max: number;
  step: number; unit?: string; onChange: (v: number) => void;
}) => {
  const [inputVal, setInputVal] = useState(String(value));
  const [editing,  setEditing]  = useState(false);
  const synced = editing ? inputVal : String(value);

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
            type="text" value={synced}
            onFocus={() => { setEditing(true); setInputVal(String(value)); }}
            onChange={e => setInputVal(e.target.value)}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-24 text-xs font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md text-right border border-transparent focus:border-primary focus:bg-white focus:outline-none transition"
          />
          {unit && <span className="text-xs text-gray-500 whitespace-nowrap">{unit}</span>}
        </div>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => { onChange(Number(e.target.value)); setInputVal(e.target.value); }}
        className="w-full accent-primary h-1.5 rounded-full cursor-pointer"
      />
      <div className="flex justify-between text-[10px] text-gray-300 mt-0.5">
        <span>{min}</span><span>{max}</span>
      </div>
    </div>
  );
};

// ── Result card ───────────────────────────────────────────────────────────────

const ResultCard = ({ label, value, sub, highlight }: {
  label: string; value: string; sub?: string; highlight?: boolean;
}) => (
  <div className={`rounded-xl p-4 border text-center ${highlight
    ? "bg-primary/5 border-primary/20" : "bg-gray-50 border-gray-100"}`}>
    <p className="text-xs text-gray-500 mb-1">{label}</p>
    <p className={`text-lg font-extrabold ${highlight ? "text-primary" : "text-gray-900"}`}>{value}</p>
    {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
  </div>
);

// ── Main component ────────────────────────────────────────────────────────────

const RetirementPage = () => {
  const { setResult } = useRetirementStore();

  const [customerName,   setCustomerName]   = useState("");
  const [currentAge,     setCurrentAge]     = useState(30);
  const [retirementAge,  setRetirementAge]  = useState(60);
  const [monthlyExpense, setMonthlyExpense] = useState(50000);
  const [inflationRate,  setInflationRate]  = useState(6);
  const [expectedReturn, setExpectedReturn] = useState(12);
  const [currentSavings, setCurrentSavings] = useState(1000000);
  const [saving,         setSaving]         = useState(false);

  const calc = useMemo(() => calcRetirement(
    currentAge, retirementAge, monthlyExpense,
    inflationRate, expectedReturn, currentSavings,
  ), [currentAge, retirementAge, monthlyExpense, inflationRate, expectedReturn, currentSavings]);

  const projection = useMemo(() => buildCorpusProjection(
    currentAge, retirementAge, calc.monthlyInvestment, currentSavings, expectedReturn,
  ), [currentAge, retirementAge, calc.monthlyInvestment, currentSavings, expectedReturn]);

  const pieData = [
    { name: "Savings Growth",      value: calc.fvCurrentSavings },
    { name: "SIP Corpus Needed",   value: Math.max(0, calc.targetCorpus - calc.fvCurrentSavings) },
  ];

  const handleSave = async () => {
    if (retirementAge <= currentAge) {
      toast.error("Retirement age must be greater than current age");
      return;
    }
    setSaving(true);
    try {
      const response = await axiosInstance.post("/retirement/calculate", {
        customerName: customerName || undefined,
        currentAge, retirementAge, monthlyExpense,
        inflationRate, expectedReturn, currentSavings,
      });
      setResult(response.data.data);
      toast.success("Retirement plan saved successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to save plan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Retirement Calculator</h1>
        <p className="text-gray-400 mt-1 text-sm">
          Adjust sliders or type values directly — results update live.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Left: Inputs ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5">

          {/* Customer name */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">
              Customer Name <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              placeholder="Enter customer name"
              className="w-full border border-gray-200 bg-gray-50 px-3 py-2 rounded-lg text-sm text-gray-800 focus:outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20 placeholder:text-gray-400"
            />
          </div>

          <hr className="border-gray-100" />

          <Slider label="Current Age" value={currentAge} min={18} max={79} step={1}
            unit="yrs"
            onChange={v => { setCurrentAge(v); if (v >= retirementAge) setRetirementAge(v + 1); }}
          />
          <Slider label="Retirement Age" value={retirementAge} min={currentAge + 1} max={80} step={1}
            unit="yrs" onChange={setRetirementAge}
          />
          <Slider label="Monthly Expense (₹)" value={monthlyExpense} min={1000} max={500000} step={1000}
            unit="₹/mo" onChange={setMonthlyExpense}
          />
          <Slider label="Current Savings (₹)" value={currentSavings} min={0} max={50000000} step={50000}
            unit="₹" onChange={setCurrentSavings}
          />
          <Slider label="Expected Return" value={expectedReturn} min={1} max={30} step={0.5}
            unit="% p.a." onChange={setExpectedReturn}
          />
          <Slider label="Inflation Rate" value={inflationRate} min={1} max={15} step={0.5}
            unit="% p.a." onChange={setInflationRate}
          />

          <button
            onClick={handleSave} disabled={saving}
            className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save Retirement Plan"}
          </button>
        </div>

        {/* ── Right: Results ── */}
        <div className="space-y-4">

          {/* Key metrics */}
          <div className="grid grid-cols-2 gap-3">
            <ResultCard
              label="Target Corpus"
              value={fmtShort(calc.targetCorpus)}
              sub={`${calc.years} years to retire`}
              highlight
            />
            <ResultCard
              label="Monthly SIP Needed"
              value={fmtFull(calc.monthlyInvestment) + "/mo"}
              sub="To bridge the gap"
            />
            <ResultCard
              label="Future Monthly Expense"
              value={fmtShort(calc.futureMonthlyExpense)}
              sub={`After ${inflationRate}% inflation`}
            />
            <ResultCard
              label="Savings Growth"
              value={fmtShort(calc.fvCurrentSavings)}
              sub="FV of current savings"
            />
          </div>

          {/* Corpus gap banner */}
          <div className={`rounded-xl p-4 border flex items-start gap-3 ${
            calc.shortfall
              ? "bg-red-50 border-red-200"
              : "bg-green-50 border-green-200"
          }`}>
            <span className="text-xl mt-0.5">{calc.shortfall ? "⚠️" : "✅"}</span>
            <div>
              <p className={`text-sm font-bold ${calc.shortfall ? "text-red-700" : "text-green-700"}`}>
                {calc.shortfall
                  ? `Corpus gap: ${fmtShort(calc.targetCorpus - calc.fvCurrentSavings)}`
                  : "Your savings already cover the target!"}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {calc.shortfall
                  ? `Invest ${fmtFull(calc.monthlyInvestment)}/mo at ${expectedReturn}% p.a. to bridge this gap.`
                  : "No additional SIP required. Consider topping up for a cushion."}
              </p>
            </div>
          </div>

          {/* Corpus growth chart */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold text-gray-500 mb-3">Projected Corpus Growth</p>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={projection} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="age" tick={{ fontSize: 9 }} tickLine={false}
                  label={{ value: "Age", position: "insideBottom", offset: -2, fontSize: 9, fill: "#9CA3AF" }} />
                <YAxis tick={{ fontSize: 9 }} tickLine={false} tickFormatter={fmtShort} width={56} />
                <Tooltip
                  formatter={(v) => [fmtShort(Number(v)), "Corpus"]}
                  labelFormatter={a => `Age ${a}`}
                  contentStyle={{ fontSize: 11 }}
                />
                <ReferenceLine x={retirementAge} stroke="#9CA3AF" strokeDasharray="3 3"
                  label={{ value: "Retire", fontSize: 8, fill: "#9CA3AF", position: "top" }} />
                <Line type="monotone" dataKey="corpus" stroke="#ED1C25" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Pie chart breakdown */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-semibold text-gray-500 mb-1">Corpus Breakdown at Retirement</p>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={120} height={120}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" outerRadius={50} innerRadius={28} paddingAngle={2}>
                    <Cell fill="#ED1C25" />
                    <Cell fill="#E5E7EB" />
                  </Pie>
                  <Tooltip formatter={(v) => fmtShort(Number(v))} contentStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 flex-1">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full inline-block flex-shrink-0"
                        style={{ background: i === 0 ? "#ED1C25" : "#E5E7EB" }} />
                      <span className="text-gray-600">{d.name}</span>
                    </div>
                    <span className="font-bold text-gray-800">{fmtShort(d.value)}</span>
                  </div>
                ))}
                <div className="border-t border-gray-100 pt-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-700">Total Target</span>
                  <span className="font-extrabold text-primary">{fmtShort(calc.targetCorpus)}</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};

export default RetirementPage;
