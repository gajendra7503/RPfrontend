import { describe, it, expect } from "vitest";
import { loginSchema, registerSchema, retirementSchema } from "../validations/schemas";


// ── loginSchema ──────────────────────────────────────────────────────────────
describe("loginSchema", () => {

  it("accepts valid credentials", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "secret123" });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "secret123" });
    expect(result.success).toBe(false);
  });

  it("rejects short password", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "123" });
    expect(result.success).toBe(false);
  });

  it("rejects empty fields", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });
});


// ── registerSchema ───────────────────────────────────────────────────────────
describe("registerSchema", () => {

  const valid = {
    name: "John Doe",
    email: "john@example.com",
    password: "Password1",
    confirmPassword: "Password1",
  };

  it("accepts valid registration data", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "Different1" });
    expect(result.success).toBe(false);
    const err = result.error?.issues.find((i) => i.path.includes("confirmPassword"));
    expect(err).toBeDefined();
  });

  it("rejects password without uppercase", () => {
    const result = registerSchema.safeParse({ ...valid, password: "password1", confirmPassword: "password1" });
    expect(result.success).toBe(false);
  });

  it("rejects password without number", () => {
    const result = registerSchema.safeParse({ ...valid, password: "PasswordX", confirmPassword: "PasswordX" });
    expect(result.success).toBe(false);
  });

  it("rejects name with numbers", () => {
    const result = registerSchema.safeParse({ ...valid, name: "John123" });
    expect(result.success).toBe(false);
  });

  it("rejects short name", () => {
    const result = registerSchema.safeParse({ ...valid, name: "J" });
    expect(result.success).toBe(false);
  });
});


// ── retirementSchema ─────────────────────────────────────────────────────────
describe("retirementSchema", () => {

  const valid = {
    currentAge: 30,
    retirementAge: 60,
    monthlyExpense: 50000,
    inflationRate: 6,
    expectedReturn: 12,
    currentSavings: 1000000,
  };

  it("accepts valid retirement data", () => {
    expect(retirementSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects when retirementAge <= currentAge", () => {
    const result = retirementSchema.safeParse({ ...valid, retirementAge: 25 });
    expect(result.success).toBe(false);
    const err = result.error?.issues.find((i) => i.path.includes("retirementAge"));
    expect(err).toBeDefined();
  });

  it("rejects currentAge below 18", () => {
    const result = retirementSchema.safeParse({ ...valid, currentAge: 15 });
    expect(result.success).toBe(false);
  });

  it("rejects negative currentSavings", () => {
    const result = retirementSchema.safeParse({ ...valid, currentSavings: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects inflationRate above 30", () => {
    const result = retirementSchema.safeParse({ ...valid, inflationRate: 35 });
    expect(result.success).toBe(false);
  });
});
