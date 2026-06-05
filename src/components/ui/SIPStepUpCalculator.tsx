import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";

// ── Math ──────────────────────────────────────────────────────────────────────

interface StepUpResult {
  year:       number;
  flat:       number; // corpus with flat SIP
  stepUp:     number; // corpus with step-up SIP
  monthlySIP: number; // SIP amount that year (step-up)
}

function calcStepUp(
  initialSIP:   number,
  stepUpPct:    number, // annual % increase
  returnRate:   number, // annual %
  years:        number,
): StepUpResult[] {
  const mr = returnRate / 12 / 100;
  const rows: StepUpResult[] = [];

  let flatCorpus   = 0;
  let stepCorpus   = 0;
  let currentSIP   = initialSIP;

  for (let y = 1; y <= years; y++) {
    // Each year: 12 monthly contributions at the current SIP amount
    for (let m = 0; m < 12; m++) {
      flatCorpus  = (flatCorpus  + initialSIP) * (1 + mr);
      stepCorpus  = (stepCorpus  + currentSIP) * (1 + mr);
    }
    rows.push({
      year:       y,
      flat:       Math.round(flatCorpus),
      stepUp:     Math.round(stepCorpus),
      monthlySIP: Math.round(currentSIP),
    });
    // Increase SIP at end of each year
    currentSIP = currentSIP * (1 + stepUpPct / 100);
  }

  return rows;
}

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return `₹${v.toLocaleString("en-IN")}`;
};

const fmtFull = (v: number) =>
  `₹${Math.round(v).toLocaleString("en-IN")}`;

// ── Slider ────────────────────────────────────────────────────────────────────

interface SliderProps {
  label:    string;
  value:    number;
  min:      number;
  max:      number;
  step:     number;
  display:  string;
  unit?:    string; // suffix shown in the manual input (e.g. "%", "years")
  onChange: (v: number) => void;
}

const Slider = ({ label, value, min, max, step, display, unit = "", onChange }: SliderProps) => {
  const [inputVal, setInputVal] = useState(String(value));
  const [editing,  setEditing]  = useState(false);

  // Keep local text in sync when slider moves (and we're not mid-edit)
  const syncedDisplay = editing ? inputVal : String(value);

  const commit = (raw: string) => {
    const n = parseFloat(raw);
    if (!isNaN(n)) {
      const clamped = Math.min(max, Math.max(min, n));
      onChange(clamped);
      setInputVal(String(clamped));
    } else {
      setInputVal(String(value)); // revert on bad input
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

// ── Main component ────────────────────────────────────────────────────────────

const SIPStepUpCalculator = () => {
  const [initialSIP,  setInitialSIP]  = useState(10000);
  const [stepUpPct,   setStepUpPct]   = useState(10);
  const [returnRate,  setReturnRate]  = useState(12);
  const [years,       setYears]       = useState(20);

  const data = useMemo(
    () => calcStepUp(initialSIP, stepUpPct, returnRate, years),
    [initialSIP, stepUpPct, returnRate, years],
  );

  const last        = data[data.length - 1];
  const extraCorpus = last ? last.stepUp - last.flat : 0;
  const extraPct    = last && last.flat > 0 ? Math.round((extraCorpus / last.flat) * 100) : 0;
  const finalSIP    = last ? last.monthlySIP : initialSIP;

  // Total amount invested (flat vs step-up)
  const totalFlatInvested = initialSIP * 12 * years;
  const totalStepInvested = data.reduce((s, _r, i) => {
    // SIP for year i+1 = initialSIP * (1 + stepUpPct/100)^i
    const sip = initialSIP * Math.pow(1 + stepUpPct / 100, i);
    return s + sip * 12;
  }, 0);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">📈</span>
        <h3 className="text-sm font-bold text-gray-900">SIP Step-Up Calculator</h3>
      </div>
      <p className="text-xs text-gray-400 mb-5">
        See how increasing your SIP every year compounds into significantly higher wealth.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* ── Controls ── */}
        <div className="space-y-5">
          <Slider
            label="Initial Monthly SIP (₹)"
            value={initialSIP} min={1000} max={200000} step={1000}
            display={String(initialSIP)}
            unit="₹"
            onChange={setInitialSIP}
          />
          <Slider
            label="Annual Step-Up"
            value={stepUpPct} min={0} max={50} step={1}
            display={String(stepUpPct)}
            unit="% / yr"
            onChange={setStepUpPct}
          />
          <Slider
            label="Expected Return (p.a.)"
            value={returnRate} min={4} max={30} step={0.5}
            display={String(returnRate)}
            unit="%"
            onChange={setReturnRate}
          />
          <Slider
            label="Investment Horizon"
            value={years} min={1} max={40} step={1}
            display={String(years)}
            unit="yrs"
            onChange={setYears}
          />

          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <p className="text-[10px] text-gray-400 mb-1">Flat SIP Corpus</p>
              <p className="text-sm font-bold text-gray-900">{last ? fmtShort(last.flat) : "—"}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Invested: {fmtShort(totalFlatInvested)}</p>
            </div>
            <div className="bg-primary/5 rounded-xl p-3 border border-primary/20">
              <p className="text-[10px] text-primary/70 mb-1">Step-Up SIP Corpus</p>
              <p className="text-sm font-bold text-primary">{last ? fmtShort(last.stepUp) : "—"}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Invested: {fmtShort(totalStepInvested)}</p>
            </div>
          </div>

          {/* Extra wealth badge */}
          {extraCorpus > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex items-start gap-3">
              <span className="text-xl mt-0.5">🚀</span>
              <div>
                <p className="text-xs font-bold text-green-800">
                  +{fmtShort(extraCorpus)} extra corpus ({extraPct}% more)
                </p>
                <p className="text-[11px] text-green-700 mt-0.5 leading-relaxed">
                  By stepping up {stepUpPct}% each year, your SIP grows from{" "}
                  {fmtFull(initialSIP)}/mo to {fmtFull(finalSIP)}/mo in year {years} —
                  building {fmtShort(extraCorpus)} more than a flat SIP.
                </p>
              </div>
            </div>
          )}
          {stepUpPct === 0 && (
            <p className="text-xs text-gray-400 italic text-center">
              Set a step-up % above 0 to see the difference.
            </p>
          )}
        </div>

        {/* ── Chart ── */}
        <div>
          <p className="text-xs text-gray-400 mb-3 font-medium">Corpus Growth Over Time</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis
                dataKey="year"
                tick={{ fontSize: 9 }}
                tickLine={false}
                label={{ value: "Year", position: "insideBottom", offset: -2, fontSize: 9, fill: "#9CA3AF" }}
              />
              <YAxis
                tick={{ fontSize: 9 }}
                tickLine={false}
                tickFormatter={fmtShort}
                width={56}
              />
              <Tooltip
                formatter={(val, name) => [
                  fmtShort(Number(val ?? 0)),
                  name === "flat" ? "Flat SIP" : "Step-Up SIP",
                ]}
                labelFormatter={(y) => `Year ${y}`}
                contentStyle={{ fontSize: 11 }}
              />
              <Legend
                iconSize={8}
                wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
                formatter={(v) => v === "flat" ? "Flat SIP" : "Step-Up SIP"}
              />
              <Line
                type="monotone" dataKey="flat"
                stroke="#9CA3AF" strokeWidth={1.5} strokeDasharray="5 4" dot={false}
              />
              <Line
                type="monotone" dataKey="stepUp"
                stroke="#ED1C25" strokeWidth={2} dot={false} activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>

          {/* Year-by-year table — last 5 rows */}
          <div className="mt-4">
            <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide mb-2">
              Year-by-Year Snapshot (last 5 years)
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] text-gray-400 border-b border-gray-100">
                  <th className="text-left pb-1 font-medium">Year</th>
                  <th className="text-right pb-1 font-medium">SIP/mo</th>
                  <th className="text-right pb-1 font-medium">Flat Corpus</th>
                  <th className="text-right pb-1 font-medium">Step-Up Corpus</th>
                </tr>
              </thead>
              <tbody>
                {data.slice(-5).map(r => (
                  <tr key={r.year} className="border-b border-gray-50 last:border-0">
                    <td className="py-1.5 text-gray-600">{r.year}</td>
                    <td className="py-1.5 text-right text-gray-600">{fmtShort(r.monthlySIP)}</td>
                    <td className="py-1.5 text-right text-gray-700 font-medium">{fmtShort(r.flat)}</td>
                    <td className="py-1.5 text-right text-primary font-bold">{fmtShort(r.stepUp)}</td>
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

export default SIPStepUpCalculator;
