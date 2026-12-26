import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Edit2,
  KeyRound,
  Copy,
  Check,
  Ban,
  Trash2,
  Eye,
  EyeOff,
  Activity,
} from "lucide-react";
import { Card, Button, Input, Select, Modal, Alert, Loading } from "../../components/ui";
import { supabase } from "../../config/supabase";
import { useAuth } from "../../context/AuthContext";
import type { RestaurantStaff, StaffActivityLog } from "../../config/supabase";
import { copyToClipboard as copyTextToClipboard, formatDateTime } from "../../utils/helpers";
import { invokeStaffAction } from "../../services/staffService";
import { usePlanLimits, UpgradePlanBanner } from "../../hooks/usePlanLimits";
import { getTeamActivityLogs } from "../../services/staffActivityService";

export const StaffPage: React.FC = () => {
  const { user, restaurant, role: currentUserRole } = useAuth();
  const planLimits = usePlanLimits();
  const [staffList, setStaffList] = useState<RestaurantStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<RestaurantStaff | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [staffRole, setStaffRole] = useState<string>("waiter");

  // Delete modal state
  const [deleteConfirmStaff, setDeleteConfirmStaff] = useState<RestaurantStaff | null>(null);

  // Temporary password modal state (for newly invited or password reset staff)
  const [tempPasswordModal, setTempPasswordModal] = useState<{
    isOpen: boolean;
    name: string;
    phone: string;
    tempPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const isOwner = currentUserRole === "owner";
  const canViewActivity = isOwner || currentUserRole === "manager";
  const hasActivityFeature = planLimits.hasFeature("activity_history");

  // Tab state: "directory" vs "activity"
  const [activeTab, setActiveTab] = useState<"directory" | "activity">("directory");

  // Team Activity Logs state
  const [teamLogs, setTeamLogs] = useState<StaffActivityLog[]>([]);
  const [teamLogsLoading, setTeamLogsLoading] = useState(false);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("all");
  const [selectedActorFilter, setSelectedActorFilter] = useState("all");
  const [selectedDateRange, setSelectedDateRange] = useState<"today" | "week" | "month" | "all">("today");

  const fetchTeamActivity = useCallback(async () => {
    if (!restaurant?.id) return;
    setTeamLogsLoading(true);
    try {
      const res = await getTeamActivityLogs({
        restaurantId: restaurant.id,
        role: selectedRoleFilter,
        actorId: selectedActorFilter,
        dateRange: selectedDateRange,
        limit: 100,
      });
      setTeamLogs(res.data || []);
    } catch {
      // ignore
    } finally {
      setTeamLogsLoading(false);
    }
  }, [restaurant?.id, selectedRoleFilter, selectedActorFilter, selectedDateRange]);

  useEffect(() => {
    if (activeTab === "activity" && hasActivityFeature) {
      fetchTeamActivity();
    }
  }, [activeTab, hasActivityFeature, fetchTeamActivity]);

  const fetchStaff = useCallback(async () => {
    if (!restaurant?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchErr } = await supabase
        .from("restaurant_staff")
        .select("id, auth_user_id, restaurant_id, full_name, phone, email, role, is_active, created_at, updated_at")
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: true });

      if (fetchErr) throw fetchErr;
      setStaffList(data || []);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load staff list";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [restaurant?.id]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const openAddModal = () => {
    if (!planLimits.canAddStaff(staffList.length)) {
      setError(
        `Your ${planLimits.planName} plan limit of ${planLimits.maxStaff} staff accounts has been reached. Please upgrade your subscription to add more team members.`
      );
      return;
    }
    setEditingStaff(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setShowPassword(false);
    setStaffRole("waiter");
    setIsModalOpen(true);
  };

  const openEditModal = (staff: RestaurantStaff) => {
    setEditingStaff(staff);
    setFullName(staff.full_name);
    setEmail(staff.email || "");
    setPhone(staff.phone || "");
    setPassword("");
    setShowPassword(false);
    setStaffRole(staff.role);
    setIsModalOpen(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant?.id) return;
    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (editingStaff) {
        // Update staff via Edge Function
        await invokeStaffAction({
          action: "update",
          staff_id: editingStaff.id,
          restaurant_id: restaurant.id,
          full_name: fullName.trim(),
          phone: phone.trim() || undefined,
          role: staffRole,
        });

        setSuccess(`Updated ${fullName.trim()} successfully.`);
      } else {
        // Create new staff directly with email + password via Edge Function
        await invokeStaffAction({
          action: "create",
          restaurant_id: restaurant.id,
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password: password.trim(),
          phone: phone.trim() || undefined,
          role: staffRole,
        });

        setSuccess(
          `Staff account created successfully for ${fullName.trim()} (${staffRole}). They can now log in immediately with their email and password.`
        );
      }

      setIsModalOpen(false);
      await fetchStaff();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to save staff member";
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (staff: RestaurantStaff) => {
    if (staff.auth_user_id === user?.id) {
      setError("Safety rule: You cannot change your own active status.");
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const newActive = !staff.is_active;
      await invokeStaffAction({
        action: "toggle_active",
        staff_id: staff.id,
        restaurant_id: restaurant?.id,
        is_active: newActive,
      });

      setSuccess(
        `${staff.full_name} is now ${newActive ? "Active" : "Inactive (Auth access revoked)"}.`
      );
      await fetchStaff();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update staff status";
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetPassword = async (staff: RestaurantStaff) => {
    if (staff.role === "owner") {
      setError("Password cannot be reset for an owner account via this action.");
      return;
    }

    if (!window.confirm(`Generate a new temporary password for ${staff.full_name}?`)) {
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const data = await invokeStaffAction({
        action: "reset_password",
        staff_id: staff.id,
        restaurant_id: restaurant?.id,
      });

      if (data?.tempPassword) {
        setTempPasswordModal({
          isOpen: true,
          name: staff.full_name,
          phone: staff.phone || "",
          tempPassword: data.tempPassword,
        });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to reset staff password";
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteStaff = async (staff: RestaurantStaff) => {
    if (staff.role === "owner" || staff.auth_user_id === user?.id) {
      setError("Cannot delete owner or your own account.");
      return;
    }

    setActionLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await invokeStaffAction({
        action: "delete",
        staff_id: staff.id,
        restaurant_id: restaurant?.id,
      });

      setSuccess(`Permanently removed staff member ${staff.full_name}.`);
      setDeleteConfirmStaff(null);
      await fetchStaff();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete staff member";
      setError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    const success = await copyTextToClipboard(text);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "owner":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "manager":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "cashier":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "kitchen":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "waiter":
        return "bg-slate-100 text-slate-800 border-slate-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getActivityActionBadge = (action: string) => {
    switch (action) {
      case "order_served":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">Served</span>;
      case "order_accepted":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">Confirmed</span>;
      case "order_preparing":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Cooking</span>;
      case "order_ready":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-200">Ready</span>;
      case "bill_settled":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Settled</span>;
      case "order_voided":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">Voided</span>;
      case "order_rejected":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">Rejected</span>;
      case "menu_stock_toggled":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">Stock Toggle</span>;
      case "shift_opened":
      case "shift_closed":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">Cash Shift</span>;
      case "staff_added":
      case "staff_updated":
      case "staff_deactivated":
      case "staff_activated":
      case "staff_role_changed":
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-200">Staff Admin</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700 border border-gray-200">Action</span>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loading text="Loading staff directory..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-7 h-7 text-orange-600" />
            Staff & Team Permissions
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your restaurant roster, role assignments, and granular RBAC security.
            {planLimits.maxStaff && (
              <span className="font-semibold text-slate-700 ml-1">
                (Plan Quota: {staffList.length}/{planLimits.maxStaff} accounts used)
              </span>
            )}
          </p>
        </div>

        {isOwner && (
          <Button
            onClick={openAddModal}
            icon={<UserPlus className="w-4 h-4" />}
            className="shadow-sm"
          >
            Add Team Member
          </Button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab("directory")}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-bold text-sm transition-all ${
            activeTab === "directory"
              ? "border-orange-500 text-orange-600 bg-orange-50/50"
              : "border-transparent text-slate-600 hover:text-gray-800 hover:border-gray-300"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Team Directory</span>
          <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-xs font-semibold">
            {staffList.length}
          </span>
        </button>

        {canViewActivity && (
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`flex items-center gap-2 py-3 px-5 border-b-2 font-bold text-sm transition-all ${
              activeTab === "activity"
                ? "border-orange-500 text-orange-600 bg-orange-50/50"
                : "border-transparent text-slate-600 hover:text-gray-800 hover:border-gray-300"
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Staff Activity History</span>
            {!hasActivityFeature && (
              <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded font-extrabold uppercase">
                Growth+
              </span>
            )}
          </button>
        )}
      </div>

      {activeTab === "directory" ? (
        <>
          {/* Plan Limit Banner */}
      {!planLimits.canAddStaff(staffList.length) && (
        <UpgradePlanBanner
          featureName="Additional Staff Accounts"
          currentCount={staffList.length}
          maxLimit={planLimits.maxStaff}
          requiredPlan={planLimits.planSlug === "starter" ? "growth" : "enterprise"}
        />
      )}

      {error && <Alert type="error" message={error} onClose={() => setError(null)} />}
      {success && <Alert type="success" message={success} onClose={() => setSuccess(null)} />}

      {/* Permissions Matrix Reference Banner */}
      <Card className="bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50/50 border-orange-200/80">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 space-y-1">
            <span className="font-semibold text-slate-900">Database-Enforced RBAC Active:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-1">
              <div className="bg-white/80 p-2 rounded border border-orange-100">
                <span className="font-bold text-purple-700 block">Owner</span>
                Full control, void settled bills, manage staff & subscription.
              </div>
              <div className="bg-white/80 p-2 rounded border border-orange-100">
                <span className="font-bold text-blue-700 block">Manager</span>
                Menu edit, reports, discount, shifts. No staff or void settled bills.
              </div>
              <div className="bg-white/80 p-2 rounded border border-orange-100">
                <span className="font-bold text-emerald-700 block">Cashier</span>
                Confirm orders, settle bills (0% discount), cash shifts & Z-report.
              </div>
              <div className="bg-white/80 p-2 rounded border border-orange-100">
                <span className="font-bold text-amber-700 block">Kitchen</span>
                KDS live orders, item availability toggle. Zero financial access.
              </div>
              <div className="bg-white/80 p-2 rounded border border-orange-100">
                <span className="font-bold text-slate-700 block">Waiter</span>
                Confirm & view customer orders. No kitchen status or bill settlement.
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Staff Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              {staffList.map((member) => {
                const isCurrentUser = member.auth_user_id === user?.id;
                return (
                  <tr key={member.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-xs text-slate-700">
                          {member.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <span>{member.full_name}</span>
                          {isCurrentUser && (
                            <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-normal">
                              You
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${getRoleBadge(
                          member.role
                        )}`}
                      >
                        {member.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <div>{member.phone || "—"}</div>
                      <div className="text-slate-600">{member.email || "—"}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {member.is_active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                          <Ban className="w-3.5 h-3.5" />
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isOwner ? (
                        <div className="inline-flex items-center space-x-2">
                          <button
                            onClick={() => openEditModal(member)}
                            disabled={actionLoading || isCurrentUser}
                            className="p-1 text-slate-500 hover:text-blue-600 disabled:opacity-30 transition-colors"
                            title={isCurrentUser ? "Cannot edit own role" : "Edit Role"}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleResetPassword(member)}
                            disabled={actionLoading || member.role === "owner"}
                            className="p-1 text-slate-500 hover:text-purple-600 disabled:opacity-30 transition-colors"
                            title={
                              member.role === "owner"
                                ? "Cannot reset owner password"
                                : "Reset Temp Password"
                            }
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleStatus(member)}
                            disabled={actionLoading || isCurrentUser}
                            className={`p-1 disabled:opacity-30 transition-colors ${
                              member.is_active
                                ? "text-slate-500 hover:text-rose-600"
                                : "text-emerald-600 hover:text-emerald-700"
                            }`}
                            title={
                              isCurrentUser
                                ? "Cannot change own status"
                                : member.is_active
                                ? "Deactivate (Revoke Access)"
                                : "Reactivate Staff"
                            }
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmStaff(member)}
                            disabled={actionLoading || isCurrentUser || member.role === "owner"}
                            className="p-1 text-slate-500 hover:text-rose-600 disabled:opacity-30 transition-colors"
                            title={
                              member.role === "owner"
                                ? "Cannot delete restaurant owner"
                                : isCurrentUser
                                ? "Cannot delete yourself"
                                : "Delete Staff Member"
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">Read-only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      </>
      ) : (
        /* Team Activity History Tab Content */
        <div className="space-y-6">
          {!hasActivityFeature ? (
            <UpgradePlanBanner
              featureName="Staff Activity History"
              description="Role-wise staff activity tracking, order handling logs, and team audit history are available on Growth and Enterprise plans."
              requiredPlan="growth"
            />
          ) : (
            <>
              {/* Filter Controls Bar */}
              <Card>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Role Filter */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Filter by Role
                      </label>
                      <select
                        value={selectedRoleFilter}
                        onChange={(e) => setSelectedRoleFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-800 focus:outline-hidden focus:border-orange-500"
                      >
                        <option value="all">All Roles</option>
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="waiter">Waiter</option>
                        <option value="kitchen">Kitchen Chef</option>
                        <option value="cashier">Cashier</option>
                      </select>
                    </div>

                    {/* Staff Member Filter */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Filter by Staff Member
                      </label>
                      <select
                        value={selectedActorFilter}
                        onChange={(e) => setSelectedActorFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-800 focus:outline-hidden focus:border-orange-500"
                      >
                        <option value="all">All Team Members</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.auth_user_id || s.id}>
                            {s.full_name} ({s.role})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date Range Filter */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Date Range
                      </label>
                      <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
                        {(["today", "week", "month", "all"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setSelectedDateRange(r)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                              selectedDateRange === r
                                ? "bg-white text-orange-600 shadow-xs"
                                : "text-gray-600 hover:text-gray-900"
                            }`}
                          >
                            {r === "today" ? "Today" : r === "week" ? "7 Days" : r === "month" ? "30 Days" : "All"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="self-end lg:self-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={fetchTeamActivity}
                      loading={teamLogsLoading}
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Team Activity Feed Table */}
              <Card>
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
                  <div className="flex items-center space-x-2">
                    <Activity className="w-5 h-5 text-orange-600" />
                    <h3 className="font-bold text-gray-900 text-sm">
                      Activity Log Feed ({teamLogs.length} events recorded)
                    </h3>
                  </div>
                </div>

                {teamLogsLoading ? (
                  <div className="py-16 flex flex-col items-center justify-center text-slate-600 text-xs">
                    <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mb-2" />
                    <span>Loading team activity logs...</span>
                  </div>
                ) : teamLogs.length === 0 ? (
                  <div className="py-16 text-center text-slate-600 p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <Activity className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="text-xs font-semibold text-gray-600">No activity logs found</p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      Try adjusting the date range or filters above. When staff process orders, manage shifts, or update menu stock, their activities appear here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                          <th className="py-2.5 px-3">Actor</th>
                          <th className="py-2.5 px-3">Action</th>
                          <th className="py-2.5 px-3">Summary</th>
                          <th className="py-2.5 px-3">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {teamLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 px-3">
                              <div className="font-bold text-gray-900">{log.actor_name}</div>
                              <span className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-extrabold uppercase ${getRoleBadge(log.actor_role)}`}>
                                {log.actor_role}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              {getActivityActionBadge(log.action)}
                            </td>
                            <td className="py-3 px-3 font-medium text-gray-900">
                              {log.summary}
                            </td>
                            <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                              {formatDateTime(log.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStaff ? `Edit Staff Member: ${editingStaff.full_name}` : "Add New Staff Member"}
      >
        <form onSubmit={handleSaveStaff} className="space-y-4">
          <Input
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Rahim Ahmed"
            required
          />

          {!editingStaff && (
            <Input
              label="Email Address (Login Username)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rahim@restaurant.com"
              helperText="Staff member will use this email address to log in to AmarMenu"
              required
            />
          )}

          {!editingStaff && (
            <Input
              label="Login Password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters (e.g. staff123)"
              helperText="Owner sets the password directly so staff can log in immediately"
              required
              minLength={6}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-600 hover:text-slate-600 focus:outline-hidden transition-colors p-1"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
          )}

          <Input
            label="Phone Number (Optional)"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 017XXXXXXXX"
            helperText="11-digit Bangladeshi mobile number for internal contact"
          />

          <Select
            label="Role & Access Tier"
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value)}
            options={[
              { value: "manager", label: "Manager — Operations, reports & discounts" },
              { value: "cashier", label: "Cashier — Billing, cash shifts & orders" },
              { value: "kitchen", label: "Kitchen — KDS preparation & availability" },
              { value: "waiter", label: "Waiter — Table orders & status viewing" },
            ]}
          />

          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={actionLoading}>
              {editingStaff ? "Save Role Changes" : "Create Staff Account"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Staff Confirmation Modal */}
      {deleteConfirmStaff && (
        <Modal
          isOpen={!!deleteConfirmStaff}
          onClose={() => setDeleteConfirmStaff(null)}
          title="Delete Staff Member"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to permanently delete{" "}
              <strong>{deleteConfirmStaff.full_name}</strong> ({deleteConfirmStaff.role})?
            </p>
            <div className="text-xs text-rose-700 bg-rose-50 p-3 rounded-lg border border-rose-200">
              <strong>Warning:</strong> This will permanently delete their staff record and revoke their Supabase login account. This action cannot be undone.
            </div>
            <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteConfirmStaff(null)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                onClick={() => handleDeleteStaff(deleteConfirmStaff)}
                loading={actionLoading}
              >
                Delete Staff Member
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Temporary Password Display Modal */}
      {tempPasswordModal && (
        <Modal
          isOpen={tempPasswordModal.isOpen}
          onClose={() => setTempPasswordModal(null)}
          title="Staff Temporary Password"
        >
          <div className="space-y-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
              <p className="font-semibold">Share this one-time temporary password with {tempPasswordModal.name}:</p>
              <p className="text-xs text-amber-700 mt-1">
                They will be forced to choose their own secure password immediately upon first login.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Login Phone / Identifier
              </label>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-sm text-slate-800">
                {tempPasswordModal.phone || "—"}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Temporary Password
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 p-2.5 bg-slate-100 border border-slate-300 rounded font-mono text-lg font-bold text-purple-700 tracking-wider">
                  {tempPasswordModal.tempPassword}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyToClipboard(tempPasswordModal.tempPassword)}
                  icon={copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>

            <div className="pt-4 flex justify-end border-t border-slate-100">
              <Button onClick={() => setTempPasswordModal(null)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default StaffPage;
