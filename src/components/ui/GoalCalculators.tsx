import React, { useMemo, useState } from "react";
import toast from "react-hot-toast";
import axiosInstance from "../../api/axios";
import {
  LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";

// ── Formatters ────────────────────────────────────────────────────────────────

const fmt  = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const fmtS = (v: number) => {
  if (v >= 1_00_00_000) return `₹${(v / 1_00_00_000).toFixed(2)} Cr`;
  if (v >= 1_00_000)    return `₹${(v / 1_00_000).toFixed(2)} L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

// ── Editable slider ───────────────────────────────────────────────────────────

const Slider = ({ label, value, min, max, step, unit = "", note, onChange }: {
  label: string; value: number; min: number; max: number;
  step: number; unit?: string; note?: string;
  onChange: (v: number) => void;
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
            className="w-24 text-xs font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded text-right border border-transparent focus:border-primary focus:bg-white focus:outline-none transition"
          />
          {unit && <span className="text-xs text-gray-500 whitespace-nowrap">{unit}</span>}
        </div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => { onChange(Number(e.target.value)); setInputVal(e.target.value); }}
        className="w-full accent-primary h-1.5 rounded-full cursor-pointer" />
      {note && <p className="text-[10px] text-gray-400 mt-0.5">{note}</p>}
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// GOAL CALCULATOR — Marriage / any custom goal (step-up SIP formula)
// ══════════════════════════════════════════════════════════════════════════════

export const GoalCalc = ({ clientId, onGoalSaved }: { clientId?: number; onGoalSaved?: () => void }) => {
  const [saving,         setSaving]         = useState(false);
  const [goalName,       setGoalName]       = useState("Child Marriage");
  const [sumRequired,    setSumRequired]    = useState(30_00_000);
  const [currentSavings, setCurrentSavings] = useState(0);
  const [inflation,      setInflation]      = useState(7);
  const [timeToGoal,     setTimeToGoal]     = useState(12);
  const [expectedRet,    setExpectedRet]    = useState(10);
  const [growthRate,     setGrowthRate]     = useState(6);

  const result = useMemo(() => {
    const inf = inflation   / 100;
    const ret = expectedRet / 100;
    const g   = growthRate  / 100;
    const n   = timeToGoal;

    const amountReq         = sumRequired * Math.pow(1 + inf, n);
    const fvCurrentSavings  = currentSavings * Math.pow(1 + ret, n);
    const remaining         = Math.max(0, amountReq - fvCurrentSavings);
    const lumpsum           = remaining / Math.pow(1 + ret, n);

    let sipRequired = 0;
    if (remaining > 0) {
      if (Math.abs(ret - g) < 0.001) {
        sipRequired = (remaining / (n * Math.pow(1 + ret, n - 1))) / 12;
      } else {
        const fvFactor = (Math.pow(1 + ret, n) - Math.pow(1 + g, n)) / (ret - g);
        sipRequired = (remaining / fvFactor) / 12;
      }
    }

    const chartData = [];
    for (let y = 1; y <= n; y++) {
      const savGrown  = currentSavings * Math.pow(1 + ret, y);
      const sipCorpus = sipRequired > 0 && Math.abs(ret - g) >= 0.001
        ? sipRequired * 12 * ((Math.pow(1 + ret, y) - Math.pow(1 + g, y)) / (ret - g))
        : 0;
      chartData.push({
        year:      y,
        needed:    Math.round(sumRequired * Math.pow(1 + inf, y)),
        projected: Math.round(savGrown + sipCorpus),
      });
    }

    return { amountReq, fvCurrentSavings, remaining, lumpsum, sipRequired: Math.max(0, sipRequired), chartData };
  }, [sumRequired, currentSavings, inflation, timeToGoal, expectedRet, growthRate]);

  return (
    <div className="space-y-5">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700">
        <strong>Formula:</strong> AmountReq = SumRequired × (1+Inf)^n &nbsp;|&nbsp;
        Step-Up SIP = Remaining / (((1+r)^n − (1+g)^n) / (r−g)) / 12
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Goal Name</label>
            <input type="text" value={goalName} onChange={e => setGoalName(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary" />
          </div>
          <Slider label="Sum Required Today (₹)" value={sumRequired}
            min={100000} max={50000000} step={100000} unit="₹" onChange={setSumRequired} />
          <Slider label="Current Savings Towards Goal (₹)" value={currentSavings}
            min={0} max={sumRequired} step={10000} unit="₹" onChange={setCurrentSavings}
            note={currentSavings > 0 ? `Grows to ${fmtS(result.fvCurrentSavings)} by goal year` : "Enter amount already saved"} />
          <Slider label="Expected Inflation" value={inflation} min={2} max={15} step={0.5} unit="%" onChange={setInflation} />
          <Slider label="Time to Goal" value={timeToGoal} min={1} max={30} step={1} unit="yrs" onChange={setTimeToGoal} />
          <Slider label="Expected Return" value={expectedRet} min={4} max={25} step={0.5} unit="%" onChange={setExpectedRet} />
          <Slider label="SIP Annual Step-Up Rate" value={growthRate} min={0} max={25} step={1} unit="%"
            note="Annual % increase in SIP amount each year" onChange={setGrowthRate} />
        </div>

        <div className="space-y-4">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">{goalName || "Goal"} — Inflation-Adjusted Amount</p>
            <p className="text-3xl font-extrabold text-primary">{fmtS(result.amountReq)}</p>
            <p className="text-xs text-gray-400 mt-1">
              {fmtS(sumRequired)} today → {fmtS(result.amountReq)} in {timeToGoal} yrs @ {inflation}% inflation
            </p>
          </div>

          {currentSavings > 0 && (
            <div className={`rounded-xl p-3 border flex justify-between items-center
              ${result.remaining === 0 ? "bg-green-50 border-green-200" : "bg-yellow-50 border-yellow-200"}`}>
              <div>
                <p className="text-xs font-semibold text-gray-700">
                  {result.remaining === 0 ? "✅ Goal covered by current savings!" : "Current savings cover:"}
                </p>
                {result.remaining > 0 && (
                  <p className="text-[10px] text-gray-500">
                    {fmtS(result.fvCurrentSavings)} of {fmtS(result.amountReq)} — {fmtS(result.remaining)} remaining
                  </p>
                )}
              </div>
              <span className="text-sm font-bold text-primary">
                {Math.min(100, Math.round(result.fvCurrentSavings / result.amountReq * 100))}%
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Additional Lumpsum Today</p>
              <p className="text-xl font-extrabold text-green-700">{fmtS(result.lumpsum)}</p>
              <p className="text-[10px] text-gray-400">To cover shortfall</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Step-Up SIP / month</p>
              <p className="text-xl font-extrabold text-blue-700">{result.sipRequired > 0 ? fmt(result.sipRequired) : "—"}</p>
              <p className="text-[10px] text-gray-400">{result.sipRequired > 0 ? `Grows ${growthRate}%/yr` : "No SIP needed"}</p>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={result.chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={52} tickLine={false} />
              <Tooltip formatter={(v) => fmtS(Number(v))} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }}
                formatter={v => v === "needed" ? "Inflation-Adj Goal" : "Projected Corpus"} />
              <Line type="monotone" dataKey="needed"    stroke="#E5E7EB" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="projected" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>

          {clientId && (
            <button disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await axiosInstance.post(`/clients/${clientId}/goals`, {
                    title:               goalName || "Marriage Goal",
                    type:                "OTHER",
                    targetAmount:        Math.round(result.amountReq),
                    targetYear:          new Date().getFullYear() + timeToGoal,
                    currentSavings,
                    monthlyContribution: Math.round(result.sipRequired),
                    status:              "ON_TRACK",
                    notes:               `Step-up SIP grows ${growthRate}%/yr. Existing savings: ${fmtS(currentSavings)}. Source: Goal Calculator.`,
                  });
                  toast.success(`Goal "${goalName}" saved ✓`);
                  onGoalSaved?.();
                } catch (e: any) {
                  toast.error(e?.response?.data?.message || "Save failed");
                } finally { setSaving(false); }
              }}
              className="w-full bg-primary text-white font-semibold text-sm py-3 rounded-xl hover:bg-red-700 transition disabled:opacity-60"
            >
              {saving ? "⏳ Saving..." : "💾 Save as Financial Goal"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// EDUCATION CALCULATOR — NPV of fees approach
// ══════════════════════════════════════════════════════════════════════════════

export const EducationCalc = ({ clientId, onGoalSaved }: { clientId?: number; onGoalSaved?: () => void }) => {
  const [saving,         setSaving]         = useState(false);
  const [annualFee,      setAnnualFee]      = useState(3_00_000);
  const [courseDuration, setCourseDuration] = useState(3);
  const [timeToGoal,     setTimeToGoal]     = useState(10);
  const [inflation,      setInflation]      = useState(8);
  const [expReturn,      setExpReturn]      = useState(12);
  const [currentSavings, setCurrentSavings] = useState(0);

  const result = useMemo(() => {
    const inf = inflation / 100;
    const ret = expReturn / 100;

    const costReqYear      = annualFee * Math.pow(1 + inf, timeToGoal);
    let npvGoalYear = 0;
    for (let i = 0; i < courseDuration; i++) {
      npvGoalYear += costReqYear / Math.pow(1 + inf, i);
    }

    const fvCurrentSavings = currentSavings * Math.pow(1 + ret, timeToGoal);
    const remaining        = Math.max(0, npvGoalYear - fvCurrentSavings);
    const investmentToday  = remaining / Math.pow(1 + ret, timeToGoal);

    const mr = ret / 12;
    const months = timeToGoal * 12;
    const sipMonthly = remaining <= 0 ? 0
      : mr === 0 ? remaining / months
      : remaining / ((Math.pow(1 + mr, months) - 1) / mr);

    const yearlyFees = Array.from({ length: courseDuration }, (_, i) => ({
      year:  timeToGoal + i + 1,
      fee:   Math.round(costReqYear / Math.pow(1 + inf, i)),
      label: `Year ${i + 1}`,
    }));

    return { costReqYear, npvGoalYear, fvCurrentSavings, remaining, investmentToday, sipMonthly, yearlyFees };
  }, [annualFee, courseDuration, timeToGoal, inflation, expReturn, currentSavings]);

  return (
    <div className="space-y-5">
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-xs text-purple-700">
        <strong>Formula:</strong> NPV of fees at goal year − FV(CurrentSavings) = Remaining &nbsp;|&nbsp;
        Lumpsum = Remaining / (1+r)^n &nbsp;|&nbsp; SIP = Remaining × r / ((1+r)^n − 1)
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <Slider label="Annual Fee Today (₹)" value={annualFee}
            min={50000} max={20000000} step={50000} unit="₹" onChange={setAnnualFee} />
          <Slider label="Course Duration" value={courseDuration} min={1} max={8} step={1}
            unit="yrs" onChange={setCourseDuration} />
          <Slider label="Years Until Course Starts" value={timeToGoal} min={1} max={25} step={1}
            unit="yrs" onChange={setTimeToGoal} />
          <Slider label="Education Inflation" value={inflation} min={4} max={15} step={0.5} unit="%"
            note="Education inflation is typically 8–10%" onChange={setInflation} />
          <Slider label="Expected Investment Return" value={expReturn} min={4} max={25} step={0.5}
            unit="%" onChange={setExpReturn} />
          <Slider label="Current Savings Towards Education (₹)" value={currentSavings}
            min={0} max={50000000} step={10000} unit="₹" onChange={setCurrentSavings}
            note={currentSavings > 0 ? `Grows to ${fmtS(result.fvCurrentSavings)} by goal year` : "Enter amount already saved"} />
        </div>

        <div className="space-y-4">
          {currentSavings > 0 && (
            <div className={`rounded-xl p-3 border flex justify-between items-center
              ${result.remaining === 0 ? "bg-green-50 border-green-200" : "bg-yellow-50 border-yellow-200"}`}>
              <div>
                <p className="text-xs font-semibold text-gray-700">
                  {result.remaining === 0 ? "✅ Education fully funded!" : "Current savings cover:"}
                </p>
                {result.remaining > 0 && (
                  <p className="text-[10px] text-gray-500">
                    {fmtS(result.fvCurrentSavings)} of {fmtS(result.npvGoalYear)} — {fmtS(result.remaining)} remaining
                  </p>
                )}
              </div>
              <span className="text-sm font-bold text-primary">
                {Math.min(100, Math.round(result.fvCurrentSavings / result.npvGoalYear * 100))}%
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Lumpsum Needed Today</p>
              <p className="text-xl font-extrabold text-purple-700">
                {result.remaining > 0 ? fmtS(result.investmentToday) : "—"}
              </p>
              <p className="text-[10px] text-gray-400">To cover shortfall</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Monthly SIP</p>
              <p className="text-xl font-extrabold text-blue-700">
                {result.sipMonthly > 0 ? fmt(result.sipMonthly) : "—"}
              </p>
              <p className="text-[10px] text-gray-400">{result.sipMonthly > 0 ? "On shortfall" : "No SIP needed"}</p>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl border border-gray-100 p-3">
            <p className="text-xs font-bold text-gray-600 mb-1">Total Education Cost @ Goal Year</p>
            <p className="text-lg font-extrabold text-gray-900">{fmtS(result.npvGoalYear)}</p>
            <div className="mt-2 space-y-1">
              {result.yearlyFees.map(r => (
                <div key={r.label} className="flex justify-between text-xs">
                  <span className="text-gray-400">Year {r.year} ({r.label})</span>
                  <span className="font-semibold text-gray-700">{fmtS(r.fee)}</span>
                </div>
              ))}
            </div>
          </div>

          {clientId && (
            <button disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await axiosInstance.post(`/clients/${clientId}/goals`, {
                    title:               "Education Fund",
                    type:                "EDUCATION",
                    targetAmount:        Math.round(result.npvGoalYear),
                    targetYear:          new Date().getFullYear() + timeToGoal,
                    currentSavings,
                    monthlyContribution: Math.round(result.sipMonthly),
                    status:              "ON_TRACK",
                    notes:               `Annual fee: ${fmtS(annualFee)}. Duration: ${courseDuration} yrs. Edu inflation: ${inflation}%. Source: Education Calculator.`,
                  });
                  toast.success("Education goal saved ✓");
                  onGoalSaved?.();
                } catch (e: any) {
                  toast.error(e?.response?.data?.message || "Save failed");
                } finally { setSaving(false); }
              }}
              className="w-full bg-primary text-white font-semibold text-sm py-3 rounded-xl hover:bg-red-700 transition disabled:opacity-60"
            >
              {saving ? "⏳ Saving..." : "💾 Save as Education Goal"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// HOUSE PURCHASE CALCULATOR — slider-based, live calculations
// ══════════════════════════════════════════════════════════════════════════════

export const HouseCalc = ({ clientId, onGoalSaved }: { clientId?: number; onGoalSaved?: () => void }) => {
  const [saving,     setSaving]     = useState(false);
  const [houseCost,  setHouseCost]  = useState(50_00_000);   // ₹50 L
  const [yearsToGoal,setYearsToGoal]= useState(10);
  const [loanPct,    setLoanPct]    = useState(80);
  const [tenure,     setTenure]     = useState(20);
  const [interestRate,setInterestRate] = useState(8.5);
  const [existingInv,setExistingInv]= useState(0);
  const [healthCover,setHealthCover]= useState(0);
  const [lifeCover,  setLifeCover]  = useState(0);

  const result = useMemo(() => {
    const dPct           = 100 - loanPct;
    const costAtPurchase = houseCost * Math.pow(1.06, yearsToGoal);
    const downPayment    = costAtPurchase * dPct / 100;
    const loanAmount     = costAtPurchase * loanPct / 100;
    const fvExisting     = existingInv * Math.pow(1.07, yearsToGoal);
    const remainingDP    = Math.max(0, downPayment - fvExisting);
    const mr             = 0.12 / 12;
    const months         = yearsToGoal * 12;
    const sipForDP       = remainingDP <= 0 || !months ? 0
      : remainingDP * mr / (Math.pow(1 + mr, months) - 1);

    let emi = 0;
    if (loanAmount > 0 && interestRate > 0 && tenure > 0) {
      const mr2 = (interestRate / 100) / 12;
      const n2  = tenure * 12;
      emi = loanAmount * mr2 * Math.pow(1 + mr2, n2) / (Math.pow(1 + mr2, n2) - 1);
    }

    const chartData = Array.from({ length: yearsToGoal }, (_, i) => {
      const y       = i + 1;
      const sipGrown = sipForDP > 0
        ? sipForDP * 12 * ((Math.pow(1.12, y) - 1) / 0.12)
        : 0;
      return {
        year:      y,
        target:    Math.round(houseCost * Math.pow(1.06, y)),
        projected: Math.round(existingInv * Math.pow(1.07, y) + sipGrown),
      };
    });

    return { costAtPurchase, downPayment, loanAmount, fvExisting, remainingDP, sipForDP, emi,
             totalLoanCost: emi * tenure * 12, chartData };
  }, [houseCost, yearsToGoal, loanPct, tenure, interestRate, existingInv]);

  const handleSave = async () => {
    if (!clientId) return;
    setSaving(true);
    try {
      await axiosInstance.post(`/clients/${clientId}/goals`, {
        title:               "House Purchase",
        type:                "HOUSE",
        targetAmount:        Math.round(result.costAtPurchase),
        targetYear:          new Date().getFullYear() + yearsToGoal,
        currentSavings:      existingInv,
        monthlyContribution: Math.round(result.sipForDP),
        status:              "ON_TRACK",
        notes:               `Down payment: ${fmtS(result.downPayment)}. Loan: ${fmtS(result.loanAmount)}. EMI: ${result.emi > 0 ? fmt(result.emi) : "N/A"}/mo. Health cover: ${healthCover > 0 ? fmtS(healthCover) : "—"}. Life cover: ${lifeCover > 0 ? fmtS(lifeCover) : "—"}. Source: House Calculator.`,
      });
      toast.success("House Purchase goal saved ✓");
      onGoalSaved?.();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Save failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs text-orange-700">
        <strong>Formula:</strong> Cost at Purchase = Today's Cost × (1.06)^n &nbsp;|&nbsp;
        Down Payment = Cost × (100−Loan%) &nbsp;|&nbsp; SIP covers down-payment shortfall @ 12% p.a.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Sliders ── */}
        <div className="space-y-4">
          <Slider label="Cost of House Today (₹)" value={houseCost}
            min={5_00_000} max={10_00_00_000} step={1_00_000} unit="₹" onChange={setHouseCost} />
          <Slider label="Years to Purchase" value={yearsToGoal}
            min={1} max={30} step={1} unit="yrs" onChange={setYearsToGoal} />
          <Slider label="Loan %" value={loanPct}
            min={0} max={90} step={5} unit="%"
            note={`Down payment: ${100 - loanPct}% of purchase price`}
            onChange={setLoanPct} />
          <Slider label="Home Loan Tenure" value={tenure}
            min={1} max={30} step={1} unit="yrs" onChange={setTenure} />
          <Slider label="Home Loan Interest Rate" value={interestRate}
            min={6} max={12} step={0.25} unit="%" onChange={setInterestRate} />
          <Slider label="Existing Investment for This Goal (₹)" value={existingInv}
            min={0} max={Math.min(houseCost, 5_00_00_000)} step={10_000} unit="₹"
            note={existingInv > 0 ? `Grows to ${fmtS(result.fvExisting)} at purchase (@ 7% p.a.)` : "Amount already invested towards this goal"}
            onChange={setExistingInv} />
          <Slider label="Existing Health Cover (₹)" value={healthCover}
            min={0} max={2_00_00_000} step={1_00_000} unit="₹" onChange={setHealthCover} />
          <Slider label="Existing Life Cover (₹)" value={lifeCover}
            min={0} max={10_00_00_000} step={5_00_000} unit="₹" onChange={setLifeCover} />
        </div>

        {/* ── Live results ── */}
        <div className="space-y-4">
          {/* Hero card */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">House Cost at Purchase ({yearsToGoal} yrs @ 6% inflation)</p>
            <p className="text-3xl font-extrabold text-primary">{fmtS(result.costAtPurchase)}</p>
            <p className="text-xs text-gray-400 mt-1">
              {fmtS(houseCost)} today → {fmtS(result.costAtPurchase)} in {yearsToGoal} yr{yearsToGoal > 1 ? "s" : ""}
            </p>
          </div>

          {/* Down payment coverage */}
          {existingInv > 0 && (
            <div className={`rounded-xl p-3 border flex justify-between items-center
              ${result.remainingDP === 0 ? "bg-green-50 border-green-200" : "bg-yellow-50 border-yellow-200"}`}>
              <div>
                <p className="text-xs font-semibold text-gray-700">
                  {result.remainingDP === 0 ? "✅ Down payment fully covered!" : "Savings cover down payment:"}
                </p>
                {result.remainingDP > 0 && (
                  <p className="text-[10px] text-gray-500">
                    {fmtS(result.fvExisting)} of {fmtS(result.downPayment)} — {fmtS(result.remainingDP)} remaining
                  </p>
                )}
              </div>
              <span className="text-sm font-bold text-primary">
                {Math.min(100, Math.round(result.fvExisting / result.downPayment * 100))}%
              </span>
            </div>
          )}

          {/* Result cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Down Payment ({100 - loanPct}%)</p>
              <p className="text-lg font-extrabold text-green-700">{fmtS(result.downPayment)}</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Monthly SIP for Down Payment</p>
              <p className="text-lg font-extrabold text-blue-700">
                {result.sipForDP > 0 ? fmt(result.sipForDP) + "/mo" : "Covered ✓"}
              </p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Monthly EMI</p>
              <p className="text-lg font-extrabold text-red-700">
                {result.emi > 0 ? fmt(result.emi) + "/mo" : "No Loan"}
              </p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Total Loan Cost</p>
              <p className="text-lg font-extrabold text-purple-700">
                {result.totalLoanCost > 0 ? fmtS(result.totalLoanCost) : "—"}
              </p>
            </div>
          </div>

          {/* Loan amount row */}
          {loanPct > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex justify-between items-center">
              <span className="text-xs text-gray-500">Loan Amount ({loanPct}%)</span>
              <span className="font-extrabold text-gray-700">{fmtS(result.loanAmount)}</span>
            </div>
          )}

          {/* Chart */}
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={result.chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={52} tickLine={false} />
              <Tooltip formatter={(v) => fmtS(Number(v))} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }}
                formatter={v => v === "target" ? "Inflation-Adj Price" : "Projected Corpus"} />
              <Line type="monotone" dataKey="target"    stroke="#E5E7EB" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="projected" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>

          {clientId && (
            <button disabled={saving} onClick={handleSave}
              className="w-full bg-primary text-white font-semibold text-sm py-3 rounded-xl hover:bg-red-700 transition disabled:opacity-60">
              {saving ? "⏳ Saving..." : "💾 Save as House Purchase Goal"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// OTHER GOAL CALCULATOR — slider-based, live calculations
// Used for: Vehicle, Travel, Emergency Fund, Other
// ══════════════════════════════════════════════════════════════════════════════

const GOAL_TYPE_OPTION: Record<string, string> = {
  VEHICLE:   "Car Purchase",
  TRAVEL:    "Vacation",
  EMERGENCY: "Emergency Fund",
  OTHER:     "",
};

const OTHER_GOAL_OPTIONS = [
  "Renovation or Construction of House",
  "Opening a New Business",
  "Car Purchase",
  "Vacation",
  "Emergency Fund",
  "Other",
];

export const OtherGoalCalc = ({
  clientId, goalType = "OTHER", onGoalSaved,
}: {
  clientId?: number; goalType?: string; onGoalSaved?: () => void;
}) => {
  const [saving,       setSaving]       = useState(false);
  const [goalOption,   setGoalOption]   = useState(() => GOAL_TYPE_OPTION[goalType] ?? "");
  const [customName,   setCustomName]   = useState("");
  const [amountToday,  setAmountToday]  = useState(5_00_000);    // ₹5 L
  const [yearsToGoal,  setYearsToGoal]  = useState(5);
  const [existingInv,  setExistingInv]  = useState(0);
  const [healthCover,  setHealthCover]  = useState(0);
  const [lifeCover,    setLifeCover]    = useState(0);

  React.useEffect(() => {
    setGoalOption(GOAL_TYPE_OPTION[goalType] ?? "");
    setCustomName("");
  }, [goalType]);

  const isOther    = goalOption === "Other";
  const displayName = isOther ? customName : goalOption;

  const result = useMemo(() => {
    const futureCost   = amountToday * Math.pow(1.06, yearsToGoal);
    const fvInvestment = existingInv * Math.pow(1.07, yearsToGoal);
    const shortfall    = Math.max(0, futureCost - fvInvestment);
    const mr           = 0.12 / 12;
    const months       = yearsToGoal * 12;
    const monthlySIP   = shortfall <= 0 || !months ? 0
      : shortfall * mr / (Math.pow(1 + mr, months) - 1);

    const chartData = Array.from({ length: yearsToGoal }, (_, i) => {
      const y       = i + 1;
      const sipGrown = monthlySIP > 0
        ? monthlySIP * 12 * ((Math.pow(1.12, y) - 1) / 0.12)
        : 0;
      return {
        year:      y,
        needed:    Math.round(amountToday * Math.pow(1.06, y)),
        projected: Math.round(existingInv * Math.pow(1.07, y) + sipGrown),
      };
    });

    return { futureCost, fvInvestment, shortfall, monthlySIP, chartData };
  }, [amountToday, yearsToGoal, existingInv]);

  const handleSave = async () => {
    if (!clientId || !goalOption) return;
    setSaving(true);
    try {
      await axiosInstance.post(`/clients/${clientId}/goals`, {
        title:               displayName || goalOption || "Other Goal",
        type:                goalType,
        targetAmount:        Math.round(result.futureCost),
        targetYear:          new Date().getFullYear() + yearsToGoal,
        currentSavings:      existingInv,
        monthlyContribution: Math.round(result.monthlySIP),
        status:              "ON_TRACK",
        notes:               `Shortfall: ${fmtS(result.shortfall)}. FV of existing: ${fmtS(result.fvInvestment)}. Health cover: ${healthCover > 0 ? fmtS(healthCover) : "—"}. Life cover: ${lifeCover > 0 ? fmtS(lifeCover) : "—"}. Source: Goal Calculator.`,
      });
      toast.success(`"${displayName || goalOption}" goal saved ✓`);
      onGoalSaved?.();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Save failed");
    } finally { setSaving(false); }
  };

  const canSave = Boolean(goalOption && (!isOther || customName.trim()));

  return (
    <div className="space-y-5">
      <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-xs text-teal-700">
        <strong>Formula:</strong> Future Cost = Today's Cost × (1.06)^n &nbsp;|&nbsp;
        Shortfall = Future Cost − FV(Existing @ 7%) &nbsp;|&nbsp; Monthly SIP @ 12% p.a.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Inputs ── */}
        <div className="space-y-4">
          {/* Goal name dropdown */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Name of Goal</label>
            <select value={goalOption} onChange={e => { setGoalOption(e.target.value); setCustomName(""); }}
              className="border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary transition">
              <option value="">— Select Goal —</option>
              {OTHER_GOAL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Custom name if "Other" */}
          {isOther && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-600">Enter Goal Name</label>
              <input type="text" value={customName}
                onChange={e => setCustomName(e.target.value.replace(/[^A-Za-z\s]/g, ""))}
                placeholder="e.g. World Tour"
                className="border border-dashed border-gray-300 bg-gray-50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary focus:bg-white transition" />
            </div>
          )}

          <Slider label="Amount Required Today (₹)" value={amountToday}
            min={10_000} max={5_00_00_000} step={10_000} unit="₹" onChange={setAmountToday} />
          <Slider label="Years to Goal" value={yearsToGoal}
            min={1} max={30} step={1} unit="yrs" onChange={setYearsToGoal} />
          <Slider label="Existing Investment for This Goal (₹)" value={existingInv}
            min={0} max={Math.min(amountToday, 2_00_00_000)} step={5_000} unit="₹"
            note={existingInv > 0 ? `Grows to ${fmtS(result.fvInvestment)} by goal year (@ 7% p.a.)` : "Amount already invested towards this goal"}
            onChange={setExistingInv} />
          <Slider label="Existing Health Cover (₹)" value={healthCover}
            min={0} max={2_00_00_000} step={1_00_000} unit="₹" onChange={setHealthCover} />
          <Slider label="Existing Life Cover (₹)" value={lifeCover}
            min={0} max={10_00_00_000} step={5_00_000} unit="₹" onChange={setLifeCover} />
        </div>

        {/* ── Live results ── */}
        <div className="space-y-4">
          {/* Hero card */}
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">
              {displayName || goalOption || "Goal"} — Future Cost ({yearsToGoal} yrs @ 6% inflation)
            </p>
            <p className="text-3xl font-extrabold text-primary">{fmtS(result.futureCost)}</p>
            <p className="text-xs text-gray-400 mt-1">
              {fmtS(amountToday)} today → {fmtS(result.futureCost)} in {yearsToGoal} yr{yearsToGoal > 1 ? "s" : ""}
            </p>
          </div>

          {/* Coverage band */}
          {existingInv > 0 && (
            <div className={`rounded-xl p-3 border flex justify-between items-center
              ${result.shortfall === 0 ? "bg-green-50 border-green-200" : "bg-yellow-50 border-yellow-200"}`}>
              <div>
                <p className="text-xs font-semibold text-gray-700">
                  {result.shortfall === 0 ? "✅ Goal fully covered by savings!" : "Savings cover:"}
                </p>
                {result.shortfall > 0 && (
                  <p className="text-[10px] text-gray-500">
                    {fmtS(result.fvInvestment)} of {fmtS(result.futureCost)} — {fmtS(result.shortfall)} remaining
                  </p>
                )}
              </div>
              <span className="text-sm font-bold text-primary">
                {Math.min(100, Math.round(result.fvInvestment / result.futureCost * 100))}%
              </span>
            </div>
          )}

          {/* Result cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">FV of Existing Investment</p>
              <p className="text-lg font-extrabold text-green-700">
                {existingInv > 0 ? fmtS(result.fvInvestment) : "—"}
              </p>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-center">
              <p className="text-xs text-gray-500 mb-1">Shortfall</p>
              <p className="text-lg font-extrabold text-yellow-700">
                {result.shortfall > 0 ? fmtS(result.shortfall) : "None ✓"}
              </p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center col-span-2">
              <p className="text-xs text-gray-500 mb-1">Monthly SIP Required</p>
              <p className="text-2xl font-extrabold text-blue-700">
                {result.monthlySIP > 0 ? fmt(result.monthlySIP) + "/mo" : "No SIP needed ✓"}
              </p>
              <p className="text-[10px] text-gray-400">
                {result.monthlySIP > 0 ? "To cover shortfall @ 12% p.a." : "Existing savings cover the goal"}
              </p>
            </div>
          </div>

          {/* Chart */}
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={result.chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="year" tick={{ fontSize: 9 }} tickLine={false} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={fmtS} width={52} tickLine={false} />
              <Tooltip formatter={(v) => fmtS(Number(v))} contentStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 10 }}
                formatter={v => v === "needed" ? "Inflation-Adj Goal" : "Projected Corpus"} />
              <Line type="monotone" dataKey="needed"    stroke="#E5E7EB" strokeDasharray="5 4" strokeWidth={1.5} dot={false} />
              <Line type="monotone" dataKey="projected" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>

          {clientId && (
            <button disabled={!canSave || saving} onClick={handleSave}
              className={`w-full font-semibold text-sm py-3 rounded-xl transition
                ${canSave && !saving
                  ? "bg-primary text-white hover:bg-red-700"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed opacity-70"}`}>
              {saving ? "⏳ Saving..." : `💾 Save as ${displayName || goalOption || "Goal"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
