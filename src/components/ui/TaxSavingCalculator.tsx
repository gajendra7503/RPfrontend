import { useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Cell,
} from "recharts";

// ── Tax engine ────────────────────────────────────────────────────────────────

// FY 2024-25 slabs
const OLD_SLABS = [
  { limit: 250_000,  rate: 0   },
  { limit: 500_000,  rate: 0.05 },
  { limit: 1_000_000, rate: 0.20 },
  { limit: Infinity,  rate: 0.30 },
];

const NEW_SLABS = [
  { limit: 300_000,   rate: 0    },
  { limit: 700_000,   rate: 0.05 },
  { limit: 1_000_000, rate: 0.10 },
  { limit: 1_200_000, rate: 0.15 },
  { limit: 1_500_000, rate: 0.20 },
  { limit: Infinity,  rate: 0.30 },
];

function slabTax(income: number, slabs: typeof OLD_SLABS): number {
  let tax = 0;
  let prev = 0;
  for (const { limit, rate } of slabs) {
    if (income <= prev) break;
    tax += (Math.min(income, limit) - prev) * rate;
    prev = limit;
  }
  return Math.max(0, tax);
}

interface TaxInputs {
  grossIncome:        number;
  // Old regime deductions
  section80C:         number; // EPF, ELSS, PPF, LIC, etc. (max 1.5L)
  nps80CCD:           number; // NPS self contribution – 80CCD(1B) (max 50K)
  healthInsuranceSelf: number; // 80D self+family (max 25K or 50K if sr citizen)
  healthInsuranceParents: number; // 80D parents (max 25K or 50K if sr parents)
  homeLoanInterest:   number; // Sec 24(b) (max 2L)
  hra:                number; // HRA exemption (manual input)
  otherDeductions:    number; // 80G, 80E, etc.
  seniorCitizen:      boolean;
  seniorParents:      boolean;
}

const STD_DEDUCTION_OLD = 50_000;
const STD_DEDUCTION_NEW = 75_000;
const CESS_RATE         = 0.04;

function computeTax(inp: TaxInputs) {
  const {
    grossIncome, section80C, nps80CCD, healthInsuranceSelf,
    healthInsuranceParents, homeLoanInterest, hra, otherDeductions,
    seniorCitizen, seniorParents,
  } = inp;

  const cap80C   = Math.min(section80C, 150_000);
  const capNPS   = Math.min(nps80CCD,   50_000);
  const cap80DSelf    = Math.min(healthInsuranceSelf,    seniorCitizen ? 50_000 : 25_000);
  const cap80DParents = Math.min(healthInsuranceParents, seniorParents ? 50_000 : 25_000);
  const capHL    = Math.min(homeLoanInterest, 200_000);
  const capHRA   = Math.min(hra, grossIncome); // rough guard

  // ── Old Regime ──
  const oldDeductions = STD_DEDUCTION_OLD + cap80C + capNPS + cap80DSelf + cap80DParents + capHL + capHRA + otherDeductions;
  const oldTaxableIncome = Math.max(0, grossIncome - oldDeductions);
  let oldTax = slabTax(oldTaxableIncome, OLD_SLABS);
  // Rebate u/s 87A — if taxable income ≤ 5L, full rebate
  if (oldTaxableIncome <= 500_000) oldTax = 0;
  const oldTaxWithCess = Math.round(oldTax * (1 + CESS_RATE));

  // ── New Regime ──
  const newTaxableIncome = Math.max(0, grossIncome - STD_DEDUCTION_NEW);
  let newTax = slabTax(newTaxableIncome, NEW_SLABS);
  // Rebate u/s 87A — if taxable income ≤ 7L, full rebate
  if (newTaxableIncome <= 700_000) newTax = 0;
  const newTaxWithCess = Math.round(newTax * (1 + CESS_RATE));

  const savings         = newTaxWithCess - oldTaxWithCess;      // positive = old is better
  const effectiveOldPct = grossIncome > 0 ? (oldTaxWithCess / grossIncome * 100) : 0;
  const effectiveNewPct = grossIncome > 0 ? (newTaxWithCess / grossIncome * 100) : 0;

  // Remaining 80C headroom
  const remaining80C = Math.max(0, 150_000 - section80C);

  return {
    oldTaxableIncome, oldTaxWithCess, effectiveOldPct,
    newTaxableIncome, newTaxWithCess, effectiveNewPct,
    savings, oldDeductions, remaining80C, cap80C, capNPS, cap80DSelf, cap80DParents,
  };
}

// ── Formatters ────────────────────────────────────────────────────────────────

const fmt = (v: number) =>
  `₹${Math.round(v).toLocaleString("en-IN")}`;

const fmtShort = (v: number) => {
  if (v >= 100_000) return `₹${(v / 100_000).toFixed(1)}L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
};

// ── Sub-components ────────────────────────────────────────────────────────────

interface FieldProps {
  label:    string;
  sub?:     string;
  value:    number;
  max?:     number;
  onChange: (v: number) => void;
}

const MoneyField = ({ label, sub, value, max, onChange }: FieldProps) => (
  <div>
    <label className="text-xs font-medium text-gray-600 block mb-1">
      {label}
      {max !== undefined && (
        <span className="ml-1 font-normal text-gray-400">(max {fmtShort(max)})</span>
      )}
    </label>
    {sub && <p className="text-[10px] text-gray-400 mb-1">{sub}</p>}
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">₹</span>
      <input
        type="number" min={0} max={max ?? 99_999_999} step={1000}
        value={value || ""}
        onChange={e => onChange(Math.max(0, Number(e.target.value)))}
        className="w-full pl-7 pr-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
        placeholder="0"
      />
    </div>
  </div>
);

const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-center gap-2 cursor-pointer select-none">
    <div
      className={`w-9 h-5 rounded-full relative transition-colors ${value ? "bg-primary" : "bg-gray-200"}`}
      onClick={() => onChange(!value)}
    >
      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${value ? "translate-x-4" : "translate-x-0.5"}`} />
    </div>
    <span className="text-xs text-gray-600">{label}</span>
  </label>
);

const RegimeBadge = ({ regime, tax, effective, recommended }: {
  regime: string; tax: number; effective: number; recommended: boolean;
}) => (
  <div className={`rounded-xl p-4 border-2 text-center ${recommended ? "border-primary bg-primary/5" : "border-gray-200 bg-gray-50"}`}>
    {recommended && (
      <span className="text-[10px] font-bold text-primary uppercase tracking-wide block mb-1">✓ Recommended</span>
    )}
    <p className="text-xs font-semibold text-gray-600 mb-1">{regime}</p>
    <p className={`text-2xl font-extrabold ${recommended ? "text-primary" : "text-gray-900"}`}>
      {fmt(tax)}
    </p>
    <p className="text-[11px] text-gray-400 mt-1">{effective.toFixed(1)}% effective rate</p>
  </div>
);

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  defaultIncome?: number;
}

const TaxSavingCalculator = ({ defaultIncome = 1_200_000 }: Props) => {
  const [grossIncome,           setGrossIncome]           = useState(defaultIncome);
  const [section80C,            setSection80C]            = useState(100_000);
  const [nps80CCD,              setNps80CCD]              = useState(0);
  const [healthInsuranceSelf,   setHealthInsuranceSelf]   = useState(25_000);
  const [healthInsuranceParents,setHealthInsuranceParents]= useState(0);
  const [homeLoanInterest,      setHomeLoanInterest]      = useState(0);
  const [hra,                   setHra]                   = useState(0);
  const [otherDeductions,       setOtherDeductions]       = useState(0);
  const [seniorCitizen,         setSeniorCitizen]         = useState(false);
  const [seniorParents,         setSeniorParents]         = useState(false);

  const inp: TaxInputs = {
    grossIncome, section80C, nps80CCD, healthInsuranceSelf, healthInsuranceParents,
    homeLoanInterest, hra, otherDeductions, seniorCitizen, seniorParents,
  };

  const r = useMemo(() => computeTax(inp), [
    grossIncome, section80C, nps80CCD, healthInsuranceSelf, healthInsuranceParents,
    homeLoanInterest, hra, otherDeductions, seniorCitizen, seniorParents,
  ]);

  const oldIsBetter = r.oldTaxWithCess <= r.newTaxWithCess;
  const saving      = Math.abs(r.savings);

  const chartData = [
    { name: "Gross Income",    old: grossIncome,         new: grossIncome },
    { name: "Taxable Income",  old: r.oldTaxableIncome,  new: r.newTaxableIncome },
    { name: "Tax Payable",     old: r.oldTaxWithCess,    new: r.newTaxWithCess },
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">🇮🇳</span>
        <h3 className="text-sm font-bold text-gray-900">Tax Saving Calculator</h3>
        <span className="ml-auto text-[10px] text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">FY 2024-25</span>
      </div>
      <p className="text-xs text-gray-400 mb-5">Old vs New Regime comparison with 80C, 80D, NPS & HRA optimisation.</p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Column 1: Income & Toggles ── */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">Income</p>
          <MoneyField label="Gross Annual Income" value={grossIncome} onChange={setGrossIncome} />
          <div className="flex flex-col gap-2 pt-1">
            <Toggle label="I am a Senior Citizen (60+)" value={seniorCitizen} onChange={setSeniorCitizen} />
            <Toggle label="Parents are Senior Citizens" value={seniorParents} onChange={setSeniorParents} />
          </div>

          <hr className="border-gray-100" />
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">Section 80C</p>
          <MoneyField
            label="80C Investments"
            sub="EPF, ELSS, PPF, LIC, NSC, home loan principal…"
            value={section80C} max={150_000} onChange={setSection80C}
          />

          {/* 80C headroom indicator */}
          <div>
            <div className="flex justify-between text-[10px] text-gray-400 mb-1">
              <span>80C utilised</span>
              <span className={r.remaining80C > 0 ? "text-orange-500 font-semibold" : "text-green-600 font-semibold"}>
                {r.remaining80C > 0 ? `₹${(r.remaining80C / 1000).toFixed(0)}K remaining` : "Fully utilised ✓"}
              </span>
            </div>
            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-1.5 rounded-full transition-all"
                style={{
                  width:           `${Math.min(section80C / 150_000 * 100, 100)}%`,
                  backgroundColor: r.remaining80C > 0 ? "#F59E0B" : "#10B981",
                }}
              />
            </div>
          </div>

          <MoneyField label="NPS — 80CCD(1B)" sub="Over and above 80C" value={nps80CCD} max={50_000} onChange={setNps80CCD} />
        </div>

        {/* ── Column 2: More deductions ── */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">80D — Health Insurance</p>
          <MoneyField
            label="Self & Family premium"
            sub={seniorCitizen ? "Senior citizen limit: ₹50,000" : "Standard limit: ₹25,000"}
            value={healthInsuranceSelf}
            max={seniorCitizen ? 50_000 : 25_000}
            onChange={setHealthInsuranceSelf}
          />
          <MoneyField
            label="Parents' premium"
            sub={seniorParents ? "Senior citizen parents: ₹50,000" : "Standard limit: ₹25,000"}
            value={healthInsuranceParents}
            max={seniorParents ? 50_000 : 25_000}
            onChange={setHealthInsuranceParents}
          />

          <hr className="border-gray-100" />
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">Other Deductions (Old Regime)</p>
          <MoneyField label="Home Loan Interest — Sec 24(b)" value={homeLoanInterest} max={200_000} onChange={setHomeLoanInterest} />
          <MoneyField label="HRA Exemption" sub="As calculated / Form 16" value={hra} onChange={setHra} />
          <MoneyField label="Other (80G, 80E, 80TTA…)" value={otherDeductions} onChange={setOtherDeductions} />
        </div>

        {/* ── Column 3: Results ── */}
        <div className="space-y-4">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">Result</p>

          <div className="grid grid-cols-2 gap-3">
            <RegimeBadge regime="Old Regime" tax={r.oldTaxWithCess} effective={r.effectiveOldPct} recommended={oldIsBetter} />
            <RegimeBadge regime="New Regime" tax={r.newTaxWithCess} effective={r.effectiveNewPct} recommended={!oldIsBetter} />
          </div>

          {/* Verdict banner */}
          <div className={`rounded-xl p-3 border text-xs font-medium flex items-start gap-2 ${
            oldIsBetter ? "bg-green-50 border-green-200 text-green-800" : "bg-blue-50 border-blue-200 text-blue-800"
          }`}>
            <span className="text-base mt-0.5">{oldIsBetter ? "💡" : "🆕"}</span>
            <div>
              {saving > 0 ? (
                <>
                  <span className="font-bold">{oldIsBetter ? "Old Regime" : "New Regime"}</span> saves{" "}
                  <span className="font-bold">{fmt(saving)}</span> in tax this year.
                </>
              ) : (
                "Both regimes result in the same tax. Consider Old Regime for future deduction flexibility."
              )}
              {r.remaining80C > 0 && oldIsBetter && (
                <p className="mt-1 font-normal">
                  Invest {fmt(r.remaining80C)} more in 80C instruments to fully utilise the ₹1.5L limit.
                </p>
              )}
              {!oldIsBetter && (
                <p className="mt-1 font-normal">
                  New Regime offers simpler compliance with no investment obligations.
                </p>
              )}
            </div>
          </div>

          {/* Deduction breakdown (old regime) */}
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mb-2">Old Regime Deductions</p>
            {[
              ["Standard Deduction",   50_000],
              ["Section 80C",          r.cap80C],
              ["NPS 80CCD(1B)",        r.capNPS],
              ["Health Ins. (Self)",   r.cap80DSelf],
              ["Health Ins. (Parents)",r.cap80DParents],
              ["Home Loan Interest",   Math.min(homeLoanInterest, 200_000)],
              ["HRA Exemption",        hra],
              ["Other Deductions",     otherDeductions],
            ].filter(([, v]) => (v as number) > 0).map(([l, v]) => (
              <div key={l as string} className="flex justify-between text-[10px] py-0.5">
                <span className="text-gray-500">{l as string}</span>
                <span className="font-semibold text-gray-700">{fmt(v as number)}</span>
              </div>
            ))}
            <div className="border-t border-gray-200 mt-1 pt-1 flex justify-between text-xs font-bold">
              <span className="text-gray-700">Total Deductions</span>
              <span className="text-primary">{fmt(r.oldDeductions)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Chart ── */}
      <div className="mt-6">
        <p className="text-xs font-medium text-gray-500 mb-3">Old vs New Regime — Side-by-Side</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} margin={{ top: 4, right: 8, left: -4, bottom: 0 }} barSize={28}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} tickLine={false} />
            <YAxis tick={{ fontSize: 9 }} tickLine={false} tickFormatter={fmtShort} width={52} />
            <Tooltip
              formatter={(val: number, name: string) => [fmt(val), name === "old" ? "Old Regime" : "New Regime"]}
              contentStyle={{ fontSize: 11 }}
            />
            <Legend
              iconSize={8}
              wrapperStyle={{ fontSize: 10 }}
              formatter={(v) => v === "old" ? "Old Regime" : "New Regime"}
            />
            <Bar dataKey="old" fill="#ED1C25" radius={[4, 4, 0, 0]} />
            <Bar dataKey="new" fill="#3B82F6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-[10px] text-gray-300 mt-3 text-center">
        Calculations based on FY 2024-25 slabs including 4% cess. Standard deduction: ₹50K (Old) / ₹75K (New).
        Rebate u/s 87A applied. For illustration only — consult a CA for tax filing.
      </p>
    </div>
  );
};

export default TaxSavingCalculator;
