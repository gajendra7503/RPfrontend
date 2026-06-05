import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";

import axiosInstance from "../api/axios";
import type { Client, ClientPlan, Goal, GoalType, GoalStatus } from "../types/client.types";

import DashboardLayout from "../layouts/DashboardLayout";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import Loader from "../components/ui/Loader";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import GoalProjectionChart from "../components/ui/GoalProjectionChart";
import RetirementReadinessScore from "../components/ui/RetirementReadinessScore";
import SIPStepUpCalculator from "../components/ui/SIPStepUpCalculator";
import TaxSavingCalculator from "../components/ui/TaxSavingCalculator";
import AdvisorDocumentsTab from "../components/ui/AdvisorDocumentsTab";
import WhatIfSimulator from "../components/ui/WhatIfSimulator";
import NetWorthTracker from "../components/ui/NetWorthTracker";
import FinancialCalculators from "../components/ui/FinancialCalculators";
import MeetingNotesTab from "../components/ui/MeetingNotesTab";
import BajajCalculators from "../components/ui/BajajCalculators";
import { GoalCalc, EducationCalc, HouseCalc, OtherGoalCalc } from "../components/ui/GoalCalculators";

// ── Schemas ───────────────────────────────────────────────────────────────────

// Pre & Post Retirement returns are FIXED by Bajaj Capital — not user-editable
const FIXED_PRE_ROR  = 12;  // % — Pre-Retirement Return
const FIXED_POST_ROR = 8;   // % — Post-Retirement Return

const planSchema = z.object({
  currentAge:        z.number({ message: "Required" }).min(18, "Min 18").max(80, "Max 80"),
  retirementAge:     z.number({ message: "Required" }).min(40, "Min 40").max(85, "Max 85"),
  monthlyExpense:    z.number({ message: "Required" }).min(1000, "Min ₹1,000"),
  inflationRate:     z.number({ message: "Required" }).min(1, "Min 1%").max(30, "Max 30%"),
  currentSavings:    z.number({ message: "Required" }).min(0, "Min 0"),
  lifeExpectancy:    z.number({ message: "Required" }).min(50, "Min 50").max(100, "Max 100"),
  monthlySIPContrib: z.number({ message: "Required" }).min(0, "Min 0"),
}).refine(d => d.retirementAge > d.currentAge, {
  message: "Retirement age must be greater than current age",
  path: ["retirementAge"],
}).refine(d => d.lifeExpectancy > d.retirementAge, {
  message: "Life expectancy must be greater than retirement age",
  path: ["lifeExpectancy"],
});
type PlanForm = z.infer<typeof planSchema>;

const goalSchema = z.object({
  title:               z.string().min(2, "Title required"),
  type:                z.string(),
  targetAmount:        z.number({ message: "Required" }).min(1),
  targetYear:          z.number({ message: "Required" }).min(new Date().getFullYear(), "Must be future year"),
  currentSavings:      z.number({ message: "Required" }).min(0),
  monthlyContribution: z.number({ message: "Required" }).min(0),
  status:              z.string(),
  notes:               z.string().optional(),
});
type GoalForm = z.infer<typeof goalSchema>;

// ── Constants ─────────────────────────────────────────────────────────────────

// RETIREMENT removed — handled exclusively via the Plans tab
const GOAL_TYPES: { value: GoalType; label: string; icon: string; color: string }[] = [
  { value: "HOUSE",      label: "House/Property", icon: "🏠", color: "bg-blue-50 border-blue-200 text-blue-700" },
  { value: "EDUCATION",  label: "Education",      icon: "🎓", color: "bg-purple-50 border-purple-200 text-purple-700" },
  { value: "MARRIAGE",   label: "Marriage",       icon: "💍", color: "bg-rose-50 border-rose-200 text-rose-700" },
  { value: "EMERGENCY",  label: "Emergency Fund", icon: "🛡️", color: "bg-yellow-50 border-yellow-200 text-yellow-700" },
  { value: "VEHICLE",    label: "Vehicle",        icon: "🚗", color: "bg-green-50 border-green-200 text-green-700" },
  { value: "TRAVEL",     label: "Travel",         icon: "✈️", color: "bg-pink-50 border-pink-200 text-pink-700" },
  { value: "OTHER",      label: "Other",          icon: "📌", color: "bg-gray-50 border-gray-200 text-gray-700" },
];

const STATUS_STYLES: Record<GoalStatus, string> = {
  ON_TRACK: "bg-green-100 text-green-700",
  AT_RISK:  "bg-yellow-100 text-yellow-700",
  ACHIEVED: "bg-red-100 text-red-700",
};

const fmt = (n: number) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

// ── Slider with editable badge ────────────────────────────────────────────────

const SliderField = ({ label, value, min, max, step, unit = "", error, onChange }: {
  label: string; value: number; min: number; max: number;
  step: number; unit?: string; error?: string;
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
      {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
    </div>
  );
};

// ── Live Calculators ──────────────────────────────────────────────────────────

// 25x rule (standard — stored as the canonical plan values)
function calcPlan(d: Partial<PlanForm>) {
  const { currentAge, retirementAge, monthlyExpense, inflationRate, currentSavings } = d;
  if (!currentAge || !retirementAge || !monthlyExpense || !inflationRate || currentSavings == null) return null;
  if (retirementAge <= currentAge) return null;

  const years = retirementAge - currentAge;
  const futureMonthlyExpense = monthlyExpense * Math.pow(1 + inflationRate / 100, years);
  const targetCorpus = futureMonthlyExpense * 12 * 25;
  const monthlyRate = FIXED_PRE_ROR / 12 / 100;
  const months = years * 12;
  const futureSavings = currentSavings * Math.pow(1 + FIXED_PRE_ROR / 100, years);
  const remaining = targetCorpus - futureSavings;
  const monthlyInvestment = remaining > 0
    ? (remaining * monthlyRate) / (Math.pow(1 + monthlyRate, months) - 1)
    : 0;

  return {
    futureMonthlyExpense: Math.round(futureMonthlyExpense),
    targetCorpus: Math.round(targetCorpus),
    monthlyInvestment: Math.max(0, Math.round(monthlyInvestment)),
    yearsToRetirement: years,
  };
}

// Bajaj formula — PV of Growing Annuity with FIXED PreROR / PostROR + life expectancy
function calcBajaj(d: Partial<PlanForm>) {
  const {
    currentAge, retirementAge, monthlyExpense, inflationRate,
    currentSavings, lifeExpectancy, monthlySIPContrib,
  } = d;
  if (!currentAge || !retirementAge || !monthlyExpense || !inflationRate ||
      currentSavings == null || !lifeExpectancy)
    return null;
  if (retirementAge <= currentAge || lifeExpectancy <= retirementAge) return null;

  const yearsToRetire     = retirementAge - currentAge;
  const yearsInRetirement = lifeExpectancy - retirementAge;
  const inf  = inflationRate    / 100;
  const pre  = FIXED_PRE_ROR  / 100;
  const post = FIXED_POST_ROR / 100;

  // Inflated monthly expense at retirement
  const inflatedExpense = monthlyExpense * Math.pow(1 + inf, yearsToRetire);

  // Retirement Corpus = PV of Growing Annuity
  let retCorpus: number;
  if (Math.abs(post - inf) < 0.0001) {
    retCorpus = inflatedExpense * 12 * yearsInRetirement / (1 + post);
  } else {
    retCorpus = inflatedExpense * 12
      * ((1 - Math.pow((1 + inf) / (1 + post), yearsInRetirement)) / (post - inf));
  }

  // FV of current savings (lumpsum) + monthly SIP at PreROR
  const fvSavings = currentSavings * Math.pow(1 + pre, yearsToRetire);
  const monthly   = monthlySIPContrib ?? 0;
  const mr        = pre / 12;
  const months    = yearsToRetire * 12;
  const fvSIP     = monthly > 0 ? monthly * ((Math.pow(1 + mr, months) - 1) / mr) : 0;
  const savingsRY = fvSavings + fvSIP;

  const shortageRY      = Math.max(0, retCorpus - savingsRY);
  const lumpsum         = shortageRY > 0 ? shortageRY / Math.pow(1 + pre, yearsToRetire) : 0;
  const annualFVFactor  = (Math.pow(1 + pre, yearsToRetire) - 1) / pre;
  const additionalSIP   = shortageRY > 0 ? (shortageRY / annualFVFactor) / 12 : 0;

  return {
    yearsToRetire, yearsInRetirement,
    inflatedExpense: Math.round(inflatedExpense),
    retCorpus:       Math.round(retCorpus),
    savingsRY:       Math.round(savingsRY),
    shortageRY:      Math.round(shortageRY),
    lumpsum:         Math.round(lumpsum),
    additionalSIP:   Math.max(0, Math.round(additionalSIP)),
  };
}

// ── Reusable Result Badge ─────────────────────────────────────────────────────

const ResultBadge = ({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) => (
  <div className={`rounded-xl p-4 text-center border ${highlight ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-100"}`}>
    <p className="text-xs text-gray-500 mb-1">{label}</p>
    <p className={`text-base font-bold ${highlight ? "text-primary" : "text-gray-900"}`}>{value}</p>
  </div>
);

// ── Page ─────────────────────────────────────────────────────────────────────

type Tab = "overview" | "plans" | "goals" | "tax" | "documents" | "simulators" | "networth" | "notes";

const ClientDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("overview");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);

  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editPlanId,   setEditPlanId]   = useState<number | null>(null);
  const [deletePlanId, setDeletePlanId] = useState<number | null>(null);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);
  const [chartGoalId,    setChartGoalId]    = useState<number | null>(null);
  const [goalStatusFilter, setGoalStatusFilter] = useState<string>("ALL");
  const [goalTypeFilter,   setGoalTypeFilter]   = useState<string>("ALL");
  const [goalCalcTab,      setGoalCalcTab]      = useState<GoalType>("MARRIAGE");
  const [goalSort,         setGoalSort]         = useState<string>("default");

  // Plan form with live watch
  const planForm = useForm<PlanForm>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      currentAge: 30, retirementAge: 60, monthlyExpense: 50000,
      inflationRate: 6, currentSavings: 500000,
      lifeExpectancy: 85, monthlySIPContrib: 0,
    },
    mode: "onChange",
  });
  const planValues  = useWatch({ control: planForm.control });
  const liveResult  = calcPlan(planValues);
  const bajajResult = calcBajaj(planValues);

  const goalForm = useForm<GoalForm>({
    resolver: zodResolver(goalSchema),
    defaultValues: { type: "OTHER", status: "ON_TRACK", currentSavings: 0, monthlyContribution: 0 },
  });

  // ── Fetch ────────────────────────────────────────────────────────────────

  const fetchClient = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/clients/${id}`);
      setClient(res.data.data);
    } catch {
      toast.error("Failed to load client");
      navigate("/clients");
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchClient(); }, [id]);

  // ── Plans ────────────────────────────────────────────────────────────────

  const onAddPlan = async (data: PlanForm) => {
    try {
      // Build payload — include Bajaj extras so they're persisted
      const b = calcBajaj(data);
      const payload = {
        ...data,
        expectedReturn:       FIXED_PRE_ROR,    // always fixed
        postRetirementReturn: FIXED_POST_ROR,   // always fixed
        calculatorSource:     "BAJAJ",
        lifeExpectancy:       data.lifeExpectancy,
        shortageAtRetirement: b?.shortageRY        ?? null,
        lumpsumRequired:      b?.lumpsum            ?? null,
        additionalSipRequired:b?.additionalSIP      ?? null,
        yearsInRetirement:    b?.yearsInRetirement  ?? null,
      };
      if (editPlanId) {
        await axiosInstance.put(`/clients/${id}/plans/${editPlanId}`, payload);
        toast.success("Plan updated");
      } else {
        await axiosInstance.post(`/clients/${id}/plans`, payload);
        toast.success("Plan saved successfully");
      }
      setShowPlanForm(false);
      setEditPlanId(null);
      planForm.reset();
      fetchClient();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save plan");
    }
  };

  const handleEditPlan = (plan: ClientPlan & { lifeExpectancy?: number }) => {
    setEditPlanId(plan.id);
    planForm.reset({
      currentAge:           plan.currentAge,
      retirementAge:        plan.retirementAge,
      monthlyExpense:       plan.monthlyExpense,
      inflationRate:        plan.inflationRate,
      expectedReturn:       plan.expectedReturn,
      currentSavings:       plan.currentSavings,
      lifeExpectancy:    (plan as any).lifeExpectancy ?? 85,
      monthlySIPContrib: 0,
    });
    setShowPlanForm(true);
  };

  const handleDeletePlan = async (planId: number) => {
    try {
      await axiosInstance.delete(`/clients/${id}/plans/${planId}`);
      setClient(prev => prev ? { ...prev, plans: prev.plans.filter(p => p.id !== planId) } : prev);
      toast.success("Plan deleted");
    } catch { toast.error("Delete failed"); }
  };

  const handleDuplicatePlan = async (plan: ClientPlan) => {
    try {
      const { currentAge, retirementAge, monthlyExpense, inflationRate, expectedReturn, currentSavings } = plan;
      const res = await axiosInstance.post(`/clients/${id}/plans`, {
        currentAge, retirementAge, monthlyExpense, inflationRate, expectedReturn, currentSavings,
      });
      setClient(prev => prev ? { ...prev, plans: [res.data.data, ...prev.plans] } : prev);
      toast.success("Plan duplicated");
    } catch { toast.error("Duplicate failed"); }
  };

  // ── Goals ────────────────────────────────────────────────────────────────

  const onSaveGoal = async (data: GoalForm) => {
    try {
      if (editGoal) {
        await axiosInstance.put(`/clients/${id}/goals/${editGoal.id}`, data);
        toast.success("Goal updated");
      } else {
        await axiosInstance.post(`/clients/${id}/goals`, data);
        toast.success("Goal added");
      }
      setShowGoalForm(false); setEditGoal(null); goalForm.reset({ type: goalCalcTab, status: "ON_TRACK", currentSavings: 0, monthlyContribution: 0 });
      fetchClient();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save goal");
    }
  };

  const handleEditGoal = (goal: Goal) => {
    setEditGoal(goal);
    goalForm.reset({
      title: goal.title, type: goal.type,
      targetAmount: goal.targetAmount, targetYear: goal.targetYear,
      currentSavings: goal.currentSavings, monthlyContribution: goal.monthlyContribution,
      status: goal.status, notes: goal.notes || "",
    });
    setShowGoalForm(true); setTab("goals");
  };

  const handleDeleteGoal = async (goalId: number) => {
    try {
      await axiosInstance.delete(`/clients/${id}/goals/${goalId}`);
      setClient(prev => prev ? { ...prev, goals: prev.goals.filter(g => g.id !== goalId) } : prev);
      toast.success("Goal deleted");
    } catch { toast.error("Delete failed"); }
  };

  // ── PDF ──────────────────────────────────────────────────────────────────

  const downloadPDF = async () => {
    try {
      setPdfLoading(true);
      const res = await axiosInstance.get(`/reports/client/${id}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      window.open(url, "_blank");
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch { toast.error("Failed to generate PDF"); }
    finally { setPdfLoading(false); }
  };

  const inviteToPortal = async () => {
    if (!client?.email) { toast.error("Client has no email address on file"); return; }
    try {
      setInviteLoading(true);
      await axiosInstance.post(`/clients/${id}/invite-portal`);
      toast.success(`Portal invitation sent to ${client.email}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to send invitation");
    } finally { setInviteLoading(false); }
  };

  const emailReport = async () => {
    if (!client?.email) {
      toast.error("Client has no email address on file");
      return;
    }
    try {
      setEmailLoading(true);
      await axiosInstance.post(`/reports/client/${id}/email`);
      toast.success(`Report emailed to ${client.email}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to send email");
    } finally {
      setEmailLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  if (loading) return <DashboardLayout><Loader /></DashboardLayout>;
  if (!client) return null;

  const totalTargetCorpus = client.plans.reduce((s, p) => s + p.targetCorpus, 0);
  const totalMonthlySIP   = client.plans.reduce((s, p) => s + p.monthlyInvestment, 0);
  const totalGoalAmount   = client.goals.reduce((s, g) => s + g.targetAmount, 0);
  const achievedGoals     = client.goals.filter(g => g.status === "ACHIEVED").length;

  const TABS: { key: Tab; label: string; count?: number }[] = [
    { key: "overview", label: "Overview" },
    { key: "plans",    label: "Retirement Plans", count: client.plans.length },
    { key: "goals",    label: "Financial Goals",  count: client.goals.length },
    { key: "tax",        label: "🇮🇳 Tax Calculator" },
    { key: "documents",  label: "📂 Documents" },
    { key: "simulators", label: "🔮 Simulators" },
    { key: "networth",   label: "💎 Net Worth" },
    { key: "notes",      label: "📝 Meeting Notes" },
  ];

  return (
    <DashboardLayout>
      <div>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate("/clients")}
              className="text-gray-400 hover:text-gray-700 text-sm flex items-center gap-1">
              ← Clients
            </button>
            <div className="h-12 w-12 rounded-full overflow-hidden bg-primary text-white flex items-center justify-center font-bold text-lg flex-shrink-0 ring-2 ring-gray-100">
              {client.profileImage
                ? <img src={`${import.meta.env.VITE_API_BASE_URL?.replace("/api","") ?? "http://localhost:5000"}/uploads/profile/${client.profileImage}`} alt={client.name} className="w-full h-full object-cover" />
                : client.name.charAt(0).toUpperCase()
              }
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{client.name}</h1>
              <p className="text-sm text-gray-400">
                {client.occupation && `${client.occupation} · `}
                {client.email || client.phone || "No contact info"}
              </p>
            </div>
          </div>
          <Button onClick={inviteToPortal} disabled={inviteLoading || !client.email} variant="outline" className="gap-2">
            {inviteLoading ? "⏳ Sending..." : "🔗 Invite to Portal"}
          </Button>
          <Button onClick={emailReport} disabled={emailLoading || !client.email} variant="outline" className="gap-2">
            {emailLoading ? "⏳ Sending..." : "📧 Email Report"}
          </Button>
          <Button onClick={downloadPDF} disabled={pdfLoading} variant="outline" className="gap-2">
            {pdfLoading ? "⏳ Generating..." : "📄 Download Report"}
          </Button>
        </div>

        {/* ── Summary strip ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Retirement Plans", value: String(client.plans.length),      color: "text-primary" },
            { label: "Total Corpus Target", value: fmt(totalTargetCorpus),         color: "text-gray-900" },
            { label: "Total Monthly SIP",   value: fmt(totalMonthlySIP),           color: "text-green-600" },
            { label: "Goals",               value: `${achievedGoals}/${client.goals.length} achieved`, color: "text-yellow-600" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs text-gray-400 mb-1">{label}</p>
              <p className={`text-base font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* ── Tabs ───────────────────────────────────────────────────────── */}
        <div className="flex gap-1 border-b border-gray-200 mb-6">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? "border-primary text-primary"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}>
              {t.label}
              {t.count !== undefined && (
                <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${tab === t.key ? "bg-primary text-white" : "bg-gray-100 text-gray-500"}`}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>


        {/* ══════════════════════════════════════════════════════════════════
            TAB: OVERVIEW
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Client Info */}
            <Card>
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Client Information</h2>
              <div className="space-y-2.5">
                {[
                  ["Full Name",   client.name],
                  ["Email",       client.email       || "—"],
                  ["Phone",       client.phone       || "—"],
                  ["Occupation",  client.occupation  || "—"],
                  ["Date of Birth", client.dateOfBirth
                      ? new Date(client.dateOfBirth).toLocaleDateString("en-IN") : "—"],
                ].map(([l, v]) => (
                  <div key={l} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                    <span className="text-xs text-gray-400 w-28 flex-shrink-0">{l}</span>
                    <span className="text-xs font-medium text-gray-800 text-right">{v}</span>
                  </div>
                ))}
                {client.notes && (
                  <p className="text-xs text-gray-400 italic pt-1 border-t border-gray-50">{client.notes}</p>
                )}
              </div>
            </Card>

            {/* Latest Plan */}
            {client.plans.length > 0 && (
              <Card>
                <h2 className="text-sm font-semibold text-gray-700 mb-4">Latest Retirement Plan</h2>
                <div className="space-y-2">
                  {[
                    ["Current Age",    `${client.plans[0].currentAge} years`],
                    ["Retirement Age", `${client.plans[0].retirementAge} years`],
                    ["Monthly Expense", fmt(client.plans[0].monthlyExpense)],
                    ["Target Corpus",  fmt(client.plans[0].targetCorpus)],
                    ["Monthly SIP",    fmt(client.plans[0].monthlyInvestment)],
                  ].map(([l, v]) => (
                    <div key={l} className="flex justify-between py-1.5 border-b border-gray-50 last:border-0">
                      <span className="text-xs text-gray-400">{l}</span>
                      <span className="text-xs font-bold text-gray-900">{v}</span>
                    </div>
                  ))}
                </div>
                {/* Savings progress */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Savings Progress</span>
                    <span>{Math.round(Math.min(client.plans[0].currentSavings / client.plans[0].targetCorpus * 100, 100))}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full">
                    <div className="h-2 bg-green-500 rounded-full"
                      style={{ width: `${Math.min(client.plans[0].currentSavings / client.plans[0].targetCorpus * 100, 100)}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                    <span>Saved: {fmt(client.plans[0].currentSavings)}</span>
                    <span>Target: {fmt(client.plans[0].targetCorpus)}</span>
                  </div>
                </div>
              </Card>
            )}

            {/* Goals summary */}
            <Card>
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Goals Overview</h2>
              {client.goals.length === 0 ? (
                <div className="text-center py-6 text-gray-400 text-xs">
                  <div className="text-3xl mb-2">🎯</div>
                  No goals yet
                  <div className="mt-3">
                    <Button className="text-xs py-1.5" onClick={() => setTab("goals")}>
                      + Add First Goal
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {client.goals.slice(0, 4).map(g => {
                    const pct = Math.min(g.currentSavings / g.targetAmount * 100, 100);
                    const ti = GOAL_TYPES.find(t => t.value === g.type);
                    return (
                      <div key={g.id} className="p-2.5 rounded-lg bg-gray-50">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-medium text-gray-800 flex items-center gap-1.5">
                            {ti?.icon} {g.title}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${STATUS_STYLES[g.status]}`}>
                            {g.status.replace("_", " ")}
                          </span>
                        </div>
                        <div className="h-1.5 bg-gray-200 rounded-full">
                          <div className="h-1.5 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                          <span>{fmt(g.currentSavings)}</span>
                          <span>{fmt(g.targetAmount)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {client.goals.length > 4 && (
                    <button className="text-xs text-primary hover:underline mt-1"
                      onClick={() => setTab("goals")}>
                      View all {client.goals.length} goals →
                    </button>
                  )}
                  <button
                    className="text-xs text-primary hover:underline mt-1 block"
                    onClick={() => setTab("goals")}
                  >
                    View projections &amp; manage goals →
                  </button>
                </div>
              )}
            </Card>

            {/* Retirement Readiness Score */}
            {client.plans.length > 0 && (
              <div className="lg:col-span-3">
                <RetirementReadinessScore
                  plan={{
                    currentAge:     client.plans[0].currentAge,
                    retirementAge:  client.plans[0].retirementAge,
                    monthlyExpense: client.plans[0].monthlyExpense,
                    inflationRate:  client.plans[0].inflationRate,
                    expectedReturn: client.plans[0].expectedReturn,
                    currentSavings: client.plans[0].currentSavings,
                  }}
                  goals={client.goals}
                />
              </div>
            )}

            {/* Total goals amount */}
            {client.goals.length > 0 && (
              <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { icon: "💰", label: "Total Goal Amount",  value: fmt(totalGoalAmount),         color: "text-gray-900" },
                  { icon: "✅", label: "Goals Achieved",     value: `${achievedGoals} of ${client.goals.length}`, color: "text-green-600" },
                  { icon: "📈", label: "Monthly Contributions", value: fmt(client.goals.reduce((s, g) => s + g.monthlyContribution, 0)), color: "text-blue-600" },
                  { icon: "🗓️", label: "Nearest Goal Year",  value: String(Math.min(...client.goals.map(g => g.targetYear))), color: "text-orange-600" },
                ].map(({ icon, label, value, color }) => (
                  <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
                    <span className="text-2xl">{icon}</span>
                    <div>
                      <p className="text-xs text-gray-400">{label}</p>
                      <p className={`text-sm font-bold ${color}`}>{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: PLANS
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "plans" && (
          <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Left: Add Plan Form with live preview */}
            <div>
              <Card>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-sm font-semibold text-gray-800">
                    {showPlanForm ? (editPlanId ? "Edit Retirement Plan" : "New Retirement Plan") : "Plans"}
                  </h2>
                  {!showPlanForm && (
                    <Button onClick={() => { setEditPlanId(null); planForm.reset(); setShowPlanForm(true); }}>
                      + Add Plan
                    </Button>
                  )}
                </div>

                {showPlanForm ? (
                  <form onSubmit={planForm.handleSubmit(onAddPlan)} noValidate>

                    {/* ── Fixed return rates badge ── */}
                    <div className="flex items-center gap-2 mb-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
                      <span className="text-xs text-gray-500 font-medium">Fixed by Bajaj Capital:</span>
                      <span className="text-xs font-bold text-primary bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                        Pre-Retirement Return: {FIXED_PRE_ROR}%
                      </span>
                      <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                        Post-Retirement Return: {FIXED_POST_ROR}%
                      </span>
                      <span className="ml-auto text-[10px] text-gray-400">🔒 Not editable</span>
                    </div>

                    {/* ── Sliders ── */}
                    <div className="space-y-4 mb-4">
                      <SliderField
                        label="Current Age" value={planValues.currentAge ?? 30}
                        min={18} max={80} step={1} unit="yrs"
                        error={planForm.formState.errors.currentAge?.message}
                        onChange={v => planForm.setValue("currentAge", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Retirement Age" value={planValues.retirementAge ?? 60}
                        min={40} max={85} step={1} unit="yrs"
                        error={planForm.formState.errors.retirementAge?.message}
                        onChange={v => planForm.setValue("retirementAge", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Life Expectancy" value={planValues.lifeExpectancy ?? 85}
                        min={50} max={100} step={1} unit="yrs"
                        error={planForm.formState.errors.lifeExpectancy?.message}
                        onChange={v => planForm.setValue("lifeExpectancy", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Monthly Expense Today" value={planValues.monthlyExpense ?? 50000}
                        min={5000} max={500000} step={5000} unit="₹/mo"
                        error={planForm.formState.errors.monthlyExpense?.message}
                        onChange={v => planForm.setValue("monthlyExpense", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Current Savings (₹)" value={planValues.currentSavings ?? 0}
                        min={0} max={20000000} step={50000} unit="₹"
                        error={planForm.formState.errors.currentSavings?.message}
                        onChange={v => planForm.setValue("currentSavings", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Current Monthly SIP" value={planValues.monthlySIPContrib ?? 0}
                        min={0} max={200000} step={1000} unit="₹/mo"
                        error={planForm.formState.errors.monthlySIPContrib?.message}
                        onChange={v => planForm.setValue("monthlySIPContrib", v, { shouldValidate: true })}
                      />
                      <SliderField
                        label="Inflation Rate" value={planValues.inflationRate ?? 6}
                        min={2} max={15} step={0.5} unit="%"
                        error={planForm.formState.errors.inflationRate?.message}
                        onChange={v => planForm.setValue("inflationRate", v, { shouldValidate: true })}
                      />
                    </div>

                    {/* ── Live Bajaj results ── */}
                    {bajajResult && (
                      <div className="mt-1 mb-4 rounded-xl border border-primary/20 overflow-hidden">
                        <div className="bg-primary px-4 py-2 flex items-center justify-between">
                          <p className="text-xs font-bold text-white">🇮🇳 Bajaj Calculator — Live Results</p>
                          <p className="text-[10px] text-white/70">PV of Growing Annuity Formula</p>
                        </div>
                        <div className="bg-primary/5 p-3 grid grid-cols-2 gap-2">
                          <ResultBadge label="Inflated Monthly Expense"  value={fmt(bajajResult.inflatedExpense)} />
                          <ResultBadge label="Retirement Corpus Required" value={fmt(bajajResult.retCorpus)} highlight />
                          <ResultBadge label="Projected Savings at Ret."  value={fmt(bajajResult.savingsRY)} />
                          <ResultBadge label="Shortage at Retirement"     value={fmt(bajajResult.shortageRY)}
                            highlight={bajajResult.shortageRY > 0} />
                          {bajajResult.shortageRY > 0 && (
                            <>
                              <ResultBadge label="Lumpsum Needed Today"  value={fmt(bajajResult.lumpsum)} />
                              <ResultBadge label="Additional SIP/month"  value={`${fmt(bajajResult.additionalSIP)}/mo`} highlight />
                            </>
                          )}
                        </div>
                        <div className="bg-gray-50 px-4 py-2 grid grid-cols-3 text-center border-t border-gray-100">
                          <div>
                            <p className="text-[10px] text-gray-400">Years to Retire</p>
                            <p className="text-xs font-bold text-gray-700">{bajajResult.yearsToRetire} yrs</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-gray-400">Years in Retirement</p>
                            <p className="text-xs font-bold text-gray-700">{bajajResult.yearsInRetirement} yrs</p>
                          </div>
                          <div>
                            <p className="text-[10px] text-gray-400">Status</p>
                            <p className={`text-xs font-bold ${bajajResult.shortageRY === 0 ? "text-green-600" : "text-red-600"}`}>
                              {bajajResult.shortageRY === 0 ? "✅ Fully Funded" : "⚠️ Shortfall"}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3 mt-2">
                      <Button type="submit" disabled={planForm.formState.isSubmitting} className="flex-1">
                        {planForm.formState.isSubmitting ? "Saving..." : editPlanId ? "Update Plan" : "Save Plan"}
                      </Button>
                      <Button type="button" variant="outline"
                        onClick={() => { setShowPlanForm(false); setEditPlanId(null); planForm.reset(); }}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="text-center py-8 text-gray-400 text-sm">
                    <div className="text-4xl mb-3">🧮</div>
                    <p>Create a retirement plan with live Bajaj calculator results.</p>
                  </div>
                )}
              </Card>
            </div>

            {/* Right: Saved plans */}
            <div className="space-y-4">
              {client.plans.length === 0 ? (
                <Card>
                  <div className="text-center py-10 text-gray-400">
                    <div className="text-4xl mb-3">📊</div>
                    <p className="text-sm">No plans yet. Add the first plan on the left.</p>
                  </div>
                </Card>
              ) : (
                client.plans.map((plan, i) => (
                  <Card key={plan.id}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold bg-primary text-white px-2 py-0.5 rounded-full">
                          Plan #{i + 1}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(plan.createdAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <Button variant="outline" className="py-1 px-2.5 text-xs"
                          onClick={() => handleEditPlan(plan)}>✏️ Edit</Button>
                        <Button variant="outline" className="py-1 px-2.5 text-xs"
                          title="Duplicate this plan"
                          onClick={() => handleDuplicatePlan(plan)}>⧉ Duplicate</Button>
                        <Button variant="danger" className="py-1 px-2.5 text-xs"
                          onClick={() => setDeletePlanId(plan.id)}>🗑</Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        ["Age",           `${plan.currentAge} → ${plan.retirementAge} yrs`],
                        ["Monthly Exp",    fmt(plan.monthlyExpense)],
                        ["Inflation",      `${plan.inflationRate}%`],
                        ["Return",         `${plan.expectedReturn}%`],
                      ].map(([l, v]) => (
                        <div key={l} className="bg-gray-50 rounded-lg p-2.5">
                          <p className="text-[10px] text-gray-400">{l}</p>
                          <p className="text-xs font-bold text-gray-800 mt-0.5">{v}</p>
                        </div>
                      ))}
                    </div>

                    {/* Key results */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-red-50 rounded-lg p-3">
                        <p className="text-[10px] text-gray-400">Target Corpus</p>
                        <p className="text-sm font-bold text-primary mt-0.5">{fmt(plan.targetCorpus)}</p>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3">
                        <p className="text-[10px] text-gray-400">Monthly SIP</p>
                        <p className="text-sm font-bold text-green-700 mt-0.5">{fmt(plan.monthlyInvestment)}</p>
                      </div>
                    </div>

                    {/* Savings progress */}
                    <div className="mt-3">
                      <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                        <span>Savings Progress</span>
                        <span>{Math.round(Math.min(plan.currentSavings / plan.targetCorpus * 100, 100))}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full">
                        <div className="h-1.5 rounded-full bg-green-500"
                          style={{ width: `${Math.min(plan.currentSavings / plan.targetCorpus * 100, 100)}%` }} />
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                        <span>Saved: {fmt(plan.currentSavings)}</span>
                        <span>Target: {fmt(plan.targetCorpus)}</span>
                      </div>
                    </div>

                  </Card>
                ))
              )}
            </div>

            <ConfirmDialog isOpen={deletePlanId !== null} title="Delete Plan"
              message="Are you sure you want to delete this retirement plan?"
              onConfirm={() => { if (deletePlanId) { handleDeletePlan(deletePlanId); setDeletePlanId(null); } }}
              onClose={() => setDeletePlanId(null)} />
          </div>
          <SIPStepUpCalculator />
          </div>
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: GOALS
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "goals" && (
          <div>

            {/* ── Add Goal Panel ── */}
            {!showGoalForm && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-lg">➕</span>
                  <h3 className="text-sm font-bold text-gray-900">Add Financial Goal</h3>
                </div>

                {/* Goal type icon tabs */}
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mb-6">
                  {GOAL_TYPES.map(gt => (
                    <button key={gt.value} onClick={() => setGoalCalcTab(gt.value as GoalType)}
                      className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-all text-center
                        ${goalCalcTab === gt.value
                          ? "border-primary bg-red-50 shadow-sm"
                          : "border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100"}`}>
                      <span className="text-2xl">{gt.icon}</span>
                      <span className="text-[10px] font-semibold text-gray-600 leading-tight">{gt.label}</span>
                    </button>
                  ))}
                </div>

                {/* Content area */}
                <div className="border-t border-gray-100 pt-5">
                  {/* Marriage → GoalCalc */}
                  {goalCalcTab === "MARRIAGE" && (
                    <GoalCalc clientId={client.id} onGoalSaved={fetchClient} />
                  )}

                  {/* Education → EducationCalc */}
                  {goalCalcTab === "EDUCATION" && (
                    <EducationCalc clientId={client.id} onGoalSaved={fetchClient} />
                  )}

                  {/* House → HouseCalc */}
                  {goalCalcTab === "HOUSE" && (
                    <HouseCalc clientId={client.id} onGoalSaved={fetchClient} />
                  )}

                  {/* Vehicle / Travel / Emergency / Other → OtherGoalCalc */}
                  {!["MARRIAGE", "EDUCATION", "HOUSE"].includes(goalCalcTab) && (
                    <OtherGoalCalc
                      clientId={client.id}
                      goalType={goalCalcTab}
                      onGoalSaved={fetchClient}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Edit Goal Form (edit only — triggered from goal cards) */}
            {showGoalForm && editGoal && (
              <Card className="mb-6 border-l-4 border-l-primary">
                <h2 className="text-sm font-semibold text-gray-800 mb-4">Edit Goal</h2>
                <form onSubmit={goalForm.handleSubmit(onSaveGoal)} noValidate>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Input label="Goal Title *" type="text"
                      error={goalForm.formState.errors.title?.message}
                      {...goalForm.register("title")} />
                    <Input label="Target Amount (₹) *" type="number"
                      error={goalForm.formState.errors.targetAmount?.message}
                      {...goalForm.register("targetAmount", { valueAsNumber: true })} />
                    <Input label="Target Year *" type="number"
                      error={goalForm.formState.errors.targetYear?.message}
                      {...goalForm.register("targetYear", { valueAsNumber: true })} />
                    <Input label="Current Savings (₹)" type="number"
                      {...goalForm.register("currentSavings", { valueAsNumber: true })} />
                    <Input label="Monthly Contribution (₹)" type="number"
                      {...goalForm.register("monthlyContribution", { valueAsNumber: true })} />
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-medium text-gray-700">Status</label>
                      <select className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-lg text-sm text-gray-800 outline-none focus:border-primary"
                        {...goalForm.register("status")}>
                        <option value="ON_TRACK">✅ On Track</option>
                        <option value="AT_RISK">⚠️ At Risk</option>
                        <option value="ACHIEVED">🏆 Achieved</option>
                      </select>
                    </div>
                    <Input label="Notes (optional)" type="text"
                      className="md:col-span-3"
                      {...goalForm.register("notes")} />
                  </div>
                  <div className="flex gap-3 mt-4">
                    <Button type="submit" disabled={goalForm.formState.isSubmitting}>
                      {goalForm.formState.isSubmitting ? "Saving..." : "Update Goal"}
                    </Button>
                    <Button type="button" variant="outline"
                      onClick={() => { setShowGoalForm(false); setEditGoal(null); goalForm.reset(); }}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {client.goals.length === 0 ? (
              <Card>
                <div className="text-center py-12 text-gray-400">
                  <div className="text-5xl mb-3">🎯</div>
                  <p className="font-medium">No financial goals yet</p>
                  <p className="text-sm mt-1">Add goals like buying a house, education, emergency fund, etc.</p>
                </div>
              </Card>
            ) : (
              <>
                {/* Sort & Filter controls */}
                <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-xs font-semibold text-gray-500 mr-1">Filter:</span>

                  <select
                    value={goalStatusFilter}
                    onChange={e => setGoalStatusFilter(e.target.value)}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-primary"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="ON_TRACK">On Track</option>
                    <option value="AT_RISK">At Risk</option>
                    <option value="ACHIEVED">Achieved</option>
                  </select>

                  <select
                    value={goalTypeFilter}
                    onChange={e => setGoalTypeFilter(e.target.value)}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-primary"
                  >
                    <option value="ALL">All Types</option>
                    {GOAL_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                    ))}
                  </select>

                  <span className="text-xs font-semibold text-gray-500 ml-2 mr-1">Sort:</span>

                  <select
                    value={goalSort}
                    onChange={e => setGoalSort(e.target.value)}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:border-primary"
                  >
                    <option value="default">Default</option>
                    <option value="year_asc">Target Year ↑</option>
                    <option value="year_desc">Target Year ↓</option>
                    <option value="amount_desc">Amount (High → Low)</option>
                    <option value="amount_asc">Amount (Low → High)</option>
                    <option value="progress_desc">Progress (High → Low)</option>
                    <option value="progress_asc">Progress (Low → High)</option>
                  </select>

                  {(goalStatusFilter !== "ALL" || goalTypeFilter !== "ALL" || goalSort !== "default") && (
                    <button
                      onClick={() => { setGoalStatusFilter("ALL"); setGoalTypeFilter("ALL"); setGoalSort("default"); }}
                      className="text-xs text-primary hover:underline ml-1"
                    >
                      ✕ Clear
                    </button>
                  )}

                  <span className="ml-auto text-xs text-gray-400">
                    {(() => {
                      let g = client.goals;
                      if (goalStatusFilter !== "ALL") g = g.filter(x => x.status === goalStatusFilter);
                      if (goalTypeFilter   !== "ALL") g = g.filter(x => x.type   === goalTypeFilter);
                      return `${g.length} of ${client.goals.length} goal${client.goals.length !== 1 ? "s" : ""}`;
                    })()}
                  </span>
                </div>

              {/* Compute filtered + sorted list */}
              {((): React.ReactNode => {
                let goals = [...client.goals];
                if (goalStatusFilter !== "ALL") goals = goals.filter(g => g.status === goalStatusFilter);
                if (goalTypeFilter   !== "ALL") goals = goals.filter(g => g.type   === goalTypeFilter);
                if (goalSort === "year_asc")          goals.sort((a, b) => a.targetYear - b.targetYear);
                else if (goalSort === "year_desc")    goals.sort((a, b) => b.targetYear - a.targetYear);
                else if (goalSort === "amount_desc")  goals.sort((a, b) => b.targetAmount - a.targetAmount);
                else if (goalSort === "amount_asc")   goals.sort((a, b) => a.targetAmount - b.targetAmount);
                else if (goalSort === "progress_desc") goals.sort((a, b) => (b.currentSavings / b.targetAmount) - (a.currentSavings / a.targetAmount));
                else if (goalSort === "progress_asc") goals.sort((a, b) => (a.currentSavings / a.targetAmount) - (b.currentSavings / b.targetAmount));

                if (goals.length === 0) return (
                  <div className="col-span-full text-center py-10 text-gray-400">
                    <div className="text-3xl mb-2">🔍</div>
                    <p className="text-sm">No goals match the current filters.</p>
                  </div>
                );

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {goals.map(goal => {
                      const pct      = Math.min(goal.currentSavings / goal.targetAmount * 100, 100);
                      const ti       = GOAL_TYPES.find(t => t.value === goal.type);
                      const yearsLeft = goal.targetYear - new Date().getFullYear();
                      return (
                        <div key={goal.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">
                          {/* Header */}
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2.5">
                              <span className="text-2xl">{ti?.icon}</span>
                              <div>
                                <p className="font-semibold text-gray-900 text-sm">{goal.title}</p>
                                <p className="text-xs text-gray-400">{ti?.label}</p>
                              </div>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_STYLES[goal.status]}`}>
                              {goal.status.replace("_", " ")}
                            </span>
                          </div>

                          {/* Stats grid */}
                          <div className="grid grid-cols-2 gap-2 mb-3">
                            <div className="bg-gray-50 rounded-lg p-2.5">
                              <p className="text-[10px] text-gray-400">Target Amount</p>
                              <p className="text-xs font-bold text-gray-900 mt-0.5">{fmt(goal.targetAmount)}</p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-2.5">
                              <p className="text-[10px] text-gray-400">Current Savings</p>
                              <p className="text-xs font-bold text-gray-900 mt-0.5">{fmt(goal.currentSavings)}</p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-2.5">
                              <p className="text-[10px] text-gray-400">Monthly Contribution</p>
                              <p className="text-xs font-bold text-gray-900 mt-0.5">{fmt(goal.monthlyContribution)}</p>
                            </div>
                            <div className="bg-gray-50 rounded-lg p-2.5">
                              <p className="text-[10px] text-gray-400">Target Year</p>
                              <p className="text-xs font-bold text-gray-900 mt-0.5">
                                {goal.targetYear}
                                <span className="text-gray-400 font-normal ml-1">
                                  ({yearsLeft > 0 ? `${yearsLeft}y left` : "Due"})
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="mb-3">
                            <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                              <span>Progress</span>
                              <span className="font-semibold">{Math.round(pct)}%</span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-2 rounded-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: goal.status === "ACHIEVED" ? "#ED1C25"
                                    : goal.status === "AT_RISK" ? "#F59E0B" : "#10B981",
                                }} />
                            </div>
                          </div>

                          {goal.notes && (
                            <p className="text-[10px] text-gray-400 italic mb-2">{goal.notes}</p>
                          )}

                          {/* Goal Projection Chart toggle */}
                          <button
                            className="w-full text-left text-[10px] font-semibold text-primary flex items-center gap-1 mb-1 hover:underline"
                            onClick={() => setChartGoalId(chartGoalId === goal.id ? null : goal.id)}
                          >
                            📈 {chartGoalId === goal.id ? "Hide" : "Show"} Projection Chart
                          </button>

                          {chartGoalId === goal.id && (
                            <GoalProjectionChart
                              targetAmount={goal.targetAmount}
                              currentSavings={goal.currentSavings}
                              monthlyContribution={goal.monthlyContribution}
                              targetYear={goal.targetYear}
                              status={goal.status}
                            />
                          )}

                          <div className="flex gap-2 mt-2">
                            <Button variant="outline" className="flex-1 py-1.5 text-xs"
                              onClick={() => handleEditGoal(goal)}>✏️ Edit</Button>
                            <Button variant="danger" className="py-1.5 px-3 text-xs"
                              onClick={() => setDeleteGoalId(goal.id)}>🗑</Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              </>
            )}

            <ConfirmDialog isOpen={deleteGoalId !== null} title="Delete Goal"
              message="Are you sure you want to delete this goal?"
              onConfirm={() => { if (deleteGoalId) { handleDeleteGoal(deleteGoalId); setDeleteGoalId(null); } }}
              onClose={() => setDeleteGoalId(null)} />
          </div>
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: TAX CALCULATOR
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "tax" && (
          <TaxSavingCalculator
            defaultIncome={
              client.plans[0]
                ? Math.round(client.plans[0].monthlyExpense * 12 * 2)
                : 1_200_000
            }
          />
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: DOCUMENTS
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "documents" && (
          <div>
            <div className="mb-5">
              <h2 className="text-base font-semibold text-gray-900">Client Documents</h2>
              <p className="text-sm text-gray-400 mt-0.5">
                Upload and manage KYC documents for {client.name}. Documents uploaded here are also visible to the client in their portal.
              </p>
            </div>
            <AdvisorDocumentsTab clientId={client.id} clientName={client.name} />
          </div>
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: SIMULATORS (What-If + Insurance + Loan EMI + Inflation)
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "simulators" && (
          <BajajCalculators
            baseCurrentAge     ={client.plans[0]?.currentAge       ?? 30}
            baseRetirementAge  ={client.plans[0]?.retirementAge    ?? 60}
            baseMonthlySavings ={client.plans[0]?.monthlyInvestment ?? 15000}
            baseCurrentSavings ={client.plans[0]?.currentSavings   ?? 500000}
            baseExpectedReturn ={client.plans[0]?.expectedReturn    ?? 12}
            baseMonthlyExpense ={client.plans[0]?.monthlyExpense    ?? 50000}
            baseInflationRate  ={client.plans[0]?.inflationRate     ?? 6}
            clientId={client.id}
            onPlanSaved={fetchClient}
            onGoalSaved={fetchClient}
          />
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: NET WORTH
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "networth" && (
          <NetWorthTracker clientId={client.id} />
        )}


        {/* ══════════════════════════════════════════════════════════════════
            TAB: MEETING NOTES
        ══════════════════════════════════════════════════════════════════ */}
        {tab === "notes" && (
          <MeetingNotesTab clientId={client.id} />
        )}

      </div>
    </DashboardLayout>
  );
};

export default ClientDetailPage;
