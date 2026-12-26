import React, { useState, useEffect } from "react";
import {
  useNavigate,
  Routes,
  Route,
  Link,
  useLocation,
} from "react-router-dom";
import {
  LogOut,
  LayoutDashboard,
  FileText,
  Store as StoreIcon,
  BarChart3,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Clock,
  Menu as MenuIcon,
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../config/supabase";
import DashboardHome from "./DashboardHome";
import PendingRequests from "./PendingRequests";
import AllRestaurants from "./AllRestaurants";
import Analytics from "./Analytics";
import Billing from "./Billing";
import { RoleBasedSearchBar } from "../../components/common/RoleBasedSearchBar";

interface NavGroup {
  title: string;
  items: {
    path: string;
    icon: React.ElementType;
    label: string;
    badge?: number;
  }[];
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { platformAdmin, user, signOut } = useAuth();

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem("admin_sidebar_collapsed") === "true";
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingRequestsCount, setPendingRequestsCount] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<string>("");

  // Account & Security modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const handleOpenProfileModal = () => {
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError(null);
    setPasswordSuccess(null);
    setShowProfileModal(true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setPasswordLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) throw updateErr;
      setPasswordSuccess("Password updated successfully.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("admin_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Live Asia/Dhaka clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(now);
      setCurrentTime(formatted);
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch pending registration requests count for badge
  useEffect(() => {
    const fetchPending = async () => {
      const { count } = await supabase
        .from("registration_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");
      setPendingRequestsCount(count || 0);
    };

    fetchPending();

    const channel = supabase
      .channel("admin-sidebar-requests")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "registration_requests",
        },
        () => {
          fetchPending();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleLogout = async () => {
    await signOut();
    navigate("/admin/login");
  };

  const navGroups: NavGroup[] = [
    {
      title: "PLATFORM CONTROL",
      items: [
        { path: "/admin", icon: LayoutDashboard, label: "Overview" },
        { path: "/admin/analytics", icon: BarChart3, label: "Platform Analytics" },
      ],
    },
    {
      title: "TENANT OPERATIONS",
      items: [
        {
          path: "/admin/requests",
          icon: FileText,
          label: "Pending Onboarding",
          badge: pendingRequestsCount,
        },
        { path: "/admin/restaurants", icon: StoreIcon, label: "All Restaurants" },
      ],
    },
    {
      title: "SAAS MONETIZATION",
      items: [
        { path: "/admin/billing", icon: CreditCard, label: "SaaS Invoices & Billing" },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Super Admin Left Vertical Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-slate-900 text-slate-200 border-r border-slate-800 transition-all duration-300 flex flex-col ${
          mobileMenuOpen
            ? "translate-x-0 w-64"
            : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 bg-[#0B0F0C]">
          <Link
            to="/admin"
            className="flex items-center space-x-3 overflow-hidden"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B0F0C] border border-white/15 flex items-center justify-center flex-shrink-0">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9.5"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                />
                <path
                  d="M6.5 13.5C8.5 10.5 11.5 10.5 13.5 8.5C14.8 7.2 16 7 17.5 7.5"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M7 16.5C9 13.8 12 13.8 14 11.8C15.3 10.5 16.5 10.2 18 10.8"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            {!isCollapsed && (
              <div className="truncate">
                <span className="font-bold text-base text-white tracking-tight block truncate leading-tight">
                  AmarMenu
                </span>
                <span className="text-[11px] text-slate-400 font-medium block truncate">
                  Super Admin
                </span>
              </div>
            )}
          </Link>

          {/* Desktop collapse toggle */}
          <button
            onClick={toggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>

          {/* Mobile close button */}
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation List */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-1">
              {!isCollapsed && (
                <p className="px-3 text-[11px] font-semibold text-slate-400 tracking-wider mb-2">
                  {group.title}
                </p>
              )}
              {group.items.map((item) => {
                const isActive =
                  location.pathname === item.path ||
                  (item.path !== "/admin" &&
                    location.pathname.startsWith(item.path));

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`relative flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                      isActive
                        ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-950/40"
                        : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                    } ${isCollapsed ? "justify-center" : "justify-between"}`}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <div className="flex items-center space-x-3 truncate">
                      <item.icon
                        className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                          isActive ? "text-white" : "text-slate-400 group-hover:text-indigo-400"
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </div>

                    {/* Pending badge */}
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold flex-shrink-0 ${
                          isActive
                            ? "bg-white text-indigo-700"
                            : "bg-amber-500 text-white animate-pulse"
                        } ${isCollapsed ? "absolute top-1 right-1 w-2.5 h-2.5 p-0 rounded-full" : ""}`}
                      >
                        {!isCollapsed ? item.badge : ""}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        {/* Super Admin Profile & Logout Footer */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/40">
          <div
            className={`flex items-center ${
              isCollapsed ? "justify-center" : "justify-between gap-2"
            }`}
          >
            {!isCollapsed && (
              <button
                type="button"
                onClick={handleOpenProfileModal}
                className="flex items-center space-x-3 overflow-hidden text-left flex-1 p-1.5 -m-1.5 rounded-xl hover:bg-slate-800/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
                title="Account & Security Settings"
              >
                <div className="w-9 h-9 rounded-full bg-indigo-950 border border-indigo-700/60 flex items-center justify-center text-sm font-bold text-indigo-300 flex-shrink-0">
                  {platformAdmin?.email?.charAt(0).toUpperCase() || "A"}
                </div>
                <div className="truncate">
                  <p className="text-xs font-semibold text-white truncate">
                    {platformAdmin?.email?.split("@")[0] || user?.email?.split("@")[0] || "Super Admin"}
                  </p>
                  <p className="text-[11px] text-indigo-400 font-medium flex items-center space-x-1">
                    <span>Super Administrator</span>
                  </p>
                </div>
              </button>
            )}

            <button
              onClick={handleLogout}
              className={`p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors ${
                isCollapsed ? "w-full flex justify-center" : ""
              }`}
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Dynamic Viewport */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          isCollapsed ? "lg:pl-20" : "lg:pl-64"
        }`}
      >
        {/* Sticky Top Utility Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between shadow-xs">
          {/* Mobile hamburger */}
          <div className="flex items-center space-x-3 lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <MenuIcon className="w-6 h-6" />
            </button>
            <span className="font-bold text-slate-900 truncate">
              Admin Platform
            </span>
          </div>

          {/* Role-based Search Bar */}
          <div className="hidden sm:flex flex-1 max-w-sm md:max-w-md justify-start">
            <RoleBasedSearchBar />
          </div>

          {/* Right Utilities: Dhaka Time */}
          <div className="flex items-center">
            {currentTime && (
              <div className="hidden sm:flex items-center space-x-1.5 text-xs text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-600" />
                <span className="font-medium text-slate-800">{currentTime}</span>
                <span className="text-slate-600 font-normal">Dhaka</span>
              </div>
            )}
          </div>
        </header>

        {/* Dynamic Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Routes>
            <Route index element={<DashboardHome />} />
            <Route path="requests" element={<PendingRequests />} />
            <Route path="restaurants" element={<AllRestaurants />} />
            <Route path="billing" element={<Billing />} />
            <Route path="analytics" element={<Analytics />} />
          </Routes>
        </main>
      </div>

      {/* Super Admin Account & Security Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <Lock className="w-4 h-4 text-slate-300" />
                <h3 className="font-bold text-sm tracking-tight">
                  Account &amp; Security
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Admin Details */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Name</span>
                  <span className="font-semibold text-slate-900">
                    {platformAdmin?.email?.split("@")[0] ||
                      user?.email?.split("@")[0] ||
                      "Super Admin"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Email</span>
                  <span className="font-mono text-slate-900">
                    {platformAdmin?.email || user?.email || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Role</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-semibold text-[11px]">
                    Super Administrator
                  </span>
                </div>
              </div>

              {/* Change Password Form */}
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Change Password
                </h4>

                {passwordError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                {passwordSuccess && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-new-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    New Password
                  </label>
                  <input
                    id="admin-new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="input py-2 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="input py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    disabled={passwordLoading}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {passwordLoading ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
