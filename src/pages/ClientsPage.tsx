import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";

import axiosInstance from "../api/axios";
import { useClientStore } from "../store/client.store";
import type { Client } from "../types/client.types";
import { exportClientsToExcel } from "../utils/exportExcel";

import DashboardLayout from "../layouts/DashboardLayout";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import Loader from "../components/ui/Loader";
import ConfirmDialog from "../components/ui/ConfirmDialog";

// ── Constants ─────────────────────────────────────────────────────────────────

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace("/api", "") ?? "http://localhost:5000";

const OCCUPATIONS = [
  "Salaried — Private Sector",
  "Salaried — Government / PSU",
  "Business Owner / Entrepreneur",
  "Self-Employed / Freelancer",
  "Doctor / Healthcare Professional",
  "Lawyer / Legal Professional",
  "CA / Finance Professional",
  "Engineer / IT Professional",
  "Retired",
  "Other",
] as const;

const clientSchema = z.object({
  name:        z.string().min(2, "Name must be at least 2 characters"),
  email:       z.string().email("Invalid email").optional().or(z.literal("")),
  phone:       z.string().optional(),
  dateOfBirth: z.string().optional(),
  occupation:  z.string().optional(),
  notes:       z.string().optional(),
});
type ClientForm = z.infer<typeof clientSchema>;

// ── Avatar helper ─────────────────────────────────────────────────────────────

const clientAvatarUrl = (client: Client) =>
  client.profileImage ? `${API_BASE}/uploads/profile/${client.profileImage}` : null;

const initials = (name: string) =>
  name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

// ── Avatar Uploader (inside form) ─────────────────────────────────────────────

interface AvatarPickerProps {
  name: string;
  currentUrl: string | null;
  onChange: (file: File | null) => void;
}

const AvatarPicker = ({ name, currentUrl, onChange }: AvatarPickerProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl);

  // Reset preview when a different client is loaded for edit
  useEffect(() => { setPreview(currentUrl); }, [currentUrl]);

  const handle = (file: File) => {
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Only JPG/PNG allowed"); return;
    }
    if (file.size > 3 * 1024 * 1024) { toast.error("Max 3 MB"); return; }
    setPreview(URL.createObjectURL(file));
    onChange(file);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        onClick={() => ref.current?.click()}
        className="w-20 h-20 rounded-full overflow-hidden bg-primary flex items-center justify-center cursor-pointer ring-2 ring-gray-200 hover:ring-primary/50 transition relative group"
      >
        {preview ? (
          <img src={preview} alt="Avatar" className="w-full h-full object-cover" />
        ) : (
          <span className="text-white text-xl font-bold">
            {name ? initials(name) : "?"}
          </span>
        )}
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition rounded-full">
          <span className="text-white text-xl">📷</span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="text-xs text-primary hover:underline font-medium"
      >
        {preview ? "Change photo" : "Add photo"}
      </button>
      <input ref={ref} type="file" hidden accept=".jpg,.jpeg,.png"
        onChange={e => { const f = e.target.files?.[0]; if (f) handle(f); }} />
    </div>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────

const ClientsPage = () => {
  const navigate = useNavigate();
  const { clients, loading, setClients, setLoading, removeClient } = useClientStore();

  const [showForm,    setShowForm]    = useState(false);
  const [editClient,  setEditClient]  = useState<Client | null>(null);
  const [deleteId,    setDeleteId]    = useState<number | null>(null);
  const [search,      setSearch]      = useState("");
  const [avatarFile,  setAvatarFile]  = useState<File | null>(null);
  const [imgUploading,setImgUploading]= useState(false);

  const watchedName = useRef("");

  const {
    register, handleSubmit, reset, watch,
    formState: { errors, isSubmitting },
  } = useForm<ClientForm>({ resolver: zodResolver(clientSchema) });

  const nameVal = watch("name") || "";

  const fetchClients = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/clients");
      setClients(res.data.data);
    } catch { toast.error("Failed to load clients"); }
    finally  { setLoading(false); }
  };

  useEffect(() => { fetchClients(); }, []);

  // Upload avatar for a given clientId, returns updated client
  const uploadAvatar = async (clientId: number, file: File) => {
    const fd = new FormData();
    fd.append("profileImage", file);
    setImgUploading(true);
    try {
      await axiosInstance.post(`/clients/${clientId}/profile-image`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    } catch { toast.error("Image upload failed — client saved without photo"); }
    finally  { setImgUploading(false); }
  };

  const onSubmit = async (data: ClientForm) => {
    try {
      if (editClient) {
        // Update text fields
        const res = await axiosInstance.put(`/clients/${editClient.id}`, data);
        let updated = res.data.data;

        // Upload new avatar if selected
        if (avatarFile) {
          await uploadAvatar(editClient.id, avatarFile);
          // Refetch to get the updated profileImage
          const refetch = await axiosInstance.get(`/clients/${editClient.id}`);
          updated = refetch.data.data;
        }

        setClients(clients.map(c => c.id === editClient.id ? updated : c));
        toast.success("Client updated");
      } else {
        // Create client
        const res = await axiosInstance.post("/clients", data);
        let newClient = res.data.data;

        // Upload avatar if selected
        if (avatarFile) {
          await uploadAvatar(newClient.id, avatarFile);
          const refetch = await axiosInstance.get(`/clients/${newClient.id}`);
          newClient = refetch.data.data;
        }

        setClients([newClient, ...clients]);
        toast.success("Client added");
      }
      reset(); setShowForm(false); setEditClient(null); setAvatarFile(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Operation failed");
    }
  };

  const handleEdit = (client: Client) => {
    setEditClient(client);
    setAvatarFile(null);
    reset({
      name:        client.name,
      email:       client.email       || "",
      phone:       client.phone       || "",
      dateOfBirth: client.dateOfBirth ? client.dateOfBirth.split("T")[0] : "",
      occupation:  client.occupation  || "",
      notes:       client.notes       || "",
    });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/clients/${id}`);
      removeClient(id);
      toast.success("Client deleted");
    } catch { toast.error("Delete failed"); }
  };

  const handleCancel = () => {
    setShowForm(false); setEditClient(null); setAvatarFile(null); reset();
  };

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    (c.email || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div>

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
            <p className="text-gray-400 mt-1 text-sm">Manage your clients and their financial plans</p>
          </div>
          <div className="flex gap-3">
            <Input type="text" placeholder="Search clients..." value={search}
              onChange={e => setSearch(e.target.value)} className="w-52" />
            <Button variant="outline"
              onClick={() => exportClientsToExcel(filtered)}
              disabled={filtered.length === 0}
              className="gap-1.5"
            >
              📥 Export Excel
            </Button>
            <Button onClick={() => { setEditClient(null); setAvatarFile(null); reset(); setShowForm(true); }}>
              + Add Client
            </Button>
          </div>
        </div>

        {/* Add / Edit Form */}
        {showForm && (
          <Card className="mb-6 border-l-4 border-l-primary">
            <h2 className="text-base font-semibold text-gray-800 mb-5">
              {editClient ? "Edit Client" : "Add New Client"}
            </h2>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="flex gap-6 items-start">

                {/* Avatar picker — left column */}
                <div className="flex-shrink-0">
                  <AvatarPicker
                    name={nameVal}
                    currentUrl={editClient ? clientAvatarUrl(editClient) : null}
                    onChange={setAvatarFile}
                  />
                </div>

                {/* Fields — right */}
                <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input label="Full Name *" type="text" placeholder="Ramesh Kumar"
                    error={errors.name?.message} {...register("name")} />
                  <Input label="Email" type="email" placeholder="ramesh@example.com"
                    error={errors.email?.message} {...register("email")} />
                  <Input label="Phone" type="tel" placeholder="+91 98765 43210"
                    {...register("phone")} />
                  <Input label="Date of Birth" type="date" {...register("dateOfBirth")} />

                  {/* Occupation dropdown */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Occupation</label>
                    <select
                      {...register("occupation")}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 bg-white transition"
                    >
                      <option value="">— Select occupation —</option>
                      {OCCUPATIONS.map(o => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>

                  <Input label="Notes" type="text" placeholder="Optional notes"
                    {...register("notes")} />
                </div>
              </div>

              <div className="flex gap-3 mt-5">
                <Button type="submit" disabled={isSubmitting || imgUploading}>
                  {isSubmitting || imgUploading ? "Saving..." : editClient ? "Update Client" : "Add Client"}
                </Button>
                <Button type="button" variant="outline" onClick={handleCancel}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        {/* Clients Grid */}
        {loading ? (
          <Loader />
        ) : filtered.length === 0 ? (
          <Card>
            <div className="text-center py-12">
              <div className="text-5xl mb-4">👥</div>
              <p className="text-gray-500 font-medium">
                {search ? "No clients match your search" : "No clients yet"}
              </p>
              {!search && (
                <p className="text-gray-400 text-sm mt-1">Click "Add Client" to create your first client</p>
              )}
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(client => {
              const avatarUrl = clientAvatarUrl(client);
              return (
                <div key={client.id}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-shadow"
                >
                  {/* Client header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3 cursor-pointer flex-1"
                      onClick={() => navigate(`/clients/${client.id}`)}>

                      {/* Avatar */}
                      <div className="h-11 w-11 rounded-full overflow-hidden bg-primary flex items-center justify-center font-bold text-sm flex-shrink-0 ring-2 ring-gray-100">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={client.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-white">{initials(client.name)}</span>
                        )}
                      </div>

                      <div>
                        <p className="font-semibold text-gray-900 text-sm">{client.name}</p>
                        {client.email && <p className="text-xs text-gray-400">{client.email}</p>}
                      </div>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-1 mb-4">
                    {client.phone     && <p className="text-xs text-gray-500">📞 {client.phone}</p>}
                    {client.occupation && <p className="text-xs text-gray-500">💼 {client.occupation}</p>}
                  </div>

                  {/* Stats */}
                  <div className="flex gap-3 mb-4">
                    <div className="flex-1 bg-red-50 rounded-lg p-2 text-center">
                      <p className="text-lg font-bold text-primary">{client._count?.plans ?? 0}</p>
                      <p className="text-[10px] text-gray-500">Plans</p>
                    </div>
                    <div className="flex-1 bg-green-50 rounded-lg p-2 text-center">
                      <p className="text-lg font-bold text-green-600">{client._count?.goals ?? 0}</p>
                      <p className="text-[10px] text-gray-500">Goals</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <Button className="flex-1 py-1.5 text-xs"
                      onClick={() => navigate(`/clients/${client.id}`)}>
                      View Details
                    </Button>
                    <Button variant="outline" className="py-1.5 px-3 text-xs"
                      onClick={() => handleEdit(client)}>✏️</Button>
                    <Button variant="danger" className="py-1.5 px-3 text-xs"
                      onClick={() => setDeleteId(client.id)}>🗑</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <ConfirmDialog
          isOpen={deleteId !== null}
          title="Delete Client"
          message="This will permanently delete the client and all their plans and goals. This cannot be undone."
          onConfirm={() => { if (deleteId) { handleDelete(deleteId); setDeleteId(null); } }}
          onClose={() => setDeleteId(null)}
        />

      </div>
    </DashboardLayout>
  );
};

export default ClientsPage;
