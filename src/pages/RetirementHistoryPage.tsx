import { useEffect } from "react";
import toast from "react-hot-toast";

import axiosInstance from "../api/axios";
import { useRetirementStore } from "../store/retirement.store";

import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import Loader from "../components/ui/Loader";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "../components/ui/Table";
import DashboardLayout from "../layouts/DashboardLayout";

import { useState } from "react";


const RetirementHistoryPage = () => {

  const {
    plans,
    loading,
    search,
    setPlans,
    setLoading,
    setSearch,
    removePlan,
  } = useRetirementStore();

  const [deleteId, setDeleteId] = useState<number | null>(null);


  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(
        `/retirement/history?search=${search}`
      );
      setPlans(response.data.data.plans || []);
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to fetch plans");
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    fetchPlans();
  }, [search]);


  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/retirement/${id}`);
      removePlan(id); // optimistic update — no refetch needed
      toast.success("Plan deleted successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Delete failed");
    }
  };


  const downloadPDF = async (id: number) => {
    try {
      const response = await axiosInstance.get(`/reports/retirement/${id}`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank");
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Failed to download PDF");
    }
  };


  return (
    <DashboardLayout>
      <div>

        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Retirement History</h1>
            <p className="text-gray-400 mt-1 text-sm">
              View and manage all your retirement plans
            </p>
          </div>

          <Input
            type="text"
            placeholder="Search plans..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[260px]"
          />
        </div>


        <Card className="overflow-x-auto !p-0">
          <Table>

            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Customer Name</TableHead>
                <TableHead>Current Age</TableHead>
                <TableHead>Retirement Age</TableHead>
                <TableHead>Target Corpus</TableHead>
                <TableHead>Monthly Investment</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="p-10 text-center">
                    <Loader />
                  </TableCell>
                </TableRow>
              ) : plans.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="p-10 text-center text-gray-500">
                    No plans found
                  </TableCell>
                </TableRow>
              ) : (
                plans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell>{plan.id}</TableCell>
                    <TableCell>{plan.customerName || "N/A"}</TableCell>
                    <TableCell>{plan.currentAge}</TableCell>
                    <TableCell>{plan.retirementAge}</TableCell>
                    <TableCell>₹{plan.targetCorpus.toLocaleString()}</TableCell>
                    <TableCell>₹{plan.monthlyInvestment.toLocaleString()}</TableCell>
                    <TableCell>
                      {new Date(plan.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="flex gap-2">
                      <Button
                        variant="success"
                        className="py-1 px-3 text-xs"
                        onClick={() => downloadPDF(plan.id)}
                      >
                        📄 PDF
                      </Button>
                      <Button
                        variant="danger"
                        className="py-1 px-3 text-xs"
                        onClick={() => setDeleteId(plan.id)}
                      >
                        🗑 Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>

          </Table>
        </Card>


        <ConfirmDialog
          isOpen={deleteId !== null}
          title="Delete Plan"
          message="Are you sure you want to delete this retirement plan? This action cannot be undone."
          onConfirm={() => {
            if (deleteId !== null) {
              handleDelete(deleteId);
              setDeleteId(null);
            }
          }}
          onClose={() => setDeleteId(null)}
        />

      </div>
    </DashboardLayout>
  );
};

export default RetirementHistoryPage;
