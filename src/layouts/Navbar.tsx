import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/auth.store";
import { useThemeStore } from "../store/theme.store";
import Button from "../components/ui/Button";
import NotificationBell from "../components/ui/NotificationBell";

const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace("/api", "") ?? "http://localhost:5000";


const Navbar = () => {

  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { dark, toggle } = useThemeStore();


  const handleLogout = () => {
    logout();
    navigate("/");
  };


  return (
    <div className="h-[64px] bg-white border-b border-gray-100 px-4 md:px-6 flex justify-between items-center shadow-sm">
      {/* Spacer on mobile for hamburger button */}
      <div className="w-10 md:hidden" />

      {/* LEFT — avatar + greeting */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full overflow-hidden bg-primary flex items-center justify-center flex-shrink-0 ring-2 ring-gray-100">
          {user?.profileImage ? (
            <img
              src={`${API_BASE}/uploads/profile/${user.profileImage}`}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-white text-sm font-bold">
              {user?.name?.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>
        <div>
          <p className="text-xs text-gray-400 font-medium">Welcome back,</p>
          <h2 className="text-sm font-semibold text-gray-800 leading-tight">{user?.name}</h2>
        </div>
      </div>


      {/* RIGHT — actions */}
      <div className="flex items-center gap-3">

        <NotificationBell />

        {/* Dark mode toggle */}
        <button
          onClick={toggle}
          title={dark ? "Switch to light mode" : "Switch to dark mode"}
          className="w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-lg hover:bg-gray-50 transition"
        >
          {dark ? "☀️" : "🌙"}
        </button>

        {user?.role && (
          <span
            className="
              text-xs
              font-semibold
              px-2.5
              py-1
              rounded-full
              bg-primary-light
              text-primary
            "
          >
            {user.role}
          </span>
        )}

        <Button
          onClick={handleLogout}
          variant="danger"
          className="py-1.5 px-4 text-sm"
        >
          Logout
        </Button>

      </div>

    </div>
  );
};

export default Navbar;
