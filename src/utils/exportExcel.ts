import * as XLSX from "xlsx";
import type { Client } from "../types/client.types";

export const exportClientsToExcel = (clients: Client[]) => {
  const rows = clients.map(c => ({
    "Name":                  c.name,
    "Email":                 c.email         || "—",
    "Phone":                 c.phone         || "—",
    "Occupation":            c.occupation    || "—",
    "Date of Birth":         c.dateOfBirth
      ? new Date(c.dateOfBirth).toLocaleDateString("en-IN")
      : "—",
    "Retirement Plans":      c._count?.plans ?? c.plans?.length ?? 0,
    "Financial Goals":       c._count?.goals ?? c.goals?.length ?? 0,
    "Total Goal Amount (₹)": c.goals?.reduce((s, g) => s + g.targetAmount, 0) ?? 0,
    "Total Saved (₹)":       c.goals?.reduce((s, g) => s + g.currentSavings, 0) ?? 0,
    "Monthly SIP (₹)":       c.goals?.reduce((s, g) => s + g.monthlyContribution, 0) ?? 0,
    "Client Since":          new Date(c.createdAt).toLocaleDateString("en-IN"),
  }));

  const ws = XLSX.utils.json_to_sheet(rows);

  // Column widths
  ws["!cols"] = [
    { wch: 22 }, { wch: 28 }, { wch: 16 }, { wch: 28 }, { wch: 16 },
    { wch: 18 }, { wch: 16 }, { wch: 22 }, { wch: 16 }, { wch: 18 }, { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Clients");

  const date = new Date().toISOString().split("T")[0];
  XLSX.writeFile(wb, `clients-${date}.xlsx`);
};
