import {
  useEffect,
  useState,
} from "react";

import toast from "react-hot-toast";

import axiosInstance
  from "../api/axios";

import DashboardLayout
  from "../layouts/DashboardLayout";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

import Card from "../components/ui/Card";
import Loader from "../components/ui/Loader";


interface AnalyticsData {
  totalUsers: number;
  totalPlans: number;
  averageTargetCorpus: number;
  averageMonthlyInvestment: number;
  highestTargetCorpus: number;
}


const AdminDashboardPage = () => {

  const [analytics, setAnalytics] =
    useState<AnalyticsData | null>(
      null
    );

  const [loading, setLoading] =
    useState(false);


  const fetchAnalytics =
    async () => {

      try {

        setLoading(true);

        const response =
          await axiosInstance.get(
            "/admin/analytics/overview"
          );

        setAnalytics(
          response.data.data
        );

      } catch (error: any) {

        toast.error(
          error.response?.data?.message ||
          "Failed to fetch analytics"
        );

      } finally {

        setLoading(false);
      }
    };


  useEffect(() => {
    fetchAnalytics();
  }, []);


  const chartData = analytics
    ? [
        {
          name: "Users",
          value: analytics.totalUsers,
        },
        {
          name: "Plans",
          value: analytics.totalPlans,
        },
      ]
    : [];

  const COLORS = ["#ED1C25", "#9CA3AF"];


  return (
    <DashboardLayout>

      <div>

        {/* HEADER */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">
            Admin Dashboard
          </h1>
          <p className="text-gray-400 mt-1 text-sm">
            System-wide analytics and overview
          </p>
        </div>


        {
          loading ? (

            <Loader />

          ) : analytics && (

            <>
              {/* STATS */}
              <div
                className="
                  grid
                  grid-cols-1
                  md:grid-cols-3
                  gap-5
                "
              >

                {/* TOTAL USERS */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 border-l-4 border-l-primary flex items-start gap-4">
                  <div className="text-3xl">👥</div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Total Users</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {analytics.totalUsers}
                    </p>
                  </div>
                </div>

                {/* TOTAL PLANS */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 border-l-4 border-l-primary flex items-start gap-4">
                  <div className="text-3xl">📋</div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Total Plans</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {analytics.totalPlans}
                    </p>
                  </div>
                </div>

                {/* AVERAGE CORPUS */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 border-l-4 border-l-primary flex items-start gap-4">
                  <div className="text-3xl">💰</div>
                  <div>
                    <p className="text-sm text-gray-500 font-medium">Average Corpus</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      ₹{analytics.averageTargetCorpus?.toLocaleString()}
                    </p>
                  </div>
                </div>

              </div>


              {/* CHART */}
              <Card className="mt-6">

                <h2 className="text-base font-semibold text-gray-800 mb-4">
                  System Overview
                </h2>

                <ResponsiveContainer
                  width="100%"
                  height={320}
                >

                  <PieChart>

                    <Pie
                      data={chartData}
                      dataKey="value"
                      outerRadius={120}
                      innerRadius={60}
                      paddingAngle={4}
                      label={({ name, percent }) =>
                        `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                      }
                    >

                      {
                        chartData.map(
                          (_, index) => (
                            <Cell
                              key={index}
                              fill={COLORS[index % COLORS.length]}
                            />
                          )
                        )
                      }

                    </Pie>

                    <Tooltip />
                    <Legend />

                  </PieChart>

                </ResponsiveContainer>

              </Card>

            </>
          )
        }

      </div>

    </DashboardLayout>
  );
};

export default AdminDashboardPage;