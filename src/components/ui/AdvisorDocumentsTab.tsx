import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import axiosInstance from "../../api/axios";

// ── Types ─────────────────────────────────────────────────────────────────────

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

const DOC_TYPES = [
  { value: "PAN",            label: "PAN Card",       icon: "🪪" },
  { value: "AADHAAR",        label: "Aadhaar Card",   icon: "🆔" },
  { value: "PASSPORT",       label: "Passport",       icon: "📕" },
  { value: "BANK_STATEMENT", label: "Bank Statement", icon: "🏦" },
  { value: "SALARY_SLIP",    label: "Salary Slip",    icon: "💼" },
  { value: "ITR",            label: "ITR",            icon: "📋" },
  { value: "OTHER",          label: "Other",          icon: "📎" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtBytes = (b: number) =>
  b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.round(b / 1_000)} KB`;

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const grouped = (docs: ClientDocument[]) =>
  DOC_TYPES.map(dt => ({ ...dt, docs: docs.filter(d => d.type === dt.value) }))
           .filter(g => g.docs.length > 0);

// ── Component ─────────────────────────────────────────────────────────────────

interface Props { clientId: number; clientName: string }

const AdvisorDocumentsTab = ({ clientId, clientName }: Props) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const [docs,         setDocs]         = useState<ClientDocument[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [uploading,    setUploading]    = useState(false);
  const [docType,      setDocType]      = useState("PAN");
  const [docLabel,     setDocLabel]     = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver,     setDragOver]     = useState(false);
  const [deleteId,     setDeleteId]     = useState<number | null>(null);

  const fetchDocs = () => {
    setLoading(true);
    axiosInstance.get(`/clients/${clientId}/documents`)
      .then(r  => setDocs(r.data.data ?? []))
      .catch(() => toast.error("Failed to load documents"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchDocs(); }, [clientId]);

  const handleFile = (file: File) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
    if (!allowed.includes(file.type)) { toast.error("Only PDF, JPG, PNG allowed"); return; }
    if (file.size > 5 * 1024 * 1024)  { toast.error("File must be under 5 MB");    return; }
    setSelectedFile(file);
    if (!docLabel) setDocLabel(file.name.replace(/\.[^.]+$/, ""));
  };

  const upload = async () => {
    if (!selectedFile) { toast.error("Select a file first"); return; }
    const fd = new FormData();
    fd.append("kyc",   selectedFile);
    fd.append("type",  docType);
    fd.append("label", docLabel || selectedFile.name);
    setUploading(true);
    try {
      await axiosInstance.post(`/clients/${clientId}/documents`, fd, {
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

  const download = async (doc: ClientDocument) => {
    try {
      const res = await axiosInstance.get(
        `/clients/${clientId}/documents/${doc.id}/download`,
        { responseType: "blob" }
      );
      const url  = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href     = url;
      link.download = doc.originalName;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch { toast.error("Download failed"); }
  };

  const remove = async (id: number) => {
    try {
      await axiosInstance.delete(`/clients/${clientId}/documents/${id}`);
      toast.success("Document removed");
      setDeleteId(null);
      fetchDocs();
    } catch { toast.error("Delete failed"); }
  };

  const uploadedTypes = new Set(docs.map(d => d.type));
  const missingKYC    = ["PAN", "AADHAAR"].filter(t => !uploadedTypes.has(t));

  return (
    <div className="space-y-5">

      {/* KYC status banner */}
      {missingKYC.length > 0 ? (
        <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <span className="text-xl mt-0.5">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-yellow-800">Mandatory KYC pending</p>
            <p className="text-xs text-yellow-700 mt-0.5">
              Missing: {missingKYC.map(t => DOC_TYPES.find(d => d.value === t)?.label).join(", ")}
            </p>
          </div>
        </div>
      ) : docs.length > 0 ? (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-4">
          <span className="text-xl">✅</span>
          <p className="text-sm font-semibold text-green-800">KYC complete for {clientName}</p>
        </div>
      ) : null}

      {/* Upload card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-4">Upload Document for {clientName}</h3>

        {/* Drop zone */}
        <div
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition mb-4
            ${dragOver ? "border-primary bg-primary/5" : "border-gray-200 hover:border-primary/40 hover:bg-gray-50"}`}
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
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-3xl">{selectedFile.type === "application/pdf" ? "📄" : "🖼️"}</span>
              <p className="text-sm font-semibold text-gray-800">{selectedFile.name}</p>
              <p className="text-xs text-gray-400">{fmtBytes(selectedFile.size)}</p>
              <button
                className="text-xs text-red-500 hover:underline mt-1"
                onClick={e => { e.stopPropagation(); setSelectedFile(null); setDocLabel(""); }}
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-gray-400">
              <span className="text-3xl">📁</span>
              <p className="text-sm">
                Drag & drop or <span className="text-primary font-semibold cursor-pointer">browse</span>
              </p>
              <p className="text-xs">PDF, JPG, PNG · Max 5 MB</p>
            </div>
          )}
        </div>

        {/* Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Document Type</label>
            <select
              value={docType} onChange={e => setDocType(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
            >
              {DOC_TYPES.map(dt => (
                <option key={dt.value} value={dt.value}>{dt.icon} {dt.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 block mb-1">Label / Description</label>
            <input
              type="text" value={docLabel} onChange={e => setDocLabel(e.target.value)}
              placeholder={`e.g. ${clientName}'s PAN Card`}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <button
          onClick={upload} disabled={!selectedFile || uploading}
          className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {uploading ? "⏳ Uploading..." : "⬆ Upload Document"}
        </button>
      </div>

      {/* Document list */}
      {loading ? (
        <div className="text-center py-8 text-gray-400 text-sm">Loading documents…</div>
      ) : docs.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-400">
          <div className="text-4xl mb-3">📂</div>
          <p className="text-sm">No documents uploaded yet.</p>
          <p className="text-xs mt-1">Upload KYC documents above for {clientName}.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">
              Documents <span className="text-gray-400 font-normal">({docs.length})</span>
            </h3>
          </div>

          <div className="space-y-5">
            {grouped(docs).map(group => (
              <div key={group.value}>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">
                  {group.icon} {group.label}
                </p>
                <div className="space-y-2">
                  {group.docs.map(doc => (
                    <div key={doc.id}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-gray-200 transition"
                    >
                      <span className="text-2xl flex-shrink-0">
                        {doc.mimeType === "application/pdf" ? "📄" : "🖼️"}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{doc.label}</p>
                        <p className="text-xs text-gray-400">
                          {doc.originalName} · {fmtBytes(doc.size)} · {fmtDate(doc.createdAt)}
                        </p>
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full
                          ${doc.uploadedBy === "CLIENT" ? "bg-blue-100 text-blue-600" : "bg-gray-200 text-gray-500"}`}>
                          {doc.uploadedBy === "CLIENT" ? "Uploaded by client" : "Uploaded by advisor"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={() => download(doc)}
                          className="text-xs text-primary font-medium px-2 py-1 rounded-lg hover:bg-primary/5 transition"
                        >
                          ↓ Download
                        </button>
                        {deleteId === doc.id ? (
                          <div className="flex gap-1">
                            <button onClick={() => remove(doc.id)}
                              className="text-xs text-white bg-red-500 px-2 py-1 rounded-lg hover:bg-red-600 transition">
                              Confirm
                            </button>
                            <button onClick={() => setDeleteId(null)}
                              className="text-xs text-gray-400 px-2 py-1 rounded-lg hover:bg-gray-200 transition">
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => setDeleteId(doc.id)}
                            className="text-xs text-gray-300 hover:text-red-500 px-2 py-1 rounded-lg hover:bg-red-50 transition">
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

export default AdvisorDocumentsTab;
