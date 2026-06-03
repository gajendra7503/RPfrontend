import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";

import axiosInstance from "../api/axios";
import DashboardLayout from "../layouts/DashboardLayout";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import Loader from "../components/ui/Loader";
import ConfirmDialog from "../components/ui/ConfirmDialog";

import type { Client, ClientPlan, Goal, GoalStatus } from "../types/client.types";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AdminClient extends Client {
  user: { id: number; name: string; email: string };
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const clientSchema = z.object({
  name: z.string().min(2, "Min 2 chars"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  occupation: z.string().optional(),
  notes: z.string().optional(),
});

const planSchema = z.object({
  currentAge:     z.number({ invalid_type_error: "Required" }).min(18).max(80),
  retirementAge:  z.number({ invalid_type_error: "Required" }).min(40).max(85),
  monthlyExpense: z.number({ invalid_type_error: "Required" }).min(1),
  inflationRate:  z.number({ invalid_type_error: "Required" }).min(1).max(30),
  expectedReturn: z.number({ invalid_type_error: "Required" }).min(1).max(50),
  currentSavings: z.number({ invalid_type_error: "Required" }).min(0),
}).refine(d => d.retirementAge > d.currentAge, { message: "Retirement age must be > current age", path: ["retirementAge"] });

const goalSchema = z.object({
  title:               z.string().min(2),
  type:                z.string(),
  targetAmount:        z.number({ invalid_type_error: "Required" }).min(1),
  targetYear:          z.number({ invalid_type_error: "Required" }),
  currentSavings:      z.number({ invalid_type_error: "Required" }).min(0),
  monthlyContribution: z.number({ invalid_type_error: "Required" }).min(0),
  status:              z.string(),
  notes:               z.string().optional(),
});

type ClientForm = z.infer<typeof clientSchema>;
type PlanForm   = z.infer<typeof planSchema>;
type GoalForm   = z.infer<typeof goalSchema>;

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtShort = (n: number) => {
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000)    return `₹${(n / 100_000).toFixed(2)} L`;
  return fmt(n);
};

const STATUS_STYLES: Record<GoalStatus, string> = {
  ON_TRACK: "bg-green-100 text-green-700",
  AT_RISK:  "bg-yellow-100 text-yellow-700",
  ACHIEVED: "bg-red-100 text-red-700",
};

const GOAL_TYPES = [
  "RETIREMENT","HOUSE","EDUCATION","EMERGENCY","VEHICLE","TRAVEL","OTHER",
];

// ── Modals ────────────────────────────────────────────────────────────────────

function EditClientModal({ client, onClose, onSaved }: {
  client: AdminClient; onClose: () => void; onSaved: () => void;
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<ClientForm>({
      resolver: zodResolver(clientSchema),
      defaultValues: { name: client.name, email: client.email || "", phone: client.phone || "", occupation: client.occupation || "", notes: client.notes || "" },
    });

  const onSubmit = async (data: ClientForm) => {
    try {
      await axiosInstance.put(`/admin/clients/${client.id}`, data);
      toast.success("Client updated"); onSaved();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <h2 className="text-base font-bold text-gray-800 mb-4">Edit Client — {client.name}</h2>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
          <Input label="Name *" type="text" error={errors.name?.message} {...register("name")} />
          <Input label="Email"  type="email" error={errors.email?.message} {...register("email")} />
          <Input label="Phone"  type="tel" {...register("phone")} />
          <Input label="Occupation" type="text" {...register("occupation")} />
          <Input label="Notes"  type="text" {...register("notes")} />
          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={isSubmitting} className="flex-1">
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditPlanModal({ plan, onClose, onSaved }: {
  plan: ClientPlan; onClose: () => void; onSaved: () => void;
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<PlanForm>({
      resolver: zodResolver(planSchema),
      defaultValues: {
        currentAge: plan.currentAge, retirementAge: plan.retirementAge,
        monthlyExpense: plan.monthlyExpense, inflationRate: plan.inflationRate,
        expectedReturn: plan.expectedReturn, currentSavings: plan.currentSavings,
      },
    });

  const onSubmit = async (data: PlanForm) => {
    try {
      await axiosInstance.put(`/admin/plans/${plan.id}`, data);
      toast.success("Plan updated — calculations recalculated"); onSaved();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <h2 className="text-base font-bold text-gray-800 mb-4">Edit Plan #{plan.id}</h2>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-2 gap-3">
          <Input label="Current Age"       type="number" error={errors.currentAge?.message}     {...register("currentAge",     { valueAsNumber: true })} />
          <Input label="Retirement Age"    type="number" error={errors.retirementAge?.message}  {...register("retirementAge",  { valueAsNumber: true })} />
          <Input label="Monthly Expense"   type="number" error={errors.monthlyExpense?.message} {...register("monthlyExpense", { valueAsNumber: true })} />
          <Input label="Current Savings"   type="number" error={errors.currentSavings?.message} {...register("currentSavings", { valueAsNumber: true })} />
          <Input label="Inflation Rate (%)" type="number" error={errors.inflationRate?.message} {...register("inflationRate",  { valueAsNumber: true })} />
          <Input label="Expected Return (%)" type="number" error={errors.expectedReturn?.message} {...register("expectedReturn", { valueAsNumber: true })} />
          <div className="col-span-2 flex gap-3 pt-2">
            <Button type="submit" disabled={isSubmitting} className="flex-1">
              {isSubmitting ? "Saving..." : "Save & Recalculate"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditGoalModal({ goal, onClose, onSaved }: {
  goal: Goal; onClose: () => void; onSaved: () => void;
}) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<GoalForm>({
      resolver: zodResolver(goalSchema),
      defaultValues: {
        title: goal.title, type: goal.type, status: goal.status,
        targetAmount: goal.targetAmount, targetYear: goal.targetYear,
        currentSavings: goal.currentSavings, monthlyContribution: goal.monthlyContribution,
        notes: goal.notes || "",
      },
    });

  const onSubmit = async (data: GoalForm) => {
    try {
      await axiosInstance.put(`/admin/goals/${goal.id}`, data);
      toast.success("Goal updated"); onSaved();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <h2 className="text-base font-bold text-gray-800 mb-4">Edit Goal — {goal.title}</h2>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Input label="Goal Title *" type="text" error={errors.title?.message} {...register("title")} />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Type</label>
            <select className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-lg text-sm outline-none focus:border-primary"
              {...register("type")}>
              {GOAL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Status</label>
            <select className="border border-gray-200 bg-gray-50 px-3 py-2.5 rounded-lg text-sm outline-none focus:border-primary"
              {...register("status")}>
              <option value="ON_TRACK">✅ On Track</option>
              <option value="AT_RISK">⚠️ At Risk</option>
              <option value="ACHIEVED">🏆 Achieved</option>
            </select>
          </div>

          <Input label="Target Amount (₹)" type="number" error={errors.targetAmount?.message}
            {...register("targetAmount", { valueAsNumber: true })} />
          <Input label="Target Year" type="number" error={errors.targetYear?.message}
            {...register("targetYear", { valueAsNumber: true })} />
          <Input label="Current Savings (₹)" type="number"
            {...register("currentSavings", { valueAsNumber: true })} />
          <Input label="Monthly Contribution (₹)" type="number"
            {...register("monthlyContribution", { valueAsNumber: true })} />
          <div className="col-span-2">
            <Input label="Notes" type="text" {...register("notes")} />
          </div>

          <div className="col-span-2 flex gap-3 pt-2">
            <Button type="submit" disabled={isSubmitting} className="flex-1">
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

const AdminClientsPage = () => {
  const [clients, setClients]       = useState<AdminClient[]>([]);
  const [loading, setLoading]       = useState(false);
  const [search, setSearch]         = useState("");
  const [expanded, setExpanded]     = useState<number | null>(null);
  const [detail, setDetail]         = useState<AdminClient | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit modals
  const [editClient, setEditClient] = useState<AdminClient | null>(null);
  const [editPlan,   setEditPlan]   = useState<ClientPlan | null>(null);
  const [editGoal,   setEditGoal]   = useState<Goal | null>(null);

  // Delete confirms
  const [deleteClient, setDeleteClient] = useState<number | null>(null);
  const [deletePlan,   setDeletePlan]   = useState<number | null>(null);
  const [deleteGoal,   setDeleteGoal]   = useState<number | null>(null);


  const fetchClients = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/admin/clients?search=${search}`);
      setClients(res.data.data);
    } catch { toast.error("Failed to load clients"); }
    finally { setLoading(false); }
  };

  const fetchDetail = async (id: number) => {
    try {
      setDetailLoading(true);
      const res = await axiosInstance.get(`/admin/clients/${id}`);
      setDetail(res.data.data);
    } catch { toast.error("Failed to load client details"); }
    finally { setDetailLoading(false); }
  };

  useEffect(() => { fetchClients(); }, []);
  useEffect(() => { const t = setTimeout(fetchClients, 300); return () => clearTimeout(t); }, [search]);

  const toggleExpand = (id: number) => {
    if (expanded === id) { setExpanded(null); setDetail(null); return; }
    setExpanded(id); fetchDetail(id);
  };

  const reload = () => { fetchClients(); if (expanded) fetchDetail(expanded); };

  const handleDeleteClient = async (id: number) => {
    try { await axiosInstance.delete(`/admin/clients/${id}`); toast.success("Client deleted"); fetchClients(); setExpanded(null); setDetail(null); }
    catch { toast.error("Delete failed"); }
  };

  const handleDeletePlan = async (id: number) => {
    try { await axiosInstance.delete(`/admin/plans/${id}`); toast.success("Plan deleted"); if (expanded) fetchDetail(expanded); }
    catch { toast.error("Delete failed"); }
  };

  const handleDeleteGoal = async (id: number) => {
    try { await axiosInstance.delete(`/admin/goals/${id}`); toast.success("Goal deleted"); if (expanded) fetchDetail(expanded); }
    catch { toast.error("Delete failed"); }
  };

  return (
    <DashboardLayout>
      <div>

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">All Clients</h1>
            <p className="text-gray-400 mt-0.5 text-sm">View, edit and delete all clients, their plans and goals</p>
          </div>
          <Input type="text" placeholder="Search by name or email..."
            value={search} onChange={e => setSearch(e.target.value)} className="w-64" />
        </div>


        {loading ? <Loader /> : clients.length === 0 ? (
          <Card>
            <div className="text-center py-12 text-gray-400">
              <div className="text-4xl mb-3">👥</div>
              <p>{search ? "No clients match your search." : "No clients found across all users."}</p>
            </div>
          </Card>
        ) : (
          <div className="space-y-3">
            {clients.map(client => (
              <div key={client.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">

                {/* Client row */}
                <div className="flex items-center justify-between px-5 py-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {/* Avatar */}
                    <div className="h-10 w-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm">{client.name}</p>
                      <p className="text-xs text-gray-400 truncate">
                        {client.email || "No email"}
                        {client.occupation && ` · ${client.occupation}`}
                      </p>
                    </div>
                    {/* Advisor */}
                    <div className="hidden md:block text-xs text-gray-400 flex-shrink-0">
                      <span className="font-medium text-gray-600">Advisor:</span> {client.user.name}
                    </div>
                    {/* Counts */}
                    <div className="flex gap-3 flex-shrink-0">
                      <span className="text-xs bg-red-50 text-primary font-semibold px-2 py-1 rounded-full">
                        {client._count?.plans ?? 0} Plans
                      </span>
                      <span className="text-xs bg-green-50 text-green-700 font-semibold px-2 py-1 rounded-full">
                        {client._count?.goals ?? 0} Goals
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                    <Button className="py-1.5 px-3 text-xs" onClick={() => toggleExpand(client.id)}>
                      {expanded === client.id ? "▲ Hide" : "▼ Details"}
                    </Button>
                    <Button variant="outline" className="py-1.5 px-3 text-xs"
                      onClick={() => setEditClient(client)}>✏️</Button>
                    <Button variant="danger" className="py-1.5 px-3 text-xs"
                      onClick={() => setDeleteClient(client.id)}>🗑</Button>
                  </div>
                </div>


                {/* Expanded detail */}
                {expanded === client.id && (
                  <div className="border-t border-gray-100 px-5 py-4 bg-gray-50">
                    {detailLoading || !detail ? (
                      <div className="py-4 text-center text-gray-400 text-sm">Loading...</div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                        {/* Plans */}
                        <div>
                          <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">
                            Retirement Plans ({detail.plans.length})
                          </h3>
                          {detail.plans.length === 0 ? (
                            <p className="text-xs text-gray-400 italic">No plans yet.</p>
                          ) : (
                            <div className="space-y-3">
                              {detail.plans.map((plan, i) => (
                                <div key={plan.id} className="bg-white rounded-lg border border-gray-200 p-3">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-primary">Plan #{i + 1}</span>
                                    <span className="text-[10px] text-gray-400">
                                      {new Date(plan.createdAt).toLocaleDateString("en-IN")}
                                    </span>
                                    <div className="flex gap-1">
                                      <Button variant="outline" className="py-0.5 px-2 text-[10px]"
                                        onClick={() => setEditPlan(plan)}>✏️ Edit</Button>
                                      <Button variant="danger" className="py-0.5 px-2 text-[10px]"
                                        onClick={() => setDeletePlan(plan.id)}>🗑</Button>
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                                    {[
                                      ["Age",       `${plan.currentAge} → ${plan.retirementAge} yrs`],
                                      ["Corpus",    fmtShort(plan.targetCorpus)],
                                      ["SIP",       fmt(plan.monthlyInvestment)],
                                      ["Inflation", `${plan.inflationRate}%`],
                                    ].map(([l, v]) => (
                                      <div key={l} className="flex gap-1">
                                        <span className="text-gray-400 w-14 flex-shrink-0">{l}:</span>
                                        <span className="font-medium text-gray-800">{v}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Goals */}
                        <div>
                          <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">
                            Financial Goals ({detail.goals.length})
                          </h3>
                          {detail.goals.length === 0 ? (
                            <p className="text-xs text-gray-400 italic">No goals yet.</p>
                          ) : (
                            <div className="space-y-3">
                              {detail.goals.map(goal => {
                                const pct = Math.min(goal.currentSavings / goal.targetAmount * 100, 100);
                                return (
                                  <div key={goal.id} className="bg-white rounded-lg border border-gray-200 p-3">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="text-xs font-bold text-gray-800">{goal.title}</span>
                                      <div className="flex items-center gap-1.5">
                                        {/* Status quick-change */}
                                        <select
                                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border-0 outline-none cursor-pointer ${STATUS_STYLES[goal.status]}`}
                                          value={goal.status}
                                          onChange={async (e) => {
                                            try {
                                              await axiosInstance.put(`/admin/goals/${goal.id}`, { ...goal, status: e.target.value });
                                              toast.success("Status updated");
                                              fetchDetail(detail.id);
                                            } catch { toast.error("Failed"); }
                                          }}>
                                          <option value="ON_TRACK">On Track</option>
                                          <option value="AT_RISK">At Risk</option>
                                          <option value="ACHIEVED">Achieved</option>
                                        </select>
                                        <Button variant="outline" className="py-0.5 px-2 text-[10px]"
                                          onClick={() => setEditGoal(goal)}>✏️</Button>
                                        <Button variant="danger" className="py-0.5 px-2 text-[10px]"
                                          onClick={() => setDeleteGoal(goal.id)}>🗑</Button>
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mb-2">
                                      {[
                                        ["Target",  fmtShort(goal.targetAmount)],
                                        ["Saved",   fmtShort(goal.currentSavings)],
                                        ["Monthly", fmt(goal.monthlyContribution)],
                                        ["Year",    String(goal.targetYear)],
                                      ].map(([l, v]) => (
                                        <div key={l} className="flex gap-1">
                                          <span className="text-gray-400 w-12 flex-shrink-0">{l}:</span>
                                          <span className="font-medium text-gray-800">{v}</span>
                                        </div>
                                      ))}
                                    </div>
                                    <div className="h-1.5 bg-gray-100 rounded-full">
                                      <div className="h-1.5 rounded-full bg-primary"
                                        style={{ width: `${pct}%` }} />
                                    </div>
                                    <p className="text-[10px] text-gray-400 mt-0.5">{Math.round(pct)}% saved</p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                      </div>
                    )}
                  </div>
                )}

              </div>
            ))}
          </div>
        )}


        {/* ── Modals ──────────────────────────────────────────────────────── */}
        {editClient && (
          <EditClientModal client={editClient} onClose={() => setEditClient(null)}
            onSaved={() => { setEditClient(null); reload(); }} />
        )}
        {editPlan && (
          <EditPlanModal plan={editPlan} onClose={() => setEditPlan(null)}
            onSaved={() => { setEditPlan(null); reload(); }} />
        )}
        {editGoal && (
          <EditGoalModal goal={editGoal} onClose={() => setEditGoal(null)}
            onSaved={() => { setEditGoal(null); reload(); }} />
        )}

        {/* ── Confirm Dialogs ──────────────────────────────────────────────── */}
        <ConfirmDialog isOpen={deleteClient !== null} title="Delete Client"
          message="This will permanently delete the client and ALL their plans and goals. Cannot be undone."
          onConfirm={() => { if (deleteClient) { handleDeleteClient(deleteClient); setDeleteClient(null); } }}
          onClose={() => setDeleteClient(null)} />

        <ConfirmDialog isOpen={deletePlan !== null} title="Delete Plan"
          message="Are you sure you want to delete this retirement plan?"
          onConfirm={() => { if (deletePlan) { handleDeletePlan(deletePlan); setDeletePlan(null); } }}
          onClose={() => setDeletePlan(null)} />

        <ConfirmDialog isOpen={deleteGoal !== null} title="Delete Goal"
          message="Are you sure you want to delete this goal?"
          onConfirm={() => { if (deleteGoal) { handleDeleteGoal(deleteGoal); setDeleteGoal(null); } }}
          onClose={() => setDeleteGoal(null)} />

      </div>
    </DashboardLayout>
  );
};

export default AdminClientsPage;
