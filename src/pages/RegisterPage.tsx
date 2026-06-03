import { useNavigate } from "react-router-dom";

import toast from "react-hot-toast";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import axiosInstance from "../api/axios";
import { registerSchema, type RegisterFormData } from "../validations/schemas";

import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";


const RegisterPage = () => {

  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });


  const onSubmit = async (data: RegisterFormData) => {
    try {

      // Strip confirmPassword before sending to the API
      const { confirmPassword: _, ...payload } = data;

      await axiosInstance.post("/auth/register", payload);

      toast.success("Registration successful");
      navigate("/");

    } catch (error: any) {
      toast.error(
        error.response?.data?.message || "Registration failed"
      );
    }
  };


  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">

      <div className="w-full max-w-md px-4">

        {/* BRAND */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Retirement
            <span className="text-primary"> Planner</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Create your account to get started
          </p>
        </div>


        <Card className="shadow-md">

          <h2 className="text-xl font-bold text-gray-800 mb-6">
            Create Account
          </h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>

            <Input
              label="Full Name"
              type="text"
              placeholder="John Doe"
              error={errors.name?.message}
              {...register("name")}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register("email")}
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register("password")}
            />

            <Input
              label="Confirm Password"
              type="password"
              placeholder="••••••••"
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2"
            >
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>

          </form>


          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{" "}
            <a
              href="/"
              className="text-primary font-medium hover:underline"
            >
              Sign In
            </a>
          </p>

        </Card>

      </div>

    </div>
  );
};

export default RegisterPage;
