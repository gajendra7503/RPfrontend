import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import axiosInstance from "../api/axios";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";


// ── Schemas ──────────────────────────────────────────────────────────────────

const emailSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email"),
});

const otpSchema = z.object({
  otp: z
    .string()
    .length(6, "OTP must be exactly 6 digits")
    .regex(/^\d{6}$/, "OTP must contain only numbers"),
});

const passwordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain at least one uppercase letter")
      .regex(/[0-9]/, "Must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type EmailData = z.infer<typeof emailSchema>;
type OtpData = z.infer<typeof otpSchema>;
type PasswordData = z.infer<typeof passwordSchema>;

type Step = "email" | "otp" | "password" | "done";


// ── Page ─────────────────────────────────────────────────────────────────────

const ForgotPasswordPage = () => {

  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");


  // Step 1 — Email
  const emailForm = useForm<EmailData>({ resolver: zodResolver(emailSchema) });

  const onEmailSubmit = async (data: EmailData) => {
    try {
      await axiosInstance.post("/auth/forgot-password", { email: data.email });
      setEmail(data.email);
      setStep("otp");
      toast.success("OTP sent! Check your inbox.");
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };


  // Step 2 — OTP
  const otpForm = useForm<OtpData>({ resolver: zodResolver(otpSchema) });

  const onOtpSubmit = async (data: OtpData) => {
    try {
      const res = await axiosInstance.post("/auth/verify-otp", {
        email,
        otp: data.otp,
      });
      setResetToken(res.data.data.resetToken);
      setStep("password");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Invalid OTP. Please try again.");
    }
  };


  // Step 3 — New Password
  const passwordForm = useForm<PasswordData>({ resolver: zodResolver(passwordSchema) });

  const onPasswordSubmit = async (data: PasswordData) => {
    try {
      await axiosInstance.post("/auth/reset-password", {
        email,
        resetToken,
        newPassword: data.newPassword,
      });
      setStep("done");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Reset failed. Please start over.");
    }
  };


  // ── Step indicator ──────────────────────────────────────────────────────
  const STEPS = ["Email", "OTP", "New Password"];
  const stepIndex = step === "email" ? 0 : step === "otp" ? 1 : 2;


  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md px-4">

        {/* Brand */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Retirement<span className="text-primary"> Planner</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">Reset your password</p>
        </div>

        <Card className="shadow-md">

          {/* ── Done ─────────────────────────────────────────────────────── */}
          {step === "done" ? (
            <div className="text-center py-4">
              <div className="text-5xl mb-4">✅</div>
              <h2 className="text-lg font-semibold text-gray-800">Password Reset!</h2>
              <p className="text-sm text-gray-500 mt-2 mb-6">
                Your password has been updated. You can now sign in.
              </p>
              <Button className="w-full" onClick={() => navigate("/")}>
                Go to Sign In
              </Button>
            </div>
          ) : (
            <>

              {/* Step indicator */}
              <div className="flex items-center gap-2 mb-6">
                {STEPS.map((label, i) => (
                  <div key={label} className="flex items-center gap-2 flex-1">
                    <div className={`
                      h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0
                      ${i < stepIndex ? "bg-green-500 text-white"
                        : i === stepIndex ? "bg-primary text-white"
                        : "bg-gray-200 text-gray-400"}
                    `}>
                      {i < stepIndex ? "✓" : i + 1}
                    </div>
                    <span className={`text-xs font-medium hidden sm:block ${i === stepIndex ? "text-gray-800" : "text-gray-400"}`}>
                      {label}
                    </span>
                    {i < STEPS.length - 1 && (
                      <div className={`h-px flex-1 ${i < stepIndex ? "bg-green-400" : "bg-gray-200"}`} />
                    )}
                  </div>
                ))}
              </div>


              {/* ── Step 1: Email ───────────────────────────────────────── */}
              {step === "email" && (
                <>
                  <h2 className="text-lg font-bold text-gray-800 mb-1">Enter your email</h2>
                  <p className="text-sm text-gray-500 mb-5">
                    We'll send a <strong>6-digit OTP</strong> to your inbox. Valid for 10 minutes.
                  </p>
                  <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} noValidate className="space-y-4">
                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="you@example.com"
                      error={emailForm.formState.errors.email?.message}
                      {...emailForm.register("email")}
                    />
                    <Button type="submit" disabled={emailForm.formState.isSubmitting} className="w-full">
                      {emailForm.formState.isSubmitting ? "Sending OTP..." : "Send OTP"}
                    </Button>
                  </form>
                </>
              )}


              {/* ── Step 2: OTP ─────────────────────────────────────────── */}
              {step === "otp" && (
                <>
                  <h2 className="text-lg font-bold text-gray-800 mb-1">Enter OTP</h2>
                  <p className="text-sm text-gray-500 mb-5">
                    A 6-digit code was sent to <strong>{email}</strong>. Check your inbox (and spam folder).
                  </p>
                  <form onSubmit={otpForm.handleSubmit(onOtpSubmit)} noValidate className="space-y-4">
                    <Input
                      label="6-Digit OTP"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="e.g. 482 931"
                      error={otpForm.formState.errors.otp?.message}
                      {...otpForm.register("otp")}
                    />
                    <Button type="submit" disabled={otpForm.formState.isSubmitting} className="w-full">
                      {otpForm.formState.isSubmitting ? "Verifying..." : "Verify OTP"}
                    </Button>
                  </form>
                  <button
                    type="button"
                    onClick={() => setStep("email")}
                    className="mt-3 w-full text-xs text-gray-400 hover:text-primary transition-colors"
                  >
                    Didn't receive it? Go back and resend
                  </button>
                </>
              )}


              {/* ── Step 3: New Password ─────────────────────────────────── */}
              {step === "password" && (
                <>
                  <h2 className="text-lg font-bold text-gray-800 mb-1">Set new password</h2>
                  <p className="text-sm text-gray-500 mb-5">
                    Choose a strong password for your account.
                  </p>
                  <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} noValidate className="space-y-4">
                    <Input
                      label="New Password"
                      type="password"
                      placeholder="••••••••"
                      error={passwordForm.formState.errors.newPassword?.message}
                      {...passwordForm.register("newPassword")}
                    />
                    <Input
                      label="Confirm Password"
                      type="password"
                      placeholder="••••••••"
                      error={passwordForm.formState.errors.confirmPassword?.message}
                      {...passwordForm.register("confirmPassword")}
                    />
                    <Button type="submit" disabled={passwordForm.formState.isSubmitting} className="w-full">
                      {passwordForm.formState.isSubmitting ? "Saving..." : "Reset Password"}
                    </Button>
                  </form>
                </>
              )}

            </>
          )}

          {step !== "done" && (
            <p className="text-center text-sm text-gray-500 mt-6">
              Remember your password?{" "}
              <a href="/" className="text-primary font-medium hover:underline">Sign In</a>
            </p>
          )}

        </Card>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
