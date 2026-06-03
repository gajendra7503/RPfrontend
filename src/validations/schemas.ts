import { z } from "zod";


// ─── Auth ────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address"),

  password: z
    .string()
    .min(1, "Password is required")
    .min(6, "Password must be at least 6 characters"),
});

export type LoginFormData = z.infer<typeof loginSchema>;


export const registerSchema = z
  .object({
    name: z
      .string()
      .min(1, "Full name is required")
      .min(2, "Name must be at least 2 characters")
      .max(50, "Name must be under 50 characters")
      .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes"),

    email: z
      .string()
      .min(1, "Email is required")
      .email("Enter a valid email address"),

    password: z
      .string()
      .min(1, "Password is required")
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),

    confirmPassword: z
      .string()
      .min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;


// ─── Profile ─────────────────────────────────────────────────────────────────

export const updateProfileSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be under 50 characters")
    .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes"),
});

export type UpdateProfileFormData = z.infer<typeof updateProfileSchema>;


export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),

    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain at least one uppercase letter")
      .regex(/[0-9]/, "Must contain at least one number"),

    confirmNewPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: "Passwords do not match",
    path: ["confirmNewPassword"],
  });

export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;


// ─── Retirement Calculator ────────────────────────────────────────────────────

export const retirementSchema = z
  .object({
    customerName: z
      .string()
      .max(50, "Name must be under 50 characters")
      .optional(),

    currentAge: z
      .number({ invalid_type_error: "Current age is required" })
      .int("Age must be a whole number")
      .min(18, "Minimum age is 18")
      .max(80, "Maximum age is 80"),

    retirementAge: z
      .number({ invalid_type_error: "Retirement age is required" })
      .int("Age must be a whole number")
      .min(40, "Retirement age must be at least 40")
      .max(80, "Retirement age must be at most 80"),

    monthlyExpense: z
      .number({ invalid_type_error: "Monthly expense is required" })
      .min(1000, "Monthly expense must be at least ₹1,000")
      .max(10_000_000, "Monthly expense seems too high"),

    inflationRate: z
      .number({ invalid_type_error: "Inflation rate is required" })
      .min(1, "Inflation rate must be at least 1%")
      .max(30, "Inflation rate must be at most 30%"),

    expectedReturn: z
      .number({ invalid_type_error: "Expected return is required" })
      .min(1, "Expected return must be at least 1%")
      .max(50, "Expected return must be at most 50%"),

    currentSavings: z
      .number({ invalid_type_error: "Current savings is required" })
      .min(0, "Current savings cannot be negative"),
  })
  .refine((data) => data.retirementAge > data.currentAge, {
    message: "Retirement age must be greater than current age",
    path: ["retirementAge"],
  });

export type RetirementFormValues = z.infer<typeof retirementSchema>;
