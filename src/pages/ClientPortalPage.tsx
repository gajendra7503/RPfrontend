import { useEffect, useRef, useState, type SetStateAction, type Dispatch } from "react";
import toast from "react-hot-toast";
import axiosInstance from "../api/axios";
import { useAuthStore } from "../store/auth.store";
import type { Client, Goal, GoalStatus } from "../types/client.types";
import RetirementReadinessScore from "../components/ui/RetirementReadinessScore";
import GoalProjectionChart from "../components/ui/GoalProjectionChart";
import Loader from "../components/ui/Loader";
import { LogoFull } from "../components/ui/Logo";
import { usePWAInstall } from "../hooks/usePWAInstall";
import OfflineIndicator from "../components/ui/OfflineIndicator";

// ── Types ─────────────────────────────────────────────────────────────────────

type AdvisorClient = Client & { user: { name: string; email: string } };

type PortalTab = "dashboard" | "goals" | "documents" | "profile";

interface ClientDocument {
  id:           number;
  type:         string;
  label:        string;
  filename:     string;
  originalName: string;
  mimeType:     string;
  size:         number;
  uploadedBy:   string;
  createdAt:    string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const GOAL_TYPES: Record<string, { icon: string; label: string }> = {
  RETIREMENT: { icon: "🏖️", label: "Retirement"    },
  HOUSE:      { icon: "🏠", label: "House/Property" },
  EDUCATION:  { icon: "🎓", label: "Education"      },
  EMERGENCY:  { icon: "🛡️", label: "Emergency Fund" },
  VEHICLE:    { icon: "🚗", label: "Vehicle"        },
  TRAVEL:     { icon: "✈️", label: "Travel"         },
  OTHER:      { icon: "📌", label: "Other"          },
};

const STATUS_STYLES: Record<GoalStatus, string> = {
  ON_TRACK: "bg-green-100 text-green-700",
  AT_RISK:  "bg-yellow-100 text-yellow-700",
  ACHIEVED: "bg-red-100 text-red-700",
};

const DOC_TYPES = [
  { value: "PAN",           label: "PAN Card",          icon: "🪪" },
  { value: "AADHAAR",       label: "Aadhaar Card",       icon: "🆔" },
  { value: "PASSPORT",      label: "Passport",           icon: "📕" },
  { value: "BANK_STATEMENT",label: "Bank Statement",     icon: "🏦" },
  { value: "SALARY_SLIP",   label: "Salary Slip",        icon: "💼" },
  { value: "ITR",           label: "ITR",                icon: "📋" },
  { value: "OTHER",         label: "Other",              icon: "📎" },
];

const DOC_ICONS: Record<string, string> = Object.fromEntries(DOC_TYPES.map(d => [d.value, d.icon]));

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fmtShort = (v: number) => {
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(2)}Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(2)}L`;
  return fmt(v);
};

const fmtBytes = (b: number) =>
  b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${(b / 1_000).toFixed(0)} KB`;

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

// SIP reminder: goals whose SIP date (1st of the month) is within 5 days
const getSIPReminders = (goals: Goal[]) => {
  const today     = new Date();
  const nextSIP   = new Date(today.getFullYear(), today.getMonth(), 1);
  if (today.getDate() > 5) {
    nextSIP.setMonth(nextSIP.getMonth() + 1);
  }
  const diffDays = Math.ceil((nextSIP.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return goals
    .filter(g => g.monthlyContribution > 0 && g.status !== "ACHIEVED")
    .map(g => ({ ...g, daysLeft: diffDays, sipDate: nextSIP }));
};

// ── Sub-components ────────────────────────────────────────────────────────────

const StatCard = ({ icon, label, value, sub, color }: {
  icon: string; label: string; value: string; sub?: string; color: string;
}) => (
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0 ${color}`}>
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-xs text-gray-400 truncate">{label}</p>
      <p className="text-sm font-bold text-gray-900">{value}</p>
      {sub && <p className="text-[10px] text-gray-400">{sub}</p>}
    </div>
  </div>
);

// ── Document Upload Panel ─────────────────────────────────────────────────────

const DocumentsTab = ({ clientId }: { clientId: number }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs,        setDocs]        = useState<ClientDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [uploading,   setUploading]   = useState(false);
  const [docType,     setDocType]     = useState("PAN");
  const [docLabel,    setDocLabel]    = useState("");
  const [dragOver,    setDragOver]    = useState(false);
  const [selectedFile,setSelectedFile]= useState<File | null>(null);
  const [deleteId,    setDeleteId]    = useState<number | null>(null);

  const fetchDocs = () => {
    setDocsLoading(true);
    axiosInstance.get("/client-portal/documents")
      .then(r => setDocs(r.data.data ?? []))
      .catch(() => toast.error("Failed to load documents"))
      .finally(() => setDocsLoading(false));
  };

  useEffect(() => { fetchDocs(); }, []);

  const handleFile = (file: File) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
    if (!allowed.includes(file.type)) { toast.error("Only PDF, JPG, PNG allowed"); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("File must be under 5 MB"); return; }
    setSelectedFile(file);
    if (!docLabel) setDocLabel(file.name.replace(/\.[^.]+$/, ""));
  };

  const uploadDoc = async () => {
    if (!selectedFile) { toast.error("Select a file first"); return; }
    const fd = new FormData();
    fd.append("kyc",   selectedFile);
    fd.append("type",  docType);
    fd.append("label", docLabel || selectedFile.name);
    setUploading(true);
    try {
      await axiosInstance.post("/client-portal/documents", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("Document uploaded");
      setSelectedFile(null);
      setDocLabel("");
      setDocType("PAN");
      if (fileRef.current) fileRef.current.value = "";
      fetchDocs();
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Upload failed");
    } finally { setUploading(false); }
  };

  const downloadDoc = async (doc: ClientDocument) => {
    try {
      const res = await axiosInstance.get(`/client-portal/documents/${doc.id}/download`, {
        responseType: "blob",
      });
      const url  = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href     = url;
      link.download = doc.originalName;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch { toast.error("Download failed"); }
  };

  const deleteDoc = async (id: number) => {
    try {
      await axiosInstance.delete(`/client-portal/documents/${id}`);
      toast.success("Document removed");
      setDeleteId(null);
      fetchDocs();
    } catch { toast.error("Delete failed"); }
  };

  // Group documents by type
  const grouped = DOC_TYPES.map(dt => ({
    ...dt,
    docs: docs.filter(d => d.type === dt.value),
  })).filter(g => g.docs.length > 0);

  const uploadedTypes = new Set(docs.map(d => d.type));
  const missing = DOC_TYPES.filter(dt =>
    ["PAN", "AADHAAR"].includes(dt.value) && !uploadedTypes.has(dt.value)
  );

  return (
    <div className="space-y-6">

      {/* KYC Checklist */}
      {missing.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-xl mt-0.5">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-yellow-800">Mandatory KYC documents pending</p>
            <p className="text-xs text-yellow-700 mt-0.5">
              Please upload: {missing.map(m => m.label).join(", ")}
            </p>
          </div>
        </div>
      )}
      {missing.length === 0 && docs.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-xl mt-0.5">✅</span>
          <div>
            <p className="text-sm font-semibold text-green-800">KYC documents complete</p>
            <p className="text-xs text-green-700 mt-0.5">All mandatory documents uploaded.</p>
          </div>
        </div>
      )}

      {/* Upload Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-sm font-bold text-gray-900 mb-4">Upload Document</h3>

        {/* Drop zone */}
        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition mb-4
            ${dragOver ? "border-primary bg-primary/5" : "border-gray-200 hover:border-primary/50 hover:bg-gray-50"}`}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => {
            e.preventDefault(); setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) handleFile(f);
          }}
          onClick={() => fileRef.current?.click()}
        >
          <input
            ref={fileRef} type="file" hidden
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
          />
          {selectedFile ? (
            <div className="flex flex-col items-center gap-2">
              <span className="text-3xl">
                {selectedFile.type === "application/pdf" ? "📄" : "🖼️"}
              </span>
              <p className="text-sm font-semibold text-gray-800">{selectedFile.name}</p>
              <p className="text-xs text-gray-400">{fmtBytes(selectedFile.size)}</p>
              <button
                className="text-xs text-red-500 hover:underline"
                onClick={e => { e.stopPropagation(); setSelectedFile(null); setDocLabel(""); }}
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <span className="text-4xl">📁</span>
              <p className="text-sm font-medium text-gray-600">
                Drag & drop or <span className="text-primary font-semibold">browse</span>
              </p>
              <p className="text-xs text-gray-400">PDF, JPG, PNG · Max 5 MB</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          {/* Document type */}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Document Type</label>
            <select
              value={docType}
              onChange={e => setDocType(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            >
              {DOC_TYPES.map(dt => (
                <option key={dt.value} value={dt.value}>{dt.icon} {dt.label}</option>
              ))}
            </select>
          </div>

          {/* Label */}
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-gray-600 block mb-1">Label / Description</label>
            <input
              type="text" value={docLabel}
              onChange={e => setDocLabel(e.target.value)}
              placeholder="e.g. PAN Card — Ramesh Kumar"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <button
          onClick={uploadDoc}
          disabled={!selectedFile || uploading}
          className="w-full bg-primary text-white font-semibold text-sm py-2.5 rounded-xl hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? "⏳ Uploading..." : "⬆ Upload Document"}
        </button>
      </div>

      {/* Uploaded documents */}
      {docsLoading ? (
        <div className="flex justify-center py-8"><Loader /></div>
      ) : docs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center text-gray-400">
          <div className="text-4xl mb-3">📂</div>
          <p className="text-sm">No documents uploaded yet.</p>
          <p className="text-xs mt-1">Upload your KYC documents above to get started.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-4">
            Uploaded Documents <span className="text-gray-400 font-normal">({docs.length})</span>
          </h3>

          <div className="space-y-6">
            {grouped.map(group => (
              <div key={group.value}>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                  {group.icon} {group.label}
                </p>
                <div className="space-y-2">
                  {group.docs.map(doc => (
                    <div key={doc.id}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-200 transition"
                    >
                      <div className="text-2xl flex-shrink-0">
                        {doc.mimeType === "application/pdf" ? "📄" : "🖼️"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{doc.label}</p>
                        <p className="text-xs text-gray-400">
                          {doc.originalName} · {fmtBytes(doc.size)} · {fmtDate(doc.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => downloadDoc(doc)}
                          className="text-xs text-primary font-medium hover:underline px-2 py-1 rounded-lg hover:bg-primary/5 transition"
                        >
                          ↓ Download
                        </button>
                        {deleteId === doc.id ? (
                          <div className="flex gap-1">
                            <button onClick={() => deleteDoc(doc.id)}
                              className="text-xs text-white bg-red-500 px-2 py-1 rounded-lg hover:bg-red-600 transition">
                              Confirm
                            </button>
                            <button onClick={() => setDeleteId(null)}
                              className="text-xs text-gray-500 px-2 py-1 rounded-lg hover:bg-gray-200 transition">
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteId(doc.id)}
                            className="text-xs text-gray-400 hover:text-red-500 px-2 py-1 rounded-lg hover:bg-red-50 transition"
                          >
                            🗑
                          </button>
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

// ── Profile Tab ───────────────────────────────────────────────────────────────

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace("/api", "") ?? "http://localhost:5000";

const ProfileTab = ({
  client,
  onUpdate,
}: {
  client: AdvisorClient;
  onUpdate: (c: AdvisorClient) => void;
}) => {
  const imgRef = useRef<HTMLInputElement>(null);

  const [email,         setEmail]         = useState(client.email ?? "");
  const [phone,         setPhone]         = useState(client.phone ?? "");
  const [saving,        setSaving]        = useState(false);
  const [imgUploading,  setImgUploading]  = useState(false);
  const [previewUrl,    setPreviewUrl]    = useState<string | null>(
    client.profileImage ? `${API_BASE}/uploads/profile/${client.profileImage}` : null
  );

  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await axiosInstance.patch("/client-portal/profile", { email, phone });
      onUpdate({ ...client, email: res.data.data.email, phone: res.data.data.phone });
      toast.success("Profile updated");
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Update failed");
    } finally { setSaving(false); }
  };

  const uploadImage = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Only JPG/PNG allowed"); return;
    }
    if (file.size > 3 * 1024 * 1024) { toast.error("Image must be under 3 MB"); return; }

    // Show local preview immediately
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);

    const fd = new FormData();
    fd.append("profileImage", file);
    setImgUploading(true);
    try {
      const res = await axiosInstance.post("/client-portal/profile/image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const serverUrl = `${API_BASE}${res.data.data.url}`;
      setPreviewUrl(serverUrl);
      onUpdate({ ...client, profileImage: res.data.data.profileImage });
      toast.success("Profile photo updated");
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Image upload failed");
      setPreviewUrl(client.profileImage ? `${API_BASE}/uploads/profile/${client.profileImage}` : null);
    } finally { setImgUploading(false); }
  };

  const initials = client.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">My Profile</h2>
        <p className="text-sm text-gray-400 mt-1">Update your contact information and profile photo.</p>
      </div>

      {/* Avatar upload */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col items-center gap-4">
        <div className="relative">
          {/* Avatar circle */}
          <div
            className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-primary flex items-center justify-center cursor-pointer"
            onClick={() => imgRef.current?.click()}
          >
            {previewUrl ? (
              <img src={previewUrl} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <span className="text-white text-2xl font-bold">{initials}</span>
            )}
          </div>

          {/* Upload badge */}
          <button
            onClick={() => imgRef.current?.click()}
            disabled={imgUploading}
            className="absolute bottom-0 right-0 w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-700 transition disabled:opacity-60"
            title="Change photo"
          >
            {imgUploading ? (
              <span className="text-xs animate-spin">⏳</span>
            ) : (
              <span className="text-sm">📷</span>
            )}
          </button>

          <input
            ref={imgRef} type="file" hidden
            accept=".jpg,.jpeg,.png"
            onChange={e => { const f = e.target.files?.[0]; if (f) uploadImage(f); }}
          />
        </div>

        <div className="text-center">
          <p className="font-bold text-gray-900 text-lg">{client.name}</p>
          <p className="text-xs text-gray-400 mt-0.5">{client.occupation || "—"}</p>
        </div>

        <p className="text-xs text-gray-400">
          Click the camera icon or the avatar to change your photo · JPG/PNG · Max 3 MB
        </p>
      </div>

      {/* Contact details */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h3 className="text-sm font-bold text-gray-800">Contact Information</h3>

        {/* Read-only fields */}
        <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
          <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-0.5">Full Name</p>
          <p className="text-sm text-gray-500">{client.name} <span className="text-xs text-gray-400">(managed by your advisor)</span></p>
        </div>

        {client.dateOfBirth && (
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-0.5">Date of Birth</p>
            <p className="text-sm text-gray-500">
              {new Date(client.dateOfBirth).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}
              <span className="text-xs text-gray-400 ml-1">(managed by your advisor)</span>
            </p>
          </div>
        )}

        {/* Editable fields */}
        <div>
          <label className="text-xs font-medium text-gray-700 block mb-1">Email Address</label>
          <input
            type="email" value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            placeholder="your@email.com"
          />
          <p className="text-[10px] text-gray-400 mt-1">
            Changing your email will update your login credentials.
          </p>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-700 block mb-1">Phone Number</label>
          <input
            type="tel" value={phone}
            onChange={e => setPhone(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            placeholder="+91 98765 43210"
          />
        </div>

        <button
          onClick={saveProfile} disabled={saving}
          className="w-full bg-primary text-white font-semibold text-sm py-3 rounded-xl hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "⏳ Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Advisor info — read-only */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-sm font-bold text-gray-800 mb-3">Your Advisor</h3>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
            {client.user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">{client.user.name}</p>
            <p className="text-xs text-gray-400">{client.user.email}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Not-linked screen ─────────────────────────────────────────────────────────

const NotLinked = ({ logout }: { logout: () => void }) => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
    <div className="max-w-md w-full text-center">
      <div className="text-6xl mb-6">🔗</div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Portal Not Yet Linked</h2>
      <p className="text-gray-500 text-sm mb-6 leading-relaxed">
        Your account exists but hasn't been connected to a client profile yet.
        Your advisor needs to send you a portal invitation.
      </p>
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 text-left space-y-4 mb-6">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">How to get access</p>
        {[
          ["1", "Ask your advisor to open your profile in Retirement Planner"],
          ["2", 'They click "🔗 Invite to Portal" in the top-right of your client page'],
          ["3", "You'll receive a fresh email with login credentials"],
          ["4", "Log in again with those credentials"],
        ].map(([n, text]) => (
          <div key={n} className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{n}</div>
            <p className="text-sm text-gray-600">{text}</p>
          </div>
        ))}
      </div>
      <button onClick={logout} className="text-sm text-gray-400 hover:text-primary transition underline">
        Sign out and try a different account
      </button>
    </div>
  </div>
);

// ── Main Page ─────────────────────────────────────────────────────────────────

const ClientPortalPage = () => {
  const { user, logout } = useAuthStore();
  const { install, canInstall, isIOS } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);
  const [client,     setClient]     = useState<AdvisorClient | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [tab,        setTab]        = useState<PortalTab>("dashboard");
  const [chartId,    setChartId]    = useState<number | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  useEffect(() => {
    axiosInstance.get("/client-portal/me")
      .then(r => setClient(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const downloadPDF = async () => {
    if (!client) return;
    try {
      setPdfLoading(true);
      const res = await axiosInstance.get(`/reports/client/${client.id}`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      window.open(url, "_blank");
      setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch { toast.error("Failed to generate report"); }
    finally  { setPdfLoading(false); }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50"><Loader /></div>
  );
  if (!client) return <NotLinked logout={logout} />;

  const latestPlan       = client.plans[0] ?? null;
  const totalGoalAmt     = client.goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved       = client.goals.reduce((s, g) => s + g.currentSavings, 0);
  const onTrackGoals     = client.goals.filter(g => g.status === "ON_TRACK" || g.status === "ACHIEVED").length;
  const atRiskGoals      = client.goals.filter(g => g.status === "AT_RISK");
  const totalMonthlySIP  = client.goals.reduce((s, g) => s + g.monthlyContribution, 0);
  const sipReminders     = getSIPReminders(client.goals);

  const TABS: { key: PortalTab; label: string; icon: string }[] = [
    { key: "dashboard", label: "Dashboard",  icon: "🏠" },
    { key: "goals",     label: "My Goals",   icon: "🎯" },
    { key: "documents", label: "Documents",  icon: "📂" },
    { key: "profile",   label: "My Profile", icon: "👤" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <OfflineIndicator />

      {/* ── Navbar ── */}
      <nav className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <LogoFull size={32} showTagline />
          <span className="text-xs text-gray-400 border-l border-gray-200 pl-3 hidden sm:block">Client Portal</span>
        </div>
        <div className="flex items-center gap-2">
          {/* PWA install button */}
          {canInstall && !isIOS && (
            <button
              onClick={install}
              className="hidden sm:flex items-center gap-1.5 text-xs border border-primary text-primary px-3 py-1.5 rounded-lg font-medium hover:bg-primary/5 transition"
            >
              📲 Install App
            </button>
          )}
          {canInstall && isIOS && (
            <button
              onClick={() => setShowIOSHint(h => !h)}
              className="hidden sm:flex items-center gap-1.5 text-xs border border-primary text-primary px-3 py-1.5 rounded-lg font-medium hover:bg-primary/5 transition"
            >
              📲 Install App
            </button>
          )}
          <button
            onClick={downloadPDF} disabled={pdfLoading}
            className="hidden sm:block text-xs bg-primary text-white px-3 py-1.5 rounded-lg font-medium hover:bg-red-700 transition disabled:opacity-60"
          >
            {pdfLoading ? "⏳ Generating..." : "📄 Download Report"}
          </button>
          <div className="text-right">
            <p className="text-xs font-semibold text-gray-800">{user?.name}</p>
            <button onClick={logout} className="text-[10px] text-gray-400 hover:text-primary transition">
              Sign out
            </button>
          </div>
        </div>
      </nav>

      {/* ── iOS install hint ── */}
      {showIOSHint && (
        <div className="bg-gray-900 text-white text-sm px-5 py-3 flex items-start gap-3 relative">
          <span className="text-2xl">📲</span>
          <div>
            <p className="font-semibold">Add to Home Screen</p>
            <p className="text-xs text-gray-300 mt-0.5">
              Tap the <strong>Share</strong> button <span className="text-lg">⬆</span> in Safari, then tap <strong>"Add to Home Screen"</strong>.
            </p>
          </div>
          <button
            onClick={() => setShowIOSHint(false)}
            className="absolute top-3 right-4 text-gray-400 hover:text-white text-lg"
          >✕</button>
        </div>
      )}

      {/* ── Tab bar ── */}
      <div className="bg-white border-b border-gray-100 px-6">
        <div className="max-w-5xl mx-auto flex gap-1">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium border-b-2 transition
                ${tab === t.key
                  ? "border-primary text-primary"
                  : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-200"}`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        {/* ══════════════════ DASHBOARD TAB ══════════════════ */}
        {tab === "dashboard" && (
          <>
            {/* Welcome banner */}
            <div className="bg-primary rounded-2xl p-6 text-white flex items-center justify-between">
              <div>
                <p className="text-xs text-white/70 uppercase tracking-wide mb-1">Welcome back</p>
                <h1 className="text-2xl font-bold">{client.name}</h1>
                <p className="text-sm text-white/80 mt-1">
                  Advisor: <span className="font-semibold">{client.user.name}</span>
                  <span className="text-white/50 ml-1">· {client.user.email}</span>
                </p>
              </div>
              <div className="hidden sm:block text-6xl opacity-20 select-none">🏖️</div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard icon="📋" label="Retirement Plans"  value={String(client.plans.length)}             color="bg-red-50" />
              <StatCard icon="🎯" label="Financial Goals"   value={String(client.goals.length)}             color="bg-blue-50" />
              <StatCard icon="💰" label="Total Saved"       value={fmtShort(totalSaved)}
                sub={`of ${fmtShort(totalGoalAmt)}`}                                                        color="bg-green-50" />
              <StatCard icon="📈" label="Monthly SIP"       value={fmt(totalMonthlySIP)}                    color="bg-purple-50" />
            </div>

            {/* SIP Reminders */}
            {sipReminders.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  🔔 SIP Reminders
                  <span className="text-xs font-normal text-gray-400">
                    — Next SIP due {sipReminders[0].sipDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    {" "}({sipReminders[0].daysLeft === 0 ? "Today" : `in ${sipReminders[0].daysLeft} day${sipReminders[0].daysLeft !== 1 ? "s" : ""}`})
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {sipReminders.map(g => {
                    const ti = GOAL_TYPES[g.type];
                    return (
                      <div key={g.id} className={`flex items-center gap-3 p-3 rounded-xl border
                        ${g.daysLeft <= 2 ? "bg-red-50 border-red-200" : "bg-blue-50 border-blue-100"}`}>
                        <span className="text-xl">{ti?.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{g.title}</p>
                          <p className="text-xs text-gray-500">SIP: <span className="font-bold">{fmt(g.monthlyContribution)}</span></p>
                        </div>
                        <span className={`text-xs font-bold px-2 py-1 rounded-lg flex-shrink-0
                          ${g.daysLeft <= 2 ? "bg-red-500 text-white" : "bg-blue-500 text-white"}`}>
                          {g.daysLeft === 0 ? "Due Today" : `${g.daysLeft}d`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* At-risk alert */}
            {atRiskGoals.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 flex items-start gap-3">
                <span className="text-xl mt-0.5">⚠️</span>
                <div>
                  <p className="text-sm font-bold text-yellow-800">
                    {atRiskGoals.length} goal{atRiskGoals.length > 1 ? "s are" : " is"} at risk
                  </p>
                  <p className="text-xs text-yellow-700 mt-0.5">
                    {atRiskGoals.map(g => g.title).join(", ")} — consider increasing contributions.
                  </p>
                  <button
                    onClick={() => setTab("goals")}
                    className="text-xs text-yellow-800 font-semibold mt-1 hover:underline"
                  >
                    View Goals →
                  </button>
                </div>
              </div>
            )}

            {/* Readiness Score */}
            {latestPlan && (
              <RetirementReadinessScore
                plan={{
                  currentAge:     latestPlan.currentAge,
                  retirementAge:  latestPlan.retirementAge,
                  monthlyExpense: latestPlan.monthlyExpense,
                  inflationRate:  latestPlan.inflationRate,
                  expectedReturn: latestPlan.expectedReturn,
                  currentSavings: latestPlan.currentSavings,
                }}
                goals={client.goals}
              />
            )}

            {/* Retirement Plan */}
            {latestPlan && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <h2 className="text-sm font-bold text-gray-900 mb-4">Your Retirement Plan</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                  {[
                    ["Current Age",            `${latestPlan.currentAge} yrs`],
                    ["Retirement Age",         `${latestPlan.retirementAge} yrs`],
                    ["Years to Retirement",    `${latestPlan.retirementAge - latestPlan.currentAge} yrs`],
                    ["Today's Monthly Expense", fmt(latestPlan.monthlyExpense)],
                    ["Future Monthly Expense",  fmt(latestPlan.futureMonthlyExpense)],
                    ["Target Corpus",           fmtShort(latestPlan.targetCorpus)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                      <p className="text-[10px] text-gray-400 mb-0.5">{label}</p>
                      <p className="text-sm font-bold text-gray-900">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Progress bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Corpus Progress</span>
                    <span className="font-semibold">
                      {Math.round(Math.min(latestPlan.currentSavings / latestPlan.targetCorpus * 100, 100))}%
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-3 bg-primary rounded-full transition-all duration-700"
                      style={{ width: `${Math.min(latestPlan.currentSavings / latestPlan.targetCorpus * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                    <span>Saved: {fmt(latestPlan.currentSavings)}</span>
                    <span>Target: {fmtShort(latestPlan.targetCorpus)}</span>
                  </div>
                </div>

                {/* SIP highlight */}
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Required Monthly SIP</p>
                    <p className="text-2xl font-extrabold text-primary">{fmt(latestPlan.monthlyInvestment)}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      @ {latestPlan.expectedReturn}% expected return · {latestPlan.inflationRate}% inflation
                    </p>
                  </div>
                  <div className="text-4xl opacity-30 select-none">📈</div>
                </div>
              </div>
            )}

            {/* Quick links */}
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setTab("goals")}
                className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-left hover:border-primary/30 hover:shadow-md transition">
                <div className="text-2xl mb-2">🎯</div>
                <p className="text-sm font-semibold text-gray-800">View Goals</p>
                <p className="text-xs text-gray-400 mt-0.5">{client.goals.length} goals · {onTrackGoals} on track</p>
              </button>
              <button onClick={() => setTab("documents")}
                className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-left hover:border-primary/30 hover:shadow-md transition">
                <div className="text-2xl mb-2">📂</div>
                <p className="text-sm font-semibold text-gray-800">Documents</p>
                <p className="text-xs text-gray-400 mt-0.5">Upload KYC, PAN, Aadhaar</p>
              </button>
            </div>
          </>
        )}

        {/* ══════════════════ GOALS TAB ══════════════════ */}
        {tab === "goals" && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Financial Goals</h2>
              {totalSaved > 0 && (
                <span className="text-sm text-gray-400">
                  {Math.round(totalSaved / totalGoalAmt * 100)}% saved overall
                </span>
              )}
            </div>

            {client.goals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center text-gray-400">
                <div className="text-4xl mb-3">🎯</div>
                <p className="text-sm">No goals set yet. Contact your advisor to add financial goals.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {client.goals.map((goal: Goal) => {
                  const pct      = Math.min(goal.currentSavings / goal.targetAmount * 100, 100);
                  const ti       = GOAL_TYPES[goal.type];
                  const yearsLeft = goal.targetYear - new Date().getFullYear();

                  return (
                    <div key={goal.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-xl">
                            {ti?.icon}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-900">{goal.title}</p>
                            <p className="text-xs text-gray-400">{ti?.label}</p>
                          </div>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${STATUS_STYLES[goal.status]}`}>
                          {goal.status.replace("_", " ")}
                        </span>
                      </div>

                      {/* Stats */}
                      <div className="grid grid-cols-2 gap-2 mb-4">
                        {[
                          ["Target Amount",      fmt(goal.targetAmount)],
                          ["Current Savings",    fmt(goal.currentSavings)],
                          ["Monthly SIP",        fmt(goal.monthlyContribution)],
                          ["Target Year",        `${goal.targetYear} (${yearsLeft > 0 ? `${yearsLeft}y left` : "Due"})`],
                        ].map(([l, v]) => (
                          <div key={l} className="bg-gray-50 rounded-lg p-2.5">
                            <p className="text-[10px] text-gray-400">{l}</p>
                            <p className="text-xs font-bold text-gray-900 mt-0.5">{v}</p>
                          </div>
                        ))}
                      </div>

                      {/* Progress */}
                      <div className="mb-3">
                        <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                          <span>Progress</span>
                          <span className="font-bold">{Math.round(pct)}%</span>
                        </div>
                        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-2.5 rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: goal.status === "AT_RISK" ? "#F59E0B"
                                : goal.status === "ACHIEVED" ? "#ED1C25" : "#10B981",
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-gray-300 mt-0.5">
                          <span>{fmt(goal.currentSavings)} saved</span>
                          <span>{fmt(goal.targetAmount - goal.currentSavings)} remaining</span>
                        </div>
                      </div>

                      {goal.notes && (
                        <p className="text-[10px] text-gray-400 italic mb-2">{goal.notes}</p>
                      )}

                      <button
                        className="text-xs text-primary font-semibold hover:underline"
                        onClick={() => setChartId(chartId === goal.id ? null : goal.id)}
                      >
                        📈 {chartId === goal.id ? "Hide" : "Show"} Projection
                      </button>

                      {chartId === goal.id && (
                        <GoalProjectionChart
                          targetAmount={goal.targetAmount}
                          currentSavings={goal.currentSavings}
                          monthlyContribution={goal.monthlyContribution}
                          targetYear={goal.targetYear}
                          status={goal.status}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ══════════════════ DOCUMENTS TAB ══════════════════ */}
        {tab === "documents" && (
          <>
            <div>
              <h2 className="text-lg font-bold text-gray-900">KYC Documents</h2>
              <p className="text-sm text-gray-400 mt-1">
                Upload your PAN, Aadhaar, and other KYC documents securely.
              </p>
            </div>
            <DocumentsTab clientId={client.id} />
          </>
        )}

        {/* ══════════════════ PROFILE TAB ══════════════════ */}
        {tab === "profile" && (
          <ProfileTab client={client} onUpdate={setClient} />
        )}

        {/* Footer — extra bottom padding on mobile for bottom nav */}
        <p className="text-center text-xs text-gray-300 pb-4 md:pb-4 pb-24">
          Retirement Planner · Client Portal · Data encrypted end-to-end
        </p>

      </div>

      {/* ── Mobile bottom navigation bar ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-200 flex safe-area-pb">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5 text-[10px] font-semibold transition
              ${tab === t.key ? "text-primary" : "text-gray-400"}`}
          >
            <span className="text-xl">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

export default ClientPortalPage;
