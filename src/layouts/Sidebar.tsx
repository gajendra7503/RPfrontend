import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/auth.store";
import { LogoFull } from "../components/ui/Logo";

// ── Sidebar content (shared by desktop + mobile drawer) ──────────────────────

const SidebarContent = ({ onClose }: { onClose?: () => void }) => {
  const { user } = useAuthStore();
  const location = useLocation();

  const isActive = (path: string) =>
    path === "/dashboard"
      ? location.pathname === path
      : location.pathname.startsWith(path);

  const link = (path: string) => {
    const base = "flex items-center gap-3 px-4 py-2.5 rounded-lg font-medium text-sm transition-all duration-150";
    return isActive(path)
      ? `${base} bg-primary text-white shadow-sm`
      : `${base} text-gray-400 hover:bg-white/5 hover:text-white`;
  };

  const Label = ({ text }: { text: string }) => (
    <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest px-2 mt-5 mb-1.5">
      {text}
    </p>
  );

  const insideClient = location.pathname.startsWith("/clients/");

  const navLink = (to: string, icon: string, label: string) => (
    <Link to={to} className={link(to)} onClick={onClose}>
      <span>{icon}</span> {label}
    </Link>
  );

  return (
    <div className="flex flex-col h-full">

      {/* Logo + close button (mobile) */}
      <div className="mb-6 px-2 flex items-center justify-between">
        <LogoFull size={34} showTagline dark />
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-white transition text-xl md:hidden"
            aria-label="Close menu"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="flex flex-col gap-0.5 flex-1 overflow-y-auto">

        <Label text="Overview" />
        {navLink("/dashboard", "📊", "Dashboard")}

        <Label text="Clients & Goals" />
        {navLink("/clients", "👥", "All Clients")}
        {navLink("/leads", "🎯", "Leads")}

        {insideClient && (
          <div className="ml-3 mt-1 flex flex-col gap-0.5 border-l-2 border-[#2A2D36] pl-3">
            <p className="text-[10px] text-gray-600 px-1 pb-1">This Client</p>
            {["📋 Overview", "🧮 Retirement Plans", "🎯 Financial Goals", "📄 PDF Report"].map(t => (
              <span key={t} className="flex items-center gap-2 px-2 py-1.5 text-xs text-gray-500">{t}</span>
            ))}
          </div>
        )}

        <Label text="Account" />
        {navLink("/profile", "👤", "Profile")}

        {user?.role === "ADMIN" && (
          <>
            <Label text="Admin" />
            {navLink("/admin",         "🛡️",  "Admin Dashboard")}
            {navLink("/admin/users",   "⚙️",  "User Management")}
            {navLink("/admin/clients", "👥",  "All Clients")}
          </>
        )}

      </nav>

      <div className="px-2 pt-4 border-t border-[#2A2D36]">
        <p className="text-[11px] text-gray-600 text-center">© 2025 Retirement Planner</p>
      </div>
    </div>
  );
};

// ── Main Sidebar ──────────────────────────────────────────────────────────────

const Sidebar = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* ── Mobile hamburger button ── */}
      <button
        onClick={() => setOpen(true)}
        className="fixed top-4 left-4 z-40 md:hidden w-10 h-10 bg-[#1A1D23] border border-[#2A2D36] rounded-lg flex items-center justify-center text-white shadow-lg"
        aria-label="Open menu"
      >
        ☰
      </button>

      {/* ── Mobile backdrop ── */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* ── Mobile drawer ── */}
      <div className={`
        fixed top-0 left-0 z-50 h-full w-[260px] bg-[#1A1D23] border-r border-[#2A2D36] px-3 py-5
        transform transition-transform duration-300 ease-in-out md:hidden
        ${open ? "translate-x-0" : "-translate-x-full"}
      `}>
        <SidebarContent onClose={() => setOpen(false)} />
      </div>

      {/* ── Desktop sidebar ── */}
      <div className="hidden md:flex w-[240px] min-h-screen flex-col bg-[#1A1D23] border-r border-[#2A2D36] px-3 py-5 flex-shrink-0">
        <SidebarContent />
      </div>
    </>
  );
};

export default Sidebar;
