import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  formatCurrency,
  getAllPlans,
  updatePlanStatus,
  type Plan,
  type PlanPricingRule,
} from "../../services/plans";
import { PlanDetailsModal } from "../../components/PlanDetailsModal";
import { AdminPlanModal } from "../../components/AdminPlanModal";

function formatLakhsWords(amount: number | string) {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) return "";

  if (value >= 10000000) {
    const cr = value / 10000000;
    return `${cr % 1 === 0 ? cr : cr.toFixed(2)} Crore${cr > 1 ? "s" : ""}`;
  }

  if (value >= 100000) {
    const lk = value / 100000;
    return `${lk % 1 === 0 ? lk : lk.toFixed(1)} Lakh${lk > 1 ? "s" : ""}`;
  }

  if (value >= 1000) {
    const k = value / 1000;
    return `${k % 1 === 0 ? k : k.toFixed(1)}k`;
  }

  return "";
}

function formatPlanTypeLabel(planType?: string) {
  const norm = (planType || "individual").trim().toLowerCase();
  if (norm === "family") return "Family Floater";
  if (norm === "senior" || norm === "senior_citizen") return "Senior Citizen";
  return norm.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const AdminPlans: React.FC = () => {
  const { token } = useAuth();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successToast, setSuccessToast] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const [previewPlan, setPreviewPlan] = useState<Plan | null>(null);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);

  const [updatingPlanId, setUpdatingPlanId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const loadPlans = useCallback(async () => {
    if (!token) return;

    try {
      setLoading(true);
      setError("");

      const data = await getAllPlans(token);
      setPlans(data);
    } catch (err) {
      console.error("Failed to load admin plans:", err);
      setError(
        err instanceof Error ? err.message : "Unable to load insurance plans."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    getAllPlans(token)
      .then((data) => {
        if (!cancelled) {
          setPlans(data);
          setError("");
        }
      })
      .catch((err) => {
        console.error("Failed to load admin plans:", err);
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load insurance plans."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const stats = useMemo(() => {
    const total = plans.length;
    const active = plans.filter((p) => p.is_active).length;
    const inactive = total - active;

    const monthlyRules = plans
      .filter((plan) => plan.is_active)
      .flatMap((plan) =>
        (plan.pricing_rules ?? []).filter(
          (rule) =>
            rule.is_active && rule.premium_frequency === "monthly"
        )
      );

    const avgPrem = monthlyRules.length
      ? Math.round(
          monthlyRules.reduce(
            (sum, rule) => sum + Number(rule.premium_amount || 0),
            0
          ) / monthlyRules.length
        )
      : 0;

    return { total, active, inactive, avgPrem };
  }, [plans]);

  const availablePlanTypes = useMemo(() => {
    const set = new Set<string>();
    plans.forEach((p) => {
      if (p.plan_type) set.add(p.plan_type.trim().toLowerCase());
    });
    return Array.from(set);
  }, [plans]);

  const filteredPlans = useMemo(() => {
    return plans.filter((plan) => {
      const q = searchQuery.toLowerCase().trim();

      const matchesSearch =
        q === "" ||
        plan.name.toLowerCase().includes(q) ||
        (plan.description && plan.description.toLowerCase().includes(q));

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && plan.is_active) ||
        (statusFilter === "inactive" && !plan.is_active);

      const matchesType =
        typeFilter === "all" ||
        plan.plan_type.trim().toLowerCase() === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [plans, searchQuery, statusFilter, typeFilter]);

  const totalPages = Math.ceil(filteredPlans.length / pageSize);

  const paginatedPlans = filteredPlans.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const getLowestRule = (plan: Plan, frequency: "monthly" | "annual") => {
    return [...(plan.pricing_rules ?? [])]
      .filter((rule) => rule.is_active && rule.premium_frequency === frequency)
      .sort((a, b) => Number(a.premium_amount) - Number(b.premium_amount))[0] ?? null;
  };

  const getHighestCoverageRule = (plan: Plan): PlanPricingRule | undefined =>
    [...(plan.pricing_rules ?? [])]
      .filter((rule) => rule.is_active)
      .sort(
        (a, b) => Number(b.coverage_amount) - Number(a.coverage_amount)
      )[0];

  const handleTogglePlanStatus = async (plan: Plan) => {
    if (!token || updatingPlanId) return;

    const newStatus = !plan.is_active;

    try {
      setUpdatingPlanId(plan.id);
      setError("");

      const response = await updatePlanStatus(
        token,
        plan.id,
        newStatus
      );

      setPlans((prev) =>
        prev.map((item) =>
          item.id === plan.id ? response.plan : item
        )
      );

      setSuccessToast(
        `"${plan.name}" ${newStatus ? "activated" : "deactivated"} successfully.`
      );

      setTimeout(() => setSuccessToast(""), 4000);
    } catch (err) {
      console.error("Failed to update plan status:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to update plan status."
      );
    } finally {
      setUpdatingPlanId(null);
    }
  };

  const handlePlanSaved = async (savedPlan: Plan, mode: "create" | "edit") => {
    setShowPlanModal(false);
    setEditingPlan(null);

    if (mode === "edit") {
      await loadPlans();
      setSuccessToast(`Plan "${savedPlan.name}" updated successfully.`);
    } else {
      setPlans((prev) => [savedPlan, ...prev]);
      setCurrentPage(1);
      setSuccessToast(`Plan "${savedPlan.name}" published successfully.`);
    }

    setTimeout(() => setSuccessToast(""), 4500);
  };

  return (
    <div className="main-content">
      {/* VIEW HEADER */}
      <div className="view-header">
        <div className="view-title-wrap">
          <span className="view-eyebrow">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "var(--accent-emerald)",
              }}
            />
            Plan Catalog Administration
          </span>

          <h1 className="view-title">Manage Insurance Plans</h1>

          <p className="view-description">
            Configure, publish, and monitor individual, family, and senior health insurance plans offered to policyholders.
          </p>
        </div>

        <div className="view-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={loadPlans}
            disabled={loading}
          >
            {loading ? "Syncing..." : "Refresh Plans"}
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setEditingPlan(null);
              setError("");
              setShowPlanModal(true);
            }}
          >
            + Create New Plan
          </button>
        </div>
      </div>

      {/* TOASTS */}
      {successToast && (
        <div className="toast-banner success">
          <span>✓ {successToast}</span>

          <button
            type="button"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
            }}
            onClick={() => setSuccessToast("")}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="toast-banner error">
          <span>⚠ {error}</span>

          <button
            type="button"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
            }}
            onClick={() => setError("")}
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI METRICS */}
      <div className="metrics-strip">
        <div className="metric-strip-card">
          <div className="metric-icon-box teal">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 21V9" />
            </svg>
          </div>

          <div className="metric-strip-info">
            <span className="metric-strip-label">Total Plans</span>
            <span className="metric-strip-value">{stats.total}</span>
            <span className="metric-strip-sub">Configured in database</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box emerald">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>

          <div className="metric-strip-info">
            <span className="metric-strip-label">Active in Catalog</span>
            <span className="metric-strip-value" style={{ color: "var(--accent-emerald)" }}>
              {stats.active}
            </span>
            <span className="metric-strip-sub">Live for customer purchase</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>

          <div className="metric-strip-info">
            <span className="metric-strip-label">Avg. Monthly Premium</span>
            <span className="metric-strip-value">
              {stats.avgPrem ? formatCurrency(stats.avgPrem) : "—"}
            </span>
            <span className="metric-strip-sub">
              Across configured active monthly rules
            </span>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH */}
      <div className="admin-plans-toolbar">
        <div className="admin-plans-search">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: "var(--text-muted)" }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>

          <input
            type="text"
            className="admin-search-input"
            placeholder="Search plans by name or description..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />

          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery("")}
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="admin-plans-filter-group">
          {availablePlanTypes.length > 1 && (
            <select
              className="explorer-sort-select"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by plan type"
            >
              <option value="all">All Categories</option>
              {availablePlanTypes.map((t) => (
                <option key={t} value={t}>
                  {formatPlanTypeLabel(t)}
                </option>
              ))}
            </select>
          )}

          <div
            className="admin-status-filters"
            role="group"
            aria-label="Filter by status"
          >
            <button
              type="button"
              className={`admin-filter-pill ${statusFilter === "all" ? "active" : ""}`}
              onClick={() => {
                setStatusFilter("all");
                setCurrentPage(1);
              }}
            >
              All ({plans.length})
            </button>

            <button
              type="button"
              className={`admin-filter-pill ${statusFilter === "active" ? "active" : ""}`}
              onClick={() => {
                setStatusFilter("active");
                setCurrentPage(1);
              }}
            >
              Active ({stats.active})
            </button>

            <button
              type="button"
              className={`admin-filter-pill ${statusFilter === "inactive" ? "active" : ""}`}
              onClick={() => {
                setStatusFilter("inactive");
                setCurrentPage(1);
              }}
            >
              Inactive ({stats.inactive})
            </button>
          </div>
        </div>
      </div>

      {/* PLANS TABLE */}
      <div className="content-card">
        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Plan Name &amp; Overview</th>
                <th>Starting Premium</th>
                <th>Sum Insured</th>
                <th>Duration</th>
                <th>Catalog Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="table-empty-state">
                      Loading insurance plans...
                    </div>
                  </td>
                </tr>
              ) : paginatedPlans.length > 0 ? (
                paginatedPlans.map((plan) => {
                  const monthlyRule = getLowestRule(plan, "monthly");
                  const annualRule = getLowestRule(plan, "annual");
                  const coverageRule = getHighestCoverageRule(plan);

                  return (
                    <tr key={plan.id}>
                      <td style={{ maxWidth: "340px" }}>
                        <div className="admin-plan-overview-cell">
                          <div className="admin-plan-title-row">
                            <strong className="admin-plan-name">{plan.name}</strong>
                            <span className="admin-plan-type-pill">
                              {formatPlanTypeLabel(plan.plan_type)}
                            </span>
                          </div>

                          <span className="admin-plan-desc">
                            {plan.description ||
                              `Healthcare coverage designed for ${formatPlanTypeLabel(plan.plan_type).toLowerCase()} policyholders.`}
                          </span>

                          <span className="admin-plan-meta">
                            Ages {plan.min_entry_age}–{plan.max_entry_age} yrs ·{" "}
                            {(plan.pricing_rules ?? []).length} pricing tier(s) ·{" "}
                            {(plan.benefits ?? []).length} benefit(s)
                          </span>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span
                            style={{
                              fontWeight: 800,
                              color: "var(--primary-700)",
                              fontSize: "0.96rem",
                            }}
                          >
                            {monthlyRule
                              ? formatCurrency(monthlyRule.premium_amount)
                              : annualRule
                                ? formatCurrency(annualRule.premium_amount)
                                : "Not configured"}
                          </span>

                          {monthlyRule && (
                            <span style={{ fontSize: "0.72rem", color: "var(--text-light)" }}>
                              / month
                            </span>
                          )}
                          {!monthlyRule && annualRule && (
                            <span style={{ fontSize: "0.72rem", color: "var(--text-light)" }}>
                              / year
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ display: "flex", flexDirection: "column" }}>
                          <span
                            style={{
                              fontWeight: 800,
                              color: "var(--accent-emerald)",
                              fontSize: "0.96rem",
                            }}
                          >
                            {coverageRule
                              ? formatCurrency(coverageRule.coverage_amount)
                              : "—"}
                          </span>

                          {coverageRule && (
                            <span style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                              {formatLakhsWords(coverageRule.coverage_amount)} cover limit
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className="duration-chip">
                          {plan.duration_months} Months
                        </span>
                      </td>

                      <td>
                        <span
                          className={`status-pill ${plan.is_active ? "active" : ""}`}
                          style={{ minWidth: "72px", textAlign: "center" }}
                        >
                          {plan.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: "8px",
                          }}
                        >
                          <button
                            type="button"
                            className="plan-preview-btn"
                            onClick={() => setPreviewPlan(plan)}
                            title="Preview plan"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            <span>Preview</span>
                          </button>

                          <button
                            type="button"
                            className="plan-preview-btn"
                            onClick={() => {
                              setEditingPlan(plan);
                              setError("");
                              setShowPlanModal(true);
                            }}
                            title="Edit plan"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={plan.is_active}
                            aria-label={`${plan.is_active ? "Deactivate" : "Activate"} ${plan.name}`}
                            disabled={updatingPlanId !== null}
                            onClick={() => handleTogglePlanStatus(plan)}
                            title={
                              plan.is_active
                                ? "Click to deactivate plan"
                                : "Click to activate plan"
                            }
                            className={`plan-toggle-switch ${plan.is_active ? "active" : ""}`}
                          >
                            <span className="plan-toggle-handle" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="table-empty-state">
                      {searchQuery || statusFilter !== "all" || typeFilter !== "all"
                        ? "No plans match your current search or filter criteria."
                        : "No insurance plans created yet. Click '+ Create New Plan' to publish your first plan."}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className="table-footer">
          <span>
            Showing{" "}
            <strong>
              {filteredPlans.length === 0
                ? 0
                : (currentPage - 1) * pageSize + 1}
              {"–"}
              {Math.min(currentPage * pageSize, filteredPlans.length)}
            </strong>{" "}
            of <strong>{filteredPlans.length}</strong>{" "}
            {filteredPlans.length !== plans.length &&
              `(filtered from ${plans.length})`}{" "}
            plans
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              className="secondary-btn"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              Previous
            </button>

            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Page {currentPage} of {Math.max(totalPages, 1)}
            </span>

            <button
              type="button"
              className="secondary-btn"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT PLAN BUILDER MODAL */}
      {showPlanModal && (
        <AdminPlanModal
          key={editingPlan?.id ?? "new-plan"}
          editingPlan={editingPlan}
          token={token}
          onClose={() => {
            setShowPlanModal(false);
            setEditingPlan(null);
          }}
          onSaved={handlePlanSaved}
        />
      )}

      {/* PLAN PREVIEW */}
      <PlanDetailsModal
        plan={previewPlan}
        onClose={() => setPreviewPlan(null)}
      />
    </div>
  );
};
