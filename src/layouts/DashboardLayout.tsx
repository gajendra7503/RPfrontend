import type { ReactNode } from "react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import OfflineIndicator from "../components/ui/OfflineIndicator";

interface Props { children: ReactNode }

const DashboardLayout = ({ children }: Props) => (
  <div className="flex min-h-screen">
    <OfflineIndicator />
    <Sidebar />
    {/* On mobile, sidebar is a drawer so content takes full width */}
    <div className="flex-1 min-w-0 flex flex-col">
      <Navbar />
      <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
        {children}
      </main>
    </div>
  </div>
);

export default DashboardLayout;
