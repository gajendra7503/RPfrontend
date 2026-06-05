import DashboardLayout from "../layouts/DashboardLayout";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../api/axios";
import toast from "react-hot-toast";
import { useRef } from "react";

import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";

import Card from "../components/ui/Card";
import Loader from "../components/ui/Loader";
import Button from "../components/ui/Button";


// ── Extra Types ───────────────────────────────────────────────────────────────

interface AtRiskClient {
  id: number;
  name: string;
  atRiskCount: number;
  atRiskGoals: string[];
}

interface ActivityClient {
  id: number;
  name: string;
  lastPortalLogin: string | null;
  lastGoalUpdate: string | null;
  lastDocumentUpload: string | null;
}

interface AllClient {
  id: number;
  name: string;
}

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

// ── Relative time ─────────────────────────────────────────────────────────────

const relativeTime = (dateStr: string | null): string => {
  if (!dateStr) return "Never";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30)  return `${days} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
};

// ── Page ─────────────────────────────────────────────────────────────────────

const DashboardPage = () => {

  const navigate = useNavigate();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(false);

  // At-Risk
  const [atRisk, setAtRisk]     = useState<AtRiskClient[]>([]);
  // Activity
  const [activity, setActivity] = useState<ActivityClient[]>([]);
  // Bulk Email
  const [allClients, setAllClients]           = useState<AllClient[]>([]);
  const [showBulkEmail, setShowBulkEmail]     = useState(false);
  const [bulkSubject, setBulkSubject]         = useState("");
  const [bulkBody, setBulkBody]               = useState("");
  const [bulkMode, setBulkMode]               = useState<"all" | "select">("all");
  const [selectedIds, setSelectedIds]         = useState<number[]>([]);
  const [sendingBulk, setSendingBulk]         = useState(false);
  const [bulkResult, setBulkResult]           = useState<string | null>(null);
  const bulkModalRef = useRef<HTMLDivElement>(null);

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

  const fetchAtRisk = async () => {
    try {
      const res = await axiosInstance.get("/clients/at-risk");
      setAtRisk(res.data.data ?? res.data);
    } catch { /* non-critical */ }
  };

  const fetchActivity = async () => {
    try {
      const res = await axiosInstance.get("/clients/activity");
      setActivity(res.data.data ?? res.data);
    } catch { /* non-critical */ }
  };

  const fetchAllClients = async () => {
    try {
      const res = await axiosInstance.get("/clients");
      setAllClients(res.data.data ?? res.data);
    } catch { /* non-critical */ }
  };

  useEffect(() => {
    fetchSummary();
    fetchAtRisk();
    fetchActivity();
    fetchAllClients();
  }, []);

  const handleBulkSend = async () => {
    if (!bulkSubject.trim() || !bulkBody.trim()) {
      toast.error("Subject and body are required");
      return;
    }
    try {
      setSendingBulk(true);
      const payload: { subject: string; body: string; clientIds?: number[] } = {
        subject: bulkSubject,
        body: bulkBody,
      };
      if (bulkMode === "select") {
        if (selectedIds.length === 0) { toast.error("Select at least one client"); return; }
        payload.clientIds = selectedIds;
      }
      const res = await axiosInstance.post("/clients/bulk-email", payload);
      const count = res.data.count ?? selectedIds.length ?? allClients.length;
      setBulkResult(`Sent to ${count} client${count !== 1 ? "s" : ""}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to send emails");
    } finally {
      setSendingBulk(false);
    }
  };

  const closeBulkModal = () => {
    setShowBulkEmail(false);
    setBulkSubject("");
    setBulkBody("");
    setBulkMode("all");
    setSelectedIds([]);
    setBulkResult(null);
  };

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
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowBulkEmail(true)}>
              📧 Bulk Email
            </Button>
            <Button onClick={() => navigate("/clients")}>
              + New Client
            </Button>
          </div>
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
                          label={({ percent }) => (percent ?? 0) > 0.05 ? `${((percent ?? 0) * 100).toFixed(0)}%` : ""}>
                          {savingsChartData.map((_, i) => (
                            <Cell key={i} fill={["#10B981", "#ED1C25"][i]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => fmtINR(Number(v ?? 0))} />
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
                          label={({ percent }) => (percent ?? 0) > 0.05 ? `${((percent ?? 0) * 100).toFixed(0)}%` : ""}>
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
                      <Tooltip formatter={(v) => [`${Number(v ?? 0)}L`, "Target"]} />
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

          {/* ── Section: At-Risk Clients ──────────────────────────────── */}
          <div className="mt-6">
            <h2 className="text-sm font-semibold text-gray-800 mb-3">⚠️ At-Risk Goals</h2>
            {atRisk.length === 0 ? (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-sm text-green-700">
                ✅ All clients are on track!
              </div>
            ) : (
              <div className="space-y-2">
                {atRisk.map(c => (
                  <div key={c.id} className="bg-white rounded-xl border border-yellow-100 shadow-sm p-4 flex items-center gap-4">
                    <div className="flex-shrink-0 w-9 h-9 rounded-full bg-yellow-100 text-yellow-700 flex items-center justify-center font-bold text-sm">
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900">{c.name}</p>
                      <p className="text-xs text-yellow-600 mt-0.5">
                        {c.atRiskCount} at-risk goal{c.atRiskCount !== 1 ? "s" : ""}
                        {c.atRiskGoals?.length > 0 && (
                          <span className="text-gray-400 ml-1">
                            — {c.atRiskGoals.slice(0, 3).join(", ")}{c.atRiskGoals.length > 3 ? "…" : ""}
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => navigate(`/clients/${c.id}`)}
                      className="text-xs text-primary hover:underline flex-shrink-0"
                    >
                      View Client →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Section: Client Activity Log ──────────────────────────── */}
          {activity.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold text-gray-800 mb-3">Recent Activity</h2>
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Client</th>
                      <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Last Portal Login</th>
                      <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Last Goal Update</th>
                      <th className="text-left text-xs font-semibold text-gray-500 px-4 py-3">Last Document Upload</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activity.slice(0, 10).map(c => (
                      <tr key={c.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                        <td className="px-4 py-3 flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold flex-shrink-0">
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-gray-800 text-xs">{c.name}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">{relativeTime(c.lastPortalLogin)}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{relativeTime(c.lastGoalUpdate)}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{relativeTime(c.lastDocumentUpload)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          </>
        )}

      </div>

      {/* ── Bulk Email Modal ──────────────────────────────────────────── */}
      {showBulkEmail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            ref={bulkModalRef}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900">📧 Bulk Email</h2>
              <button onClick={closeBulkModal} className="text-gray-400 hover:text-gray-700 text-xl">✕</button>
            </div>

            {bulkResult ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-3">✅</div>
                <p className="text-lg font-semibold text-green-700">{bulkResult}</p>
                <button onClick={closeBulkModal}
                  className="mt-4 bg-primary text-white text-sm px-5 py-2 rounded-lg hover:opacity-90">
                  Close
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-600">Subject *</label>
                  <input type="text" value={bulkSubject} onChange={e => setBulkSubject(e.target.value)}
                    placeholder="Email subject"
                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-600">Body *</label>
                  <textarea value={bulkBody} onChange={e => setBulkBody(e.target.value)}
                    rows={5} placeholder="Email body..."
                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary resize-none" />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-gray-600">Recipients</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input type="radio" checked={bulkMode === "all"} onChange={() => setBulkMode("all")} />
                      All clients ({allClients.length})
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input type="radio" checked={bulkMode === "select"} onChange={() => setBulkMode("select")} />
                      Select clients
                    </label>
                  </div>

                  {bulkMode === "select" && (
                    <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto p-2 space-y-1">
                      {allClients.map(c => (
                        <label key={c.id} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(c.id)}
                            onChange={e => setSelectedIds(prev =>
                              e.target.checked ? [...prev, c.id] : prev.filter(i => i !== c.id)
                            )}
                          />
                          {c.name}
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button onClick={handleBulkSend} disabled={sendingBulk}
                    className="flex-1 bg-primary text-white text-sm py-2.5 rounded-lg hover:opacity-90 disabled:opacity-60">
                    {sendingBulk ? "Sending..." : "Send Email"}
                  </button>
                  <button onClick={closeBulkModal}
                    className="border border-gray-200 text-gray-600 text-sm px-5 py-2.5 rounded-lg hover:bg-gray-50">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </DashboardLayout>
  );
};

export default DashboardPage;
