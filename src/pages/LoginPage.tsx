import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import axiosInstance from "../api/axios";
import { useAuthStore } from "../store/auth.store";
import { loginSchema, type LoginFormData } from "../validations/schemas";
import { LogoFull } from "../components/ui/Logo";

import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";


const LoginPage = () => {
  const navigate = useNavigate();
  const { setUser, setToken } = useAuthStore();

  // 2FA state
  const [tempToken, setTempToken]   = useState<string | null>(null);
  const [totpCode,  setTotpCode]    = useState("");
  const [totpError, setTotpError]   = useState("");
  const [verifying, setVerifying]   = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const finalizeLogin = (data: { accessToken: string; refreshToken: string; user: any }) => {
    localStorage.setItem("accessToken",  data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    localStorage.setItem("user",         JSON.stringify(data.user));
    setUser(data.user);
    setToken(data.accessToken);
    toast.success("Login successful");
    // Only portal clients (CUSTOMER role + linked clientId) go to /client-portal
    // Advisors/admins who happen to have CUSTOMER role from default go to /dashboard
    const isPortalClient = data.user.role === "CUSTOMER" && data.user.clientId != null;
    navigate(isPortalClient ? "/client-portal" : "/dashboard");
  };

  const onSubmit = async (data: LoginFormData) => {
    try {
      const res = await axiosInstance.post("/auth/login", data);
      const d   = res.data.data;

      if (d.requiresTwoFactor) {
        setTempToken(d.tempToken);   // enter 2FA step
      } else {
        finalizeLogin(d);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Login failed");
    }
  };

  const onVerify2FA = async () => {
    if (!totpCode || totpCode.length < 6) { setTotpError("Enter the 6-digit code"); return; }
    setTotpError(""); setVerifying(true);
    try {
      const res = await axiosInstance.post("/auth/2fa/validate", { tempToken, totpCode });
      finalizeLogin(res.data.data);
    } catch (err: any) {
      setTotpError(err.response?.data?.message || "Invalid code");
    } finally { setVerifying(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md px-4">

        {/* Brand */}
        <div className="flex flex-col items-center mb-8 gap-3">
          <LogoFull size={48} showTagline />
          <p className="text-gray-400 text-sm">Sign in to manage your retirement plans</p>
        </div>

        <Card className="shadow-md">

          {/* ── Step 1: Email + Password ── */}
          {!tempToken && (
            <>
              <h2 className="text-xl font-bold text-gray-800 mb-6">Sign In</h2>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <Input label="Email Address" type="email" placeholder="you@example.com"
                  error={errors.email?.message} {...register("email")} />
                <Input label="Password" type="password" placeholder="••••••••"
                  error={errors.password?.message} {...register("password")} />
                <div className="flex justify-end">
                  <a href="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</a>
                </div>
                <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
                  {isSubmitting ? "Signing in..." : "Sign In"}
                </Button>
              </form>
              <p className="text-center text-sm text-gray-500 mt-6">
                Don't have an account?{" "}
                <a href="/register" className="text-primary font-medium hover:underline">Register</a>
              </p>
            </>
          )}

          {/* ── Step 2: 2FA TOTP ── */}
          {tempToken && (
            <>
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary text-2xl mb-3">
                  🔐
                </div>
                <h2 className="text-xl font-bold text-gray-800">Two-Factor Authentication</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Enter the 6-digit code from your authenticator app.
                </p>
              </div>

              <div className="space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={e => { setTotpCode(e.target.value.replace(/\D/g, "")); setTotpError(""); }}
                  placeholder="000000"
                  className={`w-full text-center text-3xl font-mono tracking-[0.4em] border rounded-xl py-4 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition
                    ${totpError ? "border-red-400" : "border-gray-200"}`}
                  autoFocus
                  onKeyDown={e => e.key === "Enter" && onVerify2FA()}
                />
                {totpError && <p className="text-xs text-red-500 text-center">{totpError}</p>}

                <Button onClick={onVerify2FA} disabled={verifying} className="w-full">
                  {verifying ? "Verifying..." : "Verify Code"}
                </Button>

                <button
                  className="w-full text-sm text-gray-400 hover:text-gray-600 transition"
                  onClick={() => { setTempToken(null); setTotpCode(""); setTotpError(""); }}
                >
                  ← Back to login
                </button>
              </div>
            </>
          )}

        </Card>
      </div>
    </div>
  );
};

export default LoginPage;
