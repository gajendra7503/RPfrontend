import DashboardLayout from "../layouts/DashboardLayout";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../api/axios";
import toast from "react-hot-toast";

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";

import Card from "../components/ui/Card";
import Loader from "../components/ui/Loader";
import Button from "../components/ui/Button";


// ── Types ─────────────────────────────────────────────────────────────────────

interface DashboardSummary {
  totalClients: number;
  totalPlans: number;
  totalCorpus: number;
  totalMonthlyInvestment: number;
  totalCurrentSavings: number;
  averageCorpus: number;
  highestCorpus: number;
  latestPlan: {
    currentAge: number;
    retirementAge: number;
    targetCorpus: number;
    monthlyInvestment: number;
    currentSavings: number;
    createdAt: string;
    clientName: string;
  } | null;
  totalGoals: number;
  totalGoalAmount: number;
  totalGoalSaved: number;
  totalMonthlyContrib: number;
  goalsAchieved: number;
  goalsAtRisk: number;
  goalsOnTrack: number;
  goalsByType: { type: string; amount: number }[];
}


// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtINR = (n: number) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtShort = (n: number) => {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000)    return `₹${(n / 100_000).toFixed(2)} L`;
  return fmtINR(n);
};

const GOAL_TYPE_LABELS: Record<string, string> = {
  RETIREMENT: "Retirement", HOUSE: "House", EDUCATION: "Education",
  EMERGENCY: "Emergency", VEHICLE: "Vehicle", TRAVEL: "Travel", OTHER: "Other",
};

const GOAL_COLORS = ["#ED1C25", "#10B981", "#3B82F6", "#F59E0B", "#8B5CF6", "#EC4899", "#6B7280"];


// ── Stat Card ─────────────────────────────────────────────────────────────────

const StatCard = ({
  icon, label, value, sub, accent = "red",
}: {
  icon: string; label: string; value: string; sub?: string;
  accent?: "red" | "green" | "blue" | "yellow";
}) => {
  const accentClass = {
    red:    "border-l-primary",
    green:  "border-l-green-500",
    blue:   "border-l-blue-500",
    yellow: "border-l-yellow-500",
  }[accent];

  return (
    <div className={`bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-start gap-4 border-l-4 ${accentClass}`}>
      <div className="text-2xl mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
        <p className="text-xl font-bold text-gray-900 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
};


// ── Page ─────────────────────────────────────────────────────────────────────

const DashboardPage = () => {

  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchSummary = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/dashboard/summary");
      setSummary(res.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSummary(); }, []);

  // Savings progress
  const savedPct = summary && summary.totalCorpus > 0
    ? Math.min(Math.round(summary.totalCurrentSavings / summary.totalCorpus * 100), 100)
    : 0;

  const savingsChartData = summary
    ? [
        { name: "Already Saved",  value: summary.totalCurrentSavings },
        { name: "Still Required", value: Math.max(summary.totalCorpus - summary.totalCurrentSavings, 0) },
      ]
    : [];

  // Goals status pie
  const goalsStatusData = summary
    ? [
        { name: "On Track",  value: summary.goalsOnTrack,  color: "#10B981" },
        { name: "At Risk",   value: summary.goalsAtRisk,   color: "#F59E0B" },
        { name: "Achieved",  value: summary.goalsAchieved, color: "#ED1C25" },
      ].filter(d => d.value > 0)
    : [];

  // Goal type bar chart
  const goalTypeData = (summary?.goalsByType || []).map(g => ({
    name: GOAL_TYPE_LABELS[g.type] || g.type,
    amount: Math.round(g.amount / 100_000), // in Lakhs
  }));

  const goalSavedPct = summary && summary.totalGoalAmount > 0
    ? Math.min(Math.round(summary.totalGoalSaved / summary.totalGoalAmount * 100), 100)
    : 0;

  return (
    <DashboardLayout>
      <div>

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-400 mt-0.5 text-sm">Overview of all clients, plans and goals</p>
          </div>
          <Button onClick={() => navigate("/clients")}>
            + New Client
          </Button>
        </div>


        {loading ? <Loader /> : !summary ? null : (
          <>

            {/* ── Section 1: Key Metrics ──────────────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <StatCard icon="👥" label="Total Clients"   value={String(summary.totalClients)}  accent="blue" />
              <StatCard icon="📁" label="Total Plans"     value={String(summary.totalPlans)}    accent="red" />
              <StatCard icon="🎯" label="Total Goals"     value={String(summary.totalGoals)}    accent="green" />
              <StatCard icon="✅" label="Goals Achieved"  value={`${summary.goalsAchieved} / ${summary.totalGoals}`} accent="yellow" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <StatCard
                icon="🏦"
                label="Total Target Corpus"
                value={fmtShort(summary.totalCorpus)}
                sub={`Avg: ${fmtShort(summary.averageCorpus)} per plan`}
                accent="red"
              />
              <StatCard
                icon="📈"
                label="Total Monthly SIP"
                value={fmtINR(summary.totalMonthlyInvestment)}
                sub="Across all client plans"
                accent="green"
              />
              <StatCard
                icon="💰"
                label="Total Goal Target"
                value={fmtShort(summary.totalGoalAmount)}
                sub={`${fmtShort(summary.totalGoalSaved)} saved (${goalSavedPct}%)`}
                accent="blue"
              />
            </div>


            {/* ── Section 2: Charts row ───────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

              {/* Plans Savings Progress */}
              <Card>
                <h2 className="text-sm font-semibold text-gray-800 mb-1">Plans — Savings Progress</h2>
                <p className="text-xs text-gray-400 mb-3">Current savings vs total corpus target</p>

                {summary.totalPlans === 0 ? (
                  <div className="flex flex-col items-center justify-center h-44 text-gray-400 text-xs gap-2">
                    <span className="text-3xl">📊</span>
                    No plans yet
                    <Button className="text-xs py-1.5 mt-1" onClick={() => navigate("/clients")}>
                      Create First Client
                    </Button>
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={savingsChartData} dataKey="value" outerRadius={70} innerRadius={40} paddingAngle={3}
                          label={({ percent }) => percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ""}>
                          {savingsChartData.map((_, i) => (
                            <Cell key={i} fill={["#10B981", "#ED1C25"][i]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => fmtINR(v)} />
                        <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2">
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-1.5 bg-green-500 rounded-full" style={{ width: `${savedPct}%` }} />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                        <span>Saved: {fmtShort(summary.totalCurrentSavings)}</span>
                        <span>Target: {fmtShort(summary.totalCorpus)}</span>
                      </div>
                    </div>
                  </>
                )}
              </Card>

              {/* Goals Status */}
              <Card>
                <h2 className="text-sm font-semibold text-gray-800 mb-1">Goals Status</h2>
                <p className="text-xs text-gray-400 mb-3">Breakdown by current status</p>

                {summary.totalGoals === 0 ? (
                  <div className="flex flex-col items-center justify-center h-44 text-gray-400 text-xs gap-2">
                    <span className="text-3xl">🎯</span>
                    No goals yet
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={goalsStatusData} dataKey="value" outerRadius={70} innerRadius={40} paddingAngle={3}
                          label={({ name, percent }) => percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ""}>
                          {goalsStatusData.map((d, i) => (
                            <Cell key={i} fill={d.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="grid grid-cols-3 gap-1 mt-2 text-center">
                      {[
                        { label: "On Track", val: summary.goalsOnTrack,  color: "text-green-600" },
                        { label: "At Risk",  val: summary.goalsAtRisk,   color: "text-yellow-600" },
                        { label: "Achieved", val: summary.goalsAchieved, color: "text-primary" },
                      ].map(({ label, val, color }) => (
                        <div key={label} className="bg-gray-50 rounded-lg p-1.5">
                          <p className={`text-base font-bold ${color}`}>{val}</p>
                          <p className="text-[10px] text-gray-400">{label}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>

              {/* Goal Type Breakdown */}
              <Card>
                <h2 className="text-sm font-semibold text-gray-800 mb-1">Goals by Type</h2>
                <p className="text-xs text-gray-400 mb-3">Target amount in Lakhs</p>

                {goalTypeData.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-44 text-gray-400 text-xs gap-2">
                    <span className="text-3xl">📌</span>
                    No goals yet
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={210}>
                    <BarChart data={goalTypeData} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                      <YAxis tick={{ fontSize: 9 }} unit="L" />
                      <Tooltip formatter={(v: number) => [`${v}L`, "Target"]} />
                      <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                        {goalTypeData.map((_, i) => (
                          <Cell key={i} fill={GOAL_COLORS[i % GOAL_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>

            </div>


            {/* ── Section 3: Latest Plan + Goal Savings Progress ──────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              {/* Latest Plan */}
              <Card>
                <h2 className="text-sm font-semibold text-gray-800 mb-4">Latest Client Plan</h2>

                {!summary.latestPlan ? (
                  <div className="text-center py-8 text-gray-400 text-xs">
                    <div className="text-3xl mb-2">📋</div>
                    No plans created yet.
                    <div className="mt-3">
                      <Button className="text-xs py-1.5" onClick={() => navigate("/clients")}>
                        Go to Clients
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs text-gray-400 mb-3">
                      Client: <span className="font-semibold text-gray-700">{summary.latestPlan.clientName}</span>
                      <span className="mx-2">·</span>
                      {new Date(summary.latestPlan.createdAt).toLocaleDateString("en-IN")}
                    </p>
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      {[
                        ["Age Range",        `${summary.latestPlan.currentAge} → ${summary.latestPlan.retirementAge} yrs`],
                        ["Target Corpus",    fmtShort(summary.latestPlan.targetCorpus)],
                        ["Monthly SIP",      fmtINR(summary.latestPlan.monthlyInvestment)],
                        ["Current Savings",  fmtShort(summary.latestPlan.currentSavings)],
                      ].map(([l, v]) => (
                        <div key={l} className="bg-gray-50 rounded-lg p-3">
                          <p className="text-[10px] text-gray-400">{l}</p>
                          <p className="text-sm font-bold text-gray-900 mt-0.5">{v}</p>
                        </div>
                      ))}
                    </div>
                    {/* Progress */}
                    <div>
                      <div className="flex justify-between text-xs text-gray-400 mb-1">
                        <span>Savings Progress</span>
                        <span className="font-semibold text-green-600">
                          {Math.round(Math.min(summary.latestPlan.currentSavings / summary.latestPlan.targetCorpus * 100, 100))}%
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full">
                        <div className="h-2 bg-green-500 rounded-full"
                          style={{ width: `${Math.min(summary.latestPlan.currentSavings / summary.latestPlan.targetCorpus * 100, 100)}%` }} />
                      </div>
                    </div>
                    <Button variant="outline" className="w-full mt-4 text-xs py-2"
                      onClick={() => navigate("/clients")}>
                      View All Clients →
                    </Button>
                  </div>
                )}
              </Card>

              {/* Goals Savings Summary */}
              <Card>
                <h2 className="text-sm font-semibold text-gray-800 mb-4">Goals — Financial Summary</h2>

                {summary.totalGoals === 0 ? (
                  <div className="text-center py-8 text-gray-400 text-xs">
                    <div className="text-3xl mb-2">🎯</div>
                    No goals added yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {[
                      { label: "Total Goal Target",      value: fmtShort(summary.totalGoalAmount),     color: "text-gray-900",   bg: "bg-gray-50" },
                      { label: "Total Saved Towards Goals", value: fmtShort(summary.totalGoalSaved),   color: "text-green-700",  bg: "bg-green-50" },
                      { label: "Remaining to Save",      value: fmtShort(Math.max(summary.totalGoalAmount - summary.totalGoalSaved, 0)), color: "text-primary", bg: "bg-red-50" },
                      { label: "Total Monthly Contributions", value: fmtINR(summary.totalMonthlyContrib), color: "text-blue-700", bg: "bg-blue-50" },
                    ].map(({ label, value, color, bg }) => (
                      <div key={label} className={`flex items-center justify-between p-3 rounded-lg ${bg}`}>
                        <span className="text-xs text-gray-500">{label}</span>
                        <span className={`text-sm font-bold ${color}`}>{value}</span>
                      </div>
                    ))}

                    {/* Overall goal progress bar */}
                    <div className="pt-2">
                      <div className="flex justify-between text-xs text-gray-400 mb-1">
                        <span>Overall Goal Progress</span>
                        <span className="font-semibold text-green-600">{goalSavedPct}%</span>
                      </div>
                      <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-2.5 rounded-full transition-all duration-500"
                          style={{
                            width: `${goalSavedPct}%`,
                            backgroundColor: goalSavedPct >= 75 ? "#10B981" : goalSavedPct >= 40 ? "#F59E0B" : "#ED1C25",
                          }}
                        />
                      </div>
                    </div>

                  </div>
                )}
              </Card>

            </div>

          </>
        )}

      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;
