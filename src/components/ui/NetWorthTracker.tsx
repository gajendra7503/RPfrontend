import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";
import axiosInstance from "../../api/axios";

interface Entry {
  id:       number;
  type:     "ASSET" | "LIABILITY";
  category: string;
  name:     string;
  value:    number;
}

const ASSET_CATEGORIES = [
  "Savings Account", "Fixed Deposit", "Mutual Fund", "Stocks / Equity",
  "PPF / EPF", "Real Estate", "Gold / Jewellery", "NPS", "Cash", "Other Asset",
];
const LIABILITY_CATEGORIES = [
  "Home Loan", "Car Loan", "Personal Loan", "Education Loan",
  "Credit Card Dues", "Other Liability",
];

const COLORS_ASSETS = ["#10B981","#3B82F6","#8B5CF6","#F59E0B","#06B6D4","#84CC16","#F97316","#EC4899","#6B7280","#14B8A6"];
const COLORS_LIAB   = ["#EF4444","#F97316","#F59E0B","#EC4899","#8B5CF6","#6B7280"];

const fmt = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return fmt(v);
};

interface Props { clientId: number }

const NetWorthTracker = ({ clientId }: Props) => {
  const [entries,  setEntries]  = useState<Entry[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId,   setEditId]   = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const [type,     setType]     = useState<"ASSET" | "LIABILITY">("ASSET");
  const [category, setCategory] = useState(ASSET_CATEGORIES[0]);
  const [name,     setName]     = useState("");
  const [value,    setValue]    = useState("");
  const [saving,   setSaving]   = useState(false);

  const fetch = () => {
    setLoading(true);
    axiosInstance.get(`/clients/${clientId}/net-worth`)
      .then(r => setEntries(r.data.data ?? []))
      .catch(() => toast.error("Failed to load net worth data"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, [clientId]);

  const openAdd = () => {
    setEditId(null); setType("ASSET");
    setCategory(ASSET_CATEGORIES[0]); setName(""); setValue("");
    setShowForm(true);
  };

  const openEdit = (e: Entry) => {
    setEditId(e.id); setType(e.type);
    setCategory(e.category); setName(e.name); setValue(String(e.value));
    setShowForm(true);
  };

  const save = async () => {
    if (!name || !value || isNaN(Number(value))) { toast.error("Fill all fields"); return; }
    setSaving(true);
    try {
      if (editId) {
        await axiosInstance.put(`/clients/${clientId}/net-worth/${editId}`, { type, category, name, value: Number(value) });
        toast.success("Entry updated");
      } else {
        await axiosInstance.post(`/clients/${clientId}/net-worth`, { type, category, name, value: Number(value) });
        toast.success("Entry added");
      }
      setShowForm(false); fetch();
    } catch { toast.error("Save failed"); }
    finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    try {
      await axiosInstance.delete(`/clients/${clientId}/net-worth/${id}`);
      toast.success("Entry removed"); setDeleteId(null); fetch();
    } catch { toast.error("Delete failed"); }
  };

  const assets = entries.filter(e => e.type === "ASSET");
  const liabs  = entries.filter(e => e.type === "LIABILITY");
  const totalAssets = assets.reduce((s, e) => s + e.value, 0);
  const totalLiabs  = liabs.reduce((s, e) => s + e.value, 0);
  const netWorth    = totalAssets - totalLiabs;

  // Pie data
  const assetPie = Object.entries(
    assets.reduce((acc: Record<string, number>, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.value; return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">💎</span>
          <h3 className="text-sm font-bold text-gray-900">Net Worth Tracker</h3>
        </div>
        <button onClick={openAdd}
          className="text-xs bg-primary text-white px-3 py-1.5 rounded-lg font-medium hover:bg-red-700 transition">
          + Add Entry
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-green-50 rounded-xl p-4 border border-green-100 text-center">
          <p className="text-xs text-gray-500 mb-1">Total Assets</p>
          <p className="text-lg font-extrabold text-green-600">{fmtShort(totalAssets)}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-4 border border-red-100 text-center">
          <p className="text-xs text-gray-500 mb-1">Total Liabilities</p>
          <p className="text-lg font-extrabold text-red-500">{fmtShort(totalLiabs)}</p>
        </div>
        <div className={`rounded-xl p-4 border text-center ${netWorth >= 0 ? "bg-blue-50 border-blue-100" : "bg-orange-50 border-orange-100"}`}>
          <p className="text-xs text-gray-500 mb-1">Net Worth</p>
          <p className={`text-lg font-extrabold ${netWorth >= 0 ? "text-blue-600" : "text-orange-600"}`}>{fmtShort(netWorth)}</p>
        </div>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <div className="bg-gray-50 rounded-xl border border-gray-200 p-4 space-y-3">
          <h4 className="text-sm font-semibold text-gray-800">{editId ? "Edit Entry" : "Add Entry"}</h4>
          <div className="grid grid-cols-2 gap-3">
            {/* Type */}
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Type</label>
              <select value={type} onChange={e => { setType(e.target.value as any); setCategory(e.target.value === "ASSET" ? ASSET_CATEGORIES[0] : LIABILITY_CATEGORIES[0]); }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary">
                <option value="ASSET">Asset</option>
                <option value="LIABILITY">Liability</option>
              </select>
            </div>
            {/* Category */}
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary">
                {(type === "ASSET" ? ASSET_CATEGORIES : LIABILITY_CATEGORIES).map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            {/* Name */}
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Name / Description</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. HDFC Top 100 Fund"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary" />
            </div>
            {/* Value */}
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Value (₹)</label>
              <input type="number" value={value} onChange={e => setValue(e.target.value)}
                placeholder="500000"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={save} disabled={saving}
              className="bg-primary text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-red-700 transition disabled:opacity-60">
              {saving ? "Saving..." : editId ? "Update" : "Add"}
            </button>
            <button onClick={() => setShowForm(false)}
              className="border border-gray-200 text-gray-600 text-sm px-4 py-2 rounded-lg hover:bg-gray-50 transition">
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-center text-gray-400 text-sm py-6">Loading...</p>
      ) : entries.length === 0 ? (
        <div className="text-center py-10 text-gray-400">
          <div className="text-4xl mb-2">💼</div>
          <p className="text-sm">No entries yet. Add assets and liabilities above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pie chart */}
          {assetPie.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">Asset Allocation</p>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={assetPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                    dataKey="value" nameKey="name">
                    {assetPie.map((_, i) => <Cell key={i} fill={COLORS_ASSETS[i % COLORS_ASSETS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => fmtShort(Number(v))} contentStyle={{ fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Entry list */}
          <div className="space-y-4">
            {[{ label: "Assets", list: assets, colors: COLORS_ASSETS },
              { label: "Liabilities", list: liabs, colors: COLORS_LIAB }]
              .filter(g => g.list.length > 0)
              .map(group => (
                <div key={group.label}>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{group.label}</p>
                  <div className="space-y-2">
                    {group.list.map((e, i) => (
                      <div key={e.id} className="flex items-center gap-2 p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: group.colors[i % group.colors.length] }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-800 truncate">{e.name}</p>
                          <p className="text-[10px] text-gray-400">{e.category}</p>
                        </div>
                        <p className={`text-xs font-bold flex-shrink-0 ${e.type === "ASSET" ? "text-green-600" : "text-red-500"}`}>
                          {fmt(e.value)}
                        </p>
                        <div className="flex gap-1 flex-shrink-0">
                          <button onClick={() => openEdit(e)}
                            className="text-[10px] text-primary hover:underline">Edit</button>
                          {deleteId === e.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => remove(e.id)}
                                className="text-[10px] text-white bg-red-500 px-1.5 py-0.5 rounded">✓</button>
                              <button onClick={() => setDeleteId(null)}
                                className="text-[10px] text-gray-400 px-1.5 py-0.5 rounded">✕</button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteId(e.id)}
                              className="text-[10px] text-gray-400 hover:text-red-500">🗑</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default NetWorthTracker;
