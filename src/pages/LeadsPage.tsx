import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../api/axios";
import toast from "react-hot-toast";
import DashboardLayout from "../layouts/DashboardLayout";

// ── Types ─────────────────────────────────────────────────────────────────────

type LeadStatus = "NEW" | "CONTACTED" | "FOLLOW_UP" | "QUALIFIED" | "CONVERTED" | "LOST";
type LeadSource = "Referral" | "Website" | "Cold Call" | "Social Media" | "Walk-in" | "Other";

interface Lead {
  id: number;
  name: string;
  email: string;
  phone: string;
  source: LeadSource;
  occupation: string;
  notes: string;
  status: LeadStatus;
  followUpDate: string | null;
  createdAt: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUSES: LeadStatus[] = ["NEW", "CONTACTED", "FOLLOW_UP", "QUALIFIED", "CONVERTED", "LOST"];
const SOURCES: LeadSource[]  = ["Referral", "Website", "Cold Call", "Social Media", "Walk-in", "Other"];

const STATUS_STYLES: Record<LeadStatus, string> = {
  NEW:        "bg-gray-100 text-gray-700",
  CONTACTED:  "bg-blue-100 text-blue-700",
  FOLLOW_UP:  "bg-yellow-100 text-yellow-700",
  QUALIFIED:  "bg-green-100 text-green-700",
  CONVERTED:  "bg-emerald-100 text-emerald-700",
  LOST:       "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<LeadStatus, string> = {
  NEW:        "New",
  CONTACTED:  "Contacted",
  FOLLOW_UP:  "Follow Up",
  QUALIFIED:  "Qualified",
  CONVERTED:  "Converted",
  LOST:       "Lost",
};

const fmtFollowUp = (dateStr: string | null) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};

// ── Blank form ────────────────────────────────────────────────────────────────

const blank = (): Omit<Lead, "id" | "createdAt"> => ({
  name: "", email: "", phone: "", source: "Referral",
  occupation: "", notes: "", status: "NEW", followUpDate: null,
});

// ── Page ─────────────────────────────────────────────────────────────────────

const LeadsPage = () => {
  const navigate = useNavigate();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(blank());
  const [saving, setSaving] = useState(false);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [convertingId, setConvertingId] = useState<number | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // ── Fetch ─────────────────────────────────────────────────────────────────

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/leads");
      setLeads(res.data.data ?? res.data);
    } catch {
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLeads(); }, []);

  // ── Filtered list ─────────────────────────────────────────────────────────

  const filtered = leads.filter(l => {
    const matchStatus = statusFilter === "ALL" || l.status === statusFilter;
    const q = search.toLowerCase();
    const matchSearch = !q || l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  // ── Helpers ───────────────────────────────────────────────────────────────

  const set = (key: keyof typeof form, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const openAdd = () => {
    setEditId(null);
    setForm(blank());
    setShowForm(true);
  };

  const openEdit = (lead: Lead) => {
    setEditId(lead.id);
    setForm({
      name: lead.name, email: lead.email, phone: lead.phone,
      source: lead.source, occupation: lead.occupation, notes: lead.notes,
      status: lead.status, followUpDate: lead.followUpDate ?? null,
    });
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setEditId(null); setForm(blank()); };

  // ── Save ──────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    try {
      setSaving(true);
      const payload = { ...form, followUpDate: form.followUpDate || null };
      if (editId) {
        await axiosInstance.put(`/leads/${editId}`, payload);
        toast.success("Lead updated");
      } else {
        await axiosInstance.post("/leads", payload);
        toast.success("Lead added");
      }
      closeForm();
      fetchLeads();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save lead");
    } finally {
      setSaving(false);
    }
  };

  // ── Delete ────────────────────────────────────────────────────────────────

  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/leads/${id}`);
      setLeads(prev => prev.filter(l => l.id !== id));
      setDeleteId(null);
      toast.success("Lead deleted");
    } catch {
      toast.error("Failed to delete lead");
    }
  };

  // ── Convert ───────────────────────────────────────────────────────────────

  const handleConvert = async (id: number) => {
    try {
      setConvertingId(id);
      await axiosInstance.post(`/leads/${id}/convert`);
      toast.success("Lead converted to client!");
      navigate("/clients");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to convert lead");
    } finally {
      setConvertingId(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <DashboardLayout>
      <div>

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
            <p className="text-gray-400 text-sm mt-0.5">Manage prospects before they become clients</p>
          </div>
          <button
            onClick={openAdd}
            className="bg-primary text-white text-sm px-4 py-2 rounded-lg hover:opacity-90"
          >
            + Add Lead
          </button>
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
            <h2 className="text-sm font-semibold text-gray-800 mb-4">{editId ? "Edit Lead" : "New Lead"}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Name *</label>
                <input type="text" value={form.name} onChange={e => set("name", e.target.value)}
                  placeholder="Full name"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Email</label>
                <input type="email" value={form.email} onChange={e => set("email", e.target.value)}
                  placeholder="email@example.com"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Phone</label>
                <input type="text" value={form.phone} onChange={e => set("phone", e.target.value)}
                  placeholder="+91 98765 43210"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Source</label>
                <select value={form.source} onChange={e => set("source", e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary bg-white">
                  {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Status</label>
                <select value={form.status} onChange={e => set("status", e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary bg-white">
                  {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Follow-up Date</label>
                <input type="date" value={form.followUpDate ?? ""}
                  onChange={e => set("followUpDate", e.target.value)}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">Occupation</label>
                <input type="text" value={form.occupation} onChange={e => set("occupation", e.target.value)}
                  placeholder="e.g. Software Engineer"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

              <div className="flex flex-col gap-1 md:col-span-2">
                <label className="text-xs font-medium text-gray-600">Notes</label>
                <input type="text" value={form.notes} onChange={e => set("notes", e.target.value)}
                  placeholder="Any notes about this lead"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>

            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={handleSave} disabled={saving}
                className="bg-primary text-white text-sm px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-60">
                {saving ? "Saving..." : editId ? "Update Lead" : "Save Lead"}
              </button>
              <button onClick={closeForm}
                className="border border-gray-200 text-gray-600 text-sm px-4 py-2 rounded-lg hover:bg-gray-50">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-5 items-center">
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary w-64"
          />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary bg-white">
            <option value="ALL">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <span className="text-xs text-gray-400 ml-auto">{filtered.length} lead{filtered.length !== 1 ? "s" : ""}</span>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="text-center py-16 text-gray-400 text-sm">Loading leads...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <div className="text-4xl mb-3">🎯</div>
            <p className="text-sm">{leads.length === 0 ? "No leads yet. Add your first lead above." : "No leads match your filters."}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(lead => {
              const followUp = fmtFollowUp(lead.followUpDate);
              return (
                <div key={lead.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow">

                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">{lead.name}</p>
                      {lead.email && <p className="text-xs text-gray-400 mt-0.5">{lead.email}</p>}
                      {lead.phone && <p className="text-xs text-gray-400">{lead.phone}</p>}
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLES[lead.status]}`}>
                      {STATUS_LABELS[lead.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{lead.source}</span>
                    {lead.occupation && (
                      <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">{lead.occupation}</span>
                    )}
                    {followUp && (
                      <span className="text-xs bg-yellow-50 text-yellow-700 px-2 py-0.5 rounded-full">
                        Follow-up: {followUp}
                      </span>
                    )}
                  </div>

                  {lead.notes && (
                    <p className="text-xs text-gray-400 italic mb-3 line-clamp-2">{lead.notes}</p>
                  )}

                  <div className="flex flex-wrap gap-2 mt-auto">
                    <button onClick={() => openEdit(lead)}
                      className="text-xs border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50">
                      Edit
                    </button>

                    {deleteId === lead.id ? (
                      <>
                        <span className="text-xs text-gray-500 self-center">Delete?</span>
                        <button onClick={() => handleDelete(lead.id)}
                          className="text-xs bg-red-500 text-white px-3 py-1.5 rounded-lg">
                          Confirm
                        </button>
                        <button onClick={() => setDeleteId(null)}
                          className="text-xs border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={() => setDeleteId(lead.id)}
                        className="text-xs border border-red-200 text-red-500 px-3 py-1.5 rounded-lg hover:bg-red-50">
                        Delete
                      </button>
                    )}

                    {lead.status !== "CONVERTED" && lead.status !== "LOST" && (
                      <button
                        onClick={() => handleConvert(lead.id)}
                        disabled={convertingId === lead.id}
                        className="text-xs bg-emerald-500 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-600 disabled:opacity-60 ml-auto"
                      >
                        {convertingId === lead.id ? "Converting..." : "Convert to Client"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </DashboardLayout>
  );
};

export default LeadsPage;
