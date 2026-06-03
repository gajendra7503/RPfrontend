import type { Goal } from "../../types/client.types";

// ── Score model ───────────────────────────────────────────────────────────────
// Five weighted pillars → 0-100 score

interface PlanData {
  currentAge:     number;
  retirementAge:  number;
  monthlyExpense: number;
  inflationRate:  number;
  expectedReturn: number;
  currentSavings: number;
}

interface Pillar {
  label:       string;
  score:       number; // 0-20
  max:         number;
  description: string;
  icon:        string;
}

interface ScoreResult {
  total:   number; // 0-100
  grade:   string;
  color:   string;
  ring:    string;
  pillars: Pillar[];
}

// Future value of savings after `years` at `rate`%
const fvSavings = (principal: number, rate: number, years: number) =>
  principal * Math.pow(1 + rate / 100, years);

// Future value of SIP contributions
const fvSIP = (monthly: number, rate: number, years: number) => {
  const mr = rate / 12 / 100;
  const months = years * 12;
  return monthly > 0 ? monthly * ((Math.pow(1 + mr, months) - 1) / mr) : 0;
};

export function computeScore(plan: PlanData, goals: Goal[]): ScoreResult {
  const years = Math.max(plan.retirementAge - plan.currentAge, 1);

  // --- Pillar 1: Corpus Coverage (0-30) ---
  const futureExpense = plan.monthlyExpense * Math.pow(1 + plan.inflationRate / 100, years);
  const targetCorpus  = futureExpense * 12 * 25;
  const mr            = plan.expectedReturn / 12 / 100;
  const months        = years * 12;
  const futureSav     = fvSavings(plan.currentSavings, plan.expectedReturn, years);

  // Total monthly contribution from retirement goals
  const retirementGoals = goals.filter(g => g.type === "RETIREMENT");
  const totalMonthlyContrib = retirementGoals.reduce(
    (s, g) => s + (g.monthlyContribution || 0), 0
  );
  const futureContrib  = fvSIP(totalMonthlyContrib, plan.expectedReturn, years);
  const projectedTotal = futureSav + futureContrib;
  const corpusPct      = Math.min(projectedTotal / targetCorpus, 1);
  const corpusScore    = Math.round(corpusPct * 30);

  // --- Pillar 2: Time Horizon Buffer (0-20) ---
  // More runway = more time to compound; less than 5 years is critical
  const horizonScore = years >= 30 ? 20
    : years >= 20 ? 17
    : years >= 15 ? 14
    : years >= 10 ? 10
    : years >= 5  ? 6
    : 2;

  // --- Pillar 3: Goal Diversification (0-15) ---
  // Having emergency fund, health, and retirement covered is ideal
  const hasRetirement = goals.some(g => g.type === "RETIREMENT");
  const hasEmergency  = goals.some(g => g.type === "EMERGENCY");
  const hasHealth     = goals.some(g =>
    g.type === "OTHER" && g.title.toLowerCase().includes("health")
  );
  const uniqueTypes   = new Set(goals.map(g => g.type)).size;
  const divScore =
    (hasRetirement ? 6 : 0) +
    (hasEmergency  ? 5 : 0) +
    (hasHealth     ? 2 : 0) +
    Math.min(uniqueTypes, 4) * 0.5; // bonus for breadth

  // --- Pillar 4: Goal Health (0-20) ---
  // Ratio of on-track to total goals
  const onTrack  = goals.filter(g => g.status === "ON_TRACK" || g.status === "ACHIEVED").length;
  const atRisk   = goals.filter(g => g.status === "AT_RISK").length;
  const total    = goals.length;
  const healthScore = total === 0 ? 10
    : Math.round(((onTrack * 1 + atRisk * 0.4) / total) * 20);

  // --- Pillar 5: Savings Rate Adequacy (0-15) ---
  // Monthly investment needed vs what is being contributed
  const remaining   = Math.max(targetCorpus - futureSav, 0);
  const needed      = remaining > 0
    ? (remaining * mr) / (Math.pow(1 + mr, months) - 1)
    : 0;
  const savingsRatio = needed === 0 ? 1 : Math.min(totalMonthlyContrib / needed, 1);
  const savingsScore = Math.round(savingsRatio * 15);

  const totalScore = Math.min(
    Math.round(corpusScore + horizonScore + divScore + healthScore + savingsScore),
    100,
  );

  const grade =
    totalScore >= 85 ? "Excellent" :
    totalScore >= 70 ? "Good"      :
    totalScore >= 50 ? "Fair"      :
    totalScore >= 30 ? "At Risk"   : "Critical";

  const color =
    totalScore >= 85 ? "#10B981" :
    totalScore >= 70 ? "#3B82F6" :
    totalScore >= 50 ? "#F59E0B" :
    totalScore >= 30 ? "#F97316" : "#EF4444";

  const ring =
    totalScore >= 85 ? "text-green-600 bg-green-50 border-green-200" :
    totalScore >= 70 ? "text-blue-600 bg-blue-50 border-blue-200"    :
    totalScore >= 50 ? "text-yellow-600 bg-yellow-50 border-yellow-200" :
    totalScore >= 30 ? "text-orange-600 bg-orange-50 border-orange-200" :
    "text-red-600 bg-red-50 border-red-200";

  return {
    total: totalScore,
    grade,
    color,
    ring,
    pillars: [
      {
        label:       "Corpus Coverage",
        score:       corpusScore,
        max:         30,
        icon:        "🏦",
        description: `${Math.round(corpusPct * 100)}% of target corpus projected`,
      },
      {
        label:       "Time Horizon",
        score:       horizonScore,
        max:         20,
        icon:        "⏳",
        description: `${years} years to retirement`,
      },
      {
        label:       "Goal Diversification",
        score:       Math.round(divScore),
        max:         15,
        icon:        "🎯",
        description: `${uniqueTypes} goal type${uniqueTypes !== 1 ? "s" : ""} covering ${goals.length} goal${goals.length !== 1 ? "s" : ""}`,
      },
      {
        label:       "Goal Health",
        score:       healthScore,
        max:         20,
        icon:        "💚",
        description: `${onTrack} of ${total} goals on track or achieved`,
      },
      {
        label:       "Savings Adequacy",
        score:       savingsScore,
        max:         15,
        icon:        "💰",
        description: needed === 0
          ? "Corpus covered by existing savings"
          : `Contributing ${Math.round(savingsRatio * 100)}% of required ₹${Math.round(needed).toLocaleString("en-IN")}/mo`,
      },
    ],
  };
}

// ── SVG Ring ──────────────────────────────────────────────────────────────────

const ScoreRing = ({ score, color }: { score: number; color: string }) => {
  const r   = 54;
  const c   = 2 * Math.PI * r;
  const pct = score / 100;

  return (
    <svg width="140" height="140" viewBox="0 0 140 140" className="rotate-[-90deg]">
      {/* Track */}
      <circle cx="70" cy="70" r={r} fill="none" stroke="#E5E7EB" strokeWidth="12" />
      {/* Fill */}
      <circle
        cx="70" cy="70" r={r}
        fill="none"
        stroke={color}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${pct * c} ${c}`}
        style={{ transition: "stroke-dasharray 0.8s ease" }}
      />
    </svg>
  );
};

// ── Pillar Bar ────────────────────────────────────────────────────────────────

const PillarBar = ({ pillar, color }: { pillar: Pillar; color: string }) => {
  const pct = (pillar.score / pillar.max) * 100;
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-medium text-gray-700 flex items-center gap-1">
          <span>{pillar.icon}</span> {pillar.label}
        </span>
        <span className="text-xs font-bold text-gray-900">
          {pillar.score}/{pillar.max}
        </span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mb-1">
        <div
          className="h-1.5 rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <p className="text-[10px] text-gray-400">{pillar.description}</p>
    </div>
  );
};

// ── Widget ────────────────────────────────────────────────────────────────────

interface Props {
  plan:  PlanData;
  goals: Goal[];
}

const RetirementReadinessScore = ({ plan, goals }: Props) => {
  const result = computeScore(plan, goals);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <h3 className="text-sm font-bold text-gray-900 mb-4">Retirement Readiness Score</h3>

      {/* Score ring + grade */}
      <div className="flex items-center gap-5 mb-5">
        <div className="relative flex-shrink-0">
          <ScoreRing score={result.total} color={result.color} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold text-gray-900">{result.total}</span>
            <span className="text-[10px] text-gray-400 font-medium">/ 100</span>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <span className={`inline-block text-sm font-bold px-3 py-1 rounded-full border ${result.ring} mb-2`}>
            {result.grade}
          </span>
          <p className="text-xs text-gray-500 leading-relaxed">
            {result.total >= 85
              ? "Client is well-prepared for retirement across all key dimensions."
              : result.total >= 70
              ? "Strong overall plan with minor gaps to address."
              : result.total >= 50
              ? "Moderate readiness — a few pillars need attention."
              : result.total >= 30
              ? "Significant gaps. Review contributions and goal health."
              : "Immediate action needed across multiple pillars."}
          </p>
        </div>
      </div>

      {/* Pillar breakdown */}
      <div className="space-y-3">
        {result.pillars.map(p => (
          <PillarBar key={p.label} pillar={p} color={result.color} />
        ))}
      </div>
    </div>
  );
};

export default RetirementReadinessScore;
