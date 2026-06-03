import toast from "react-hot-toast";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import axiosInstance from "../api/axios";
import { retirementSchema, type RetirementFormValues } from "../validations/schemas";
import { useRetirementStore } from "../store/retirement.store";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import DashboardLayout from "../layouts/DashboardLayout";


const RetirementPage = () => {

  const { result, setResult } = useRetirementStore();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RetirementFormValues>({
    resolver: zodResolver(retirementSchema),
    defaultValues: {
      customerName: "",
      currentAge: 30,
      retirementAge: 60,
      monthlyExpense: 50000,
      inflationRate: 6,
      expectedReturn: 12,
      currentSavings: 1000000,
    },
  });

  const currentSavings = watch("currentSavings");


  const onSubmit = async (data: RetirementFormValues) => {
    try {
      const response = await axiosInstance.post("/retirement/calculate", data);
      setResult(response.data.data);
      toast.success("Retirement calculated successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Calculation failed");
    }
  };


  const chartData = result
    ? [
        { name: "Target Corpus", value: result.targetCorpus },
        { name: "Current Savings", value: currentSavings },
      ]
    : [];


  return (
    <DashboardLayout>
      <div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Retirement Calculator</h1>
          <p className="text-gray-400 mt-1 text-sm">
            Calculate how much you need to save for retirement
          </p>
        </div>


        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">

          {/* FORM */}
          <Card>
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <div className="space-y-5">

                <Input
                  label="Customer Name (Optional)"
                  type="text"
                  placeholder="Enter customer name"
                  error={errors.customerName?.message}
                  {...register("customerName")}
                />

                <Input
                  label="Current Age"
                  type="number"
                  placeholder="e.g. 30"
                  error={errors.currentAge?.message}
                  {...register("currentAge", { valueAsNumber: true })}
                />

                <Input
                  label="Retirement Age"
                  type="number"
                  placeholder="e.g. 60"
                  error={errors.retirementAge?.message}
                  {...register("retirementAge", { valueAsNumber: true })}
                />

                <Input
                  label="Monthly Expense (₹)"
                  type="number"
                  placeholder="e.g. 50000"
                  error={errors.monthlyExpense?.message}
                  {...register("monthlyExpense", { valueAsNumber: true })}
                />

                <Input
                  label="Inflation Rate (%)"
                  type="number"
                  placeholder="e.g. 6"
                  error={errors.inflationRate?.message}
                  {...register("inflationRate", { valueAsNumber: true })}
                />

                <Input
                  label="Expected Return (%)"
                  type="number"
                  placeholder="e.g. 12"
                  error={errors.expectedReturn?.message}
                  {...register("expectedReturn", { valueAsNumber: true })}
                />

                <Input
                  label="Current Savings (₹)"
                  type="number"
                  placeholder="e.g. 1000000"
                  error={errors.currentSavings?.message}
                  {...register("currentSavings", { valueAsNumber: true })}
                />

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full font-semibold"
                >
                  {isSubmitting ? "Calculating..." : "Calculate Retirement"}
                </Button>

              </div>
            </form>
          </Card>


          {/* RESULTS */}
          <div>
            {result && (
              <>
                <div className="grid grid-cols-1 gap-4">

                  <Card>
                    <h2 className="text-lg font-semibold">Future Monthly Expense</h2>
                    <p className="text-2xl font-bold mt-2">
                      ₹{result.futureMonthlyExpense.toLocaleString()}
                    </p>
                  </Card>

                  <Card>
                    <h2 className="text-lg font-semibold">Target Retirement Corpus</h2>
                    <p className="text-2xl font-bold mt-2">
                      ₹{result.targetCorpus.toLocaleString()}
                    </p>
                  </Card>

                  <Card>
                    <h2 className="text-lg font-semibold">Required Monthly Investment</h2>
                    <p className="text-2xl font-bold mt-2">
                      ₹{result.monthlyInvestment.toLocaleString()}
                    </p>
                  </Card>

                </div>

                <Card className="mt-6">
                  <h2 className="text-xl font-bold mb-4">Retirement Analysis</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={chartData} dataKey="value" outerRadius={100} label>
                        {chartData.map((_, index) => (
                          <Cell key={index} fill={["#ED1C25", "#9CA3AF"][index % 2]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </Card>
              </>
            )}
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};

export default RetirementPage;
