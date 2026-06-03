import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import axiosInstance from "../api/axios";
import { useAuthStore } from "../store/auth.store";
import {
  updateProfileSchema,
  changePasswordSchema,
  type UpdateProfileFormData,
  type ChangePasswordFormData,
} from "../validations/schemas";

import DashboardLayout from "../layouts/DashboardLayout";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";


// ── 2FA Card ──────────────────────────────────────────────────────────────────

const TwoFactorCard = () => {
  type Step = "idle" | "setup" | "disable";

  const [enabled,   setEnabled]   = useState<boolean | null>(null);
  const [step,      setStep]      = useState<Step>("idle");
  const [qrCode,    setQrCode]    = useState("");
  const [secret,    setSecret]    = useState("");
  const [code,      setCode]      = useState("");
  const [password,  setPassword]  = useState("");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  useEffect(() => {
    axiosInstance.get("/auth/2fa/status")
      .then(r => setEnabled(r.data.data.twoFactorEnabled))
      .catch(() => {});
  }, []);

  const startSetup = async () => {
    setLoading(true); setError("");
    try {
      const r = await axiosInstance.post("/auth/2fa/setup");
      setQrCode(r.data.data.qrCode);
      setSecret(r.data.data.secret);
      setStep("setup");
    } catch (e: any) { setError(e.response?.data?.message || "Setup failed"); }
    finally { setLoading(false); }
  };

  const confirmEnable = async () => {
    if (code.length < 6) { setError("Enter the 6-digit code from your authenticator app"); return; }
    setLoading(true); setError("");
    try {
      await axiosInstance.post("/auth/2fa/enable", { token: code });
      setEnabled(true); setStep("idle"); setCode("");
      toast.success("2FA enabled — your account is now more secure");
    } catch (e: any) { setError(e.response?.data?.message || "Invalid code"); }
    finally { setLoading(false); }
  };

  const confirmDisable = async () => {
    if (!password) { setError("Enter your password to confirm"); return; }
    if (code.length < 6) { setError("Enter the 6-digit code from your authenticator app"); return; }
    setLoading(true); setError("");
    try {
      await axiosInstance.post("/auth/2fa/disable", { password, token: code });
      setEnabled(false); setStep("idle"); setCode(""); setPassword("");
      toast.success("2FA disabled");
    } catch (e: any) { setError(e.response?.data?.message || "Failed to disable 2FA"); }
    finally { setLoading(false); }
  };

  if (enabled === null) return null;

  return (
    <div className="lg:col-span-2">
      <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm">

        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-gray-800 flex items-center gap-2">
              🔐 Two-Factor Authentication
              {enabled && (
                <span className="text-xs font-bold text-green-600 bg-green-100 px-2 py-0.5 rounded-full">Enabled</span>
              )}
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              {enabled
                ? "Your account is protected with an authenticator app."
                : "Add an extra layer of security by requiring a code from an authenticator app at login."}
            </p>
          </div>
        </div>

        {/* ── Idle state ── */}
        {step === "idle" && (
          <div className="flex gap-3">
            {!enabled ? (
              <button
                onClick={startSetup} disabled={loading}
                className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-red-700 transition disabled:opacity-60"
              >
                {loading ? "Setting up…" : "Enable 2FA"}
              </button>
            ) : (
              <button
                onClick={() => { setStep("disable"); setError(""); }}
                className="px-4 py-2 border border-red-200 text-red-600 text-sm font-medium rounded-lg hover:bg-red-50 transition"
              >
                Disable 2FA
              </button>
            )}
          </div>
        )}

        {/* ── Setup: scan QR + verify ── */}
        {step === "setup" && (
          <div className="space-y-4 mt-2">
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 flex flex-col md:flex-row gap-6 items-start">
              {/* QR code */}
              <div className="flex-shrink-0">
                {qrCode && <img src={qrCode} alt="2FA QR Code" className="w-40 h-40 rounded-lg border border-gray-200" />}
              </div>
              <div className="space-y-2 text-sm text-gray-600">
                <p className="font-semibold text-gray-800">Scan this QR code</p>
                <p>Open <strong>Google Authenticator</strong>, <strong>Authy</strong>, or any TOTP app and scan the QR code.</p>
                <p className="text-gray-400">Or enter this key manually:</p>
                <div className="font-mono text-xs bg-white border border-gray-200 rounded-lg px-3 py-2 select-all tracking-widest break-all">
                  {secret}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">
                Enter the 6-digit code to confirm setup
              </label>
              <input
                type="text" inputMode="numeric" maxLength={6}
                value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
                placeholder="000000"
                className={`w-full text-center text-2xl font-mono tracking-[0.3em] border rounded-xl py-3 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition ${error ? "border-red-400" : "border-gray-200"}`}
              />
            </div>
            {error && <p className="text-xs text-red-500">{error}</p>}

            <div className="flex gap-3">
              <button onClick={confirmEnable} disabled={loading}
                className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-red-700 transition disabled:opacity-60">
                {loading ? "Enabling…" : "Activate 2FA"}
              </button>
              <button onClick={() => { setStep("idle"); setCode(""); setError(""); }}
                className="px-4 py-2 border border-gray-200 text-gray-600 text-sm rounded-lg hover:bg-gray-50 transition">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── Disable: confirm with password + TOTP ── */}
        {step === "disable" && (
          <div className="space-y-4 mt-2">
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
              ⚠️ Disabling 2FA will make your account less secure. Confirm with your password and authenticator code.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Current Password</label>
                <input type="password" value={password} onChange={e => { setPassword(e.target.value); setError(""); }}
                  placeholder="••••••••"
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition ${error ? "border-red-400" : "border-gray-200"}`} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Authenticator Code</label>
                <input type="text" inputMode="numeric" maxLength={6}
                  value={code} onChange={e => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
                  placeholder="000000"
                  className={`w-full text-center font-mono tracking-widest border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition ${error ? "border-red-400" : "border-gray-200"}`} />
              </div>
            </div>
            {error && <p className="text-xs text-red-500">{error}</p>}
            <div className="flex gap-3">
              <button onClick={confirmDisable} disabled={loading}
                className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition disabled:opacity-60">
                {loading ? "Disabling…" : "Disable 2FA"}
              </button>
              <button onClick={() => { setStep("idle"); setCode(""); setPassword(""); setError(""); }}
                className="px-4 py-2 border border-gray-200 text-gray-600 text-sm rounded-lg hover:bg-gray-50 transition">
                Cancel
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};


// ── Page ──────────────────────────────────────────────────────────────────────

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace("/api", "") ?? "http://localhost:5000";

const ProfilePage = () => {

  const { user, setUser } = useAuthStore();
  const imgRef                        = useRef<HTMLInputElement>(null);
  const [imgUploading, setImgUploading] = useState(false);
  const [previewUrl,   setPreviewUrl]   = useState<string | null>(
    user?.profileImage ? `${API_BASE}/uploads/profile/${user.profileImage}` : null
  );

  const uploadAvatar = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Only JPG/PNG allowed"); return;
    }
    if (file.size > 3 * 1024 * 1024) { toast.error("Max 3 MB"); return; }

    setPreviewUrl(URL.createObjectURL(file));   // instant preview
    const fd = new FormData();
    fd.append("profileImage", file);
    setImgUploading(true);
    try {
      const res = await axiosInstance.post("/upload/profile-image", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const filename = res.data.data.filename;
      setPreviewUrl(`${API_BASE}/uploads/profile/${filename}`);
      setUser({ ...user!, profileImage: filename });
      localStorage.setItem("user", JSON.stringify({ ...user!, profileImage: filename }));
      toast.success("Profile photo updated");
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Upload failed");
      setPreviewUrl(user?.profileImage ? `${API_BASE}/uploads/profile/${user.profileImage}` : null);
    } finally { setImgUploading(false); }
  };


  // ── Update profile form ──────────────────────────────────────────────────
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
  } = useForm<UpdateProfileFormData>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: user?.name || "" },
  });

  useEffect(() => {
    resetProfile({ name: user?.name || "" });
  }, [user]);


  const onUpdateProfile = async (data: UpdateProfileFormData) => {
    try {
      const response = await axiosInstance.put("/users/profile", data);
      const updated = response.data.data;
      setUser({ ...user!, name: updated.name });
      // keep localStorage in sync
      localStorage.setItem("user", JSON.stringify({ ...user!, name: updated.name }));
      toast.success("Profile updated successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Update failed");
    }
  };


  // ── Change password form ─────────────────────────────────────────────────
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    formState: { errors: passwordErrors, isSubmitting: passwordSubmitting },
  } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
  });


  const onChangePassword = async (data: ChangePasswordFormData) => {
    try {
      await axiosInstance.put("/users/change-password", {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      resetPassword();
      toast.success("Password changed successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Password change failed");
    }
  };


  return (
    <DashboardLayout>
      <div>

        {/* HEADER */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
          <p className="text-gray-400 mt-1 text-sm">
            Manage your account details and security
          </p>
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ── Profile Photo ──────────────────────────────────────────────── */}
          <Card className="lg:col-span-2">
            <h2 className="text-base font-semibold text-gray-800 mb-1">Profile Photo</h2>
            <p className="text-sm text-gray-400 mb-5">Shown across the advisor dashboard</p>

            <div className="flex items-center gap-6">
              {/* Avatar */}
              <div className="relative flex-shrink-0">
                <div
                  onClick={() => imgRef.current?.click()}
                  className="w-20 h-20 rounded-full border-4 border-white shadow-md overflow-hidden bg-primary flex items-center justify-center cursor-pointer ring-2 ring-gray-100 hover:ring-primary/40 transition"
                >
                  {previewUrl ? (
                    <img src={previewUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white text-2xl font-bold">
                      {user?.name?.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => imgRef.current?.click()}
                  disabled={imgUploading}
                  className="absolute bottom-0 right-0 w-7 h-7 bg-primary text-white rounded-full flex items-center justify-center shadow hover:bg-red-700 transition disabled:opacity-60 text-sm"
                >
                  {imgUploading ? "⏳" : "📷"}
                </button>
                <input
                  ref={imgRef} type="file" hidden accept=".jpg,.jpeg,.png"
                  onChange={e => { const f = e.target.files?.[0]; if (f) uploadAvatar(f); }}
                />
              </div>

              {/* Info */}
              <div>
                <p className="font-semibold text-gray-800">{user?.name}</p>
                <p className="text-sm text-gray-400">{user?.email}</p>
                <p className="text-xs text-gray-300 mt-2">JPG or PNG · Max 3 MB</p>
                <button
                  onClick={() => imgRef.current?.click()}
                  disabled={imgUploading}
                  className="mt-3 text-xs font-medium text-primary border border-primary/30 px-3 py-1.5 rounded-lg hover:bg-primary/5 transition disabled:opacity-50"
                >
                  {imgUploading ? "Uploading…" : "Change Photo"}
                </button>
              </div>
            </div>
          </Card>

          {/* ── Account Info ─────────────────────────────────────────────── */}
          <Card>
            <h2 className="text-base font-semibold text-gray-800 mb-1">
              Account Details
            </h2>
            <p className="text-sm text-gray-400 mb-6">
              Read-only information about your account
            </p>

            <div className="space-y-4">

              <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                  Email
                </p>
                <p className="text-sm font-medium text-gray-800 mt-1">
                  {user?.email}
                </p>
              </div>

              <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                  Role
                </p>
                <span className="inline-block mt-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-light text-primary">
                  {user?.role}
                </span>
              </div>

              <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                  User ID
                </p>
                <p className="text-sm font-medium text-gray-800 mt-1">
                  #{user?.id}
                </p>
              </div>

            </div>
          </Card>


          {/* ── Update Name ──────────────────────────────────────────────── */}
          <Card>
            <h2 className="text-base font-semibold text-gray-800 mb-1">
              Update Name
            </h2>
            <p className="text-sm text-gray-400 mb-6">
              Change how your name appears across the app
            </p>

            <form onSubmit={handleProfileSubmit(onUpdateProfile)} noValidate className="space-y-4">

              <Input
                label="Full Name"
                type="text"
                placeholder="Your name"
                error={profileErrors.name?.message}
                {...registerProfile("name")}
              />

              <Button
                type="submit"
                disabled={profileSubmitting}
                className="w-full"
              >
                {profileSubmitting ? "Saving..." : "Save Changes"}
              </Button>

            </form>
          </Card>


          {/* ── Change Password ───────────────────────────────────────────── */}
          <Card className="lg:col-span-2">
            <h2 className="text-base font-semibold text-gray-800 mb-1">
              Change Password
            </h2>
            <p className="text-sm text-gray-400 mb-6">
              Use a strong password with uppercase letters and numbers
            </p>

            <form
              onSubmit={handlePasswordSubmit(onChangePassword)}
              noValidate
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >

              <Input
                label="Current Password"
                type="password"
                placeholder="••••••••"
                error={passwordErrors.currentPassword?.message}
                {...registerPassword("currentPassword")}
              />

              <Input
                label="New Password"
                type="password"
                placeholder="••••••••"
                error={passwordErrors.newPassword?.message}
                {...registerPassword("newPassword")}
              />

              <Input
                label="Confirm New Password"
                type="password"
                placeholder="••••••••"
                error={passwordErrors.confirmNewPassword?.message}
                {...registerPassword("confirmNewPassword")}
              />

              <div className="md:col-span-3">
                <Button
                  type="submit"
                  disabled={passwordSubmitting}
                  className="w-full md:w-auto px-8"
                >
                  {passwordSubmitting ? "Changing..." : "Change Password"}
                </Button>
              </div>

            </form>
          </Card>

          <TwoFactorCard />

        </div>

      </div>
    </DashboardLayout>
  );
};

export default ProfilePage;
