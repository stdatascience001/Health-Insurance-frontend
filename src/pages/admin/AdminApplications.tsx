import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getAllApplications,
  reviewApplication,
  type InsuranceApplication,
} from "../../services/application";
import { getAllPolicies, type Policy } from "../../services/policies";

function formatCurrency(amount: number | string) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export const AdminApplications: React.FC = () => {
  const { token } = useAuth();

  const [activeTab, setActiveTab] = useState<"applications" | "policies">("applications");
  const [applications, setApplications] = useState<InsuranceApplication[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");

  // Modals state
  const [inspectingApp, setInspectingApp] = useState<InsuranceApplication | null>(null);
  const [approvingApp, setApprovingApp] = useState<InsuranceApplication | null>(null);
  const [rejectingApp, setRejectingApp] = useState<InsuranceApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState(false);

  //Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalApplications, setTotalApplications] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const pageSize = 5;

  // Pop-up Toast messages
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  const loadData = useCallback(async (page: number) => {
    if (!token) return;

    try {
      setLoading(true);

      const [appsData, policiesData] = await Promise.all([
        getAllApplications(token, page, pageSize).catch((err) => {
          console.error("Failed to load applications:", err);
          return null;
        }),
        getAllPolicies(token).catch((err) => {
          console.error("Failed to load policies:", err);
          return [] as Policy[];
        }),
      ]);

      if (appsData) {
        setApplications(appsData.items);
        setTotalApplications(appsData.total);
        setTotalPages(appsData.total_pages);
      }

      setPolicies(policiesData);
    } catch (err) {
      console.error("Error loading data:", err);
      showToast("Failed to fetch applications and policies", "error");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData(currentPage);
  }, [loadData, currentPage]);

  // Handle Application Approval
  const handleApprove = async () => {
    if (!token || !approvingApp) return;

    try {
      setProcessing(true);
      await reviewApplication(token, approvingApp.id, {
        status: "approved",
      });

      showToast(`Application for ${approvingApp.plan_name} approved successfully! Policy has been issued.`);
      setApprovingApp(null);
      await loadData(currentPage);
    } catch (err) {
      console.error("Approval error:", err);
      showToast(err instanceof Error ? err.message : "Failed to approve application.", "error");
    } finally {
      setProcessing(false);
    }
  };

  // Handle Application Rejection
  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !rejectingApp) return;

    if (!rejectionReason.trim()) {
      showToast("Please provide a reason for rejection.", "error");
      return;
    }

    try {
      setProcessing(true);
      await reviewApplication(token, rejectingApp.id, {
        status: "rejected",
        rejection_reason: rejectionReason.trim(),
      });

      showToast(`Application has been rejected.`, "success");
      setRejectingApp(null);
      setRejectionReason("");
      await loadData(currentPage);
    } catch (err) {
      console.error("Rejection error:", err);
      showToast(err instanceof Error ? err.message : "Failed to reject application.", "error");
    } finally {
      setProcessing(false);
    }
  };

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchesStatus =
        statusFilter === "All" || app.status.toLowerCase() === statusFilter.toLowerCase();
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        app.plan_name.toLowerCase().includes(q) ||
        (app.customer_name && app.customer_name.toLowerCase().includes(q)) ||
        (app.customer_email && app.customer_email.toLowerCase().includes(q)) ||
        app.nominee_name.toLowerCase().includes(q);

      return matchesStatus && matchesSearch;
    });
  }, [applications, statusFilter, searchTerm]);

  // Filtered policies
  const filteredPolicies = useMemo(() => {
    return policies.filter((p) => {
      const q = searchTerm.toLowerCase();
      return (
        !q ||
        p.policy_number.toLowerCase().includes(q) ||
        p.plan_name.toLowerCase().includes(q) ||
        (p.customer_name && p.customer_name.toLowerCase().includes(q)) ||
        (p.customer_email && p.customer_email.toLowerCase().includes(q))
      );
    });
  }, [policies, searchTerm]);

  const pendingCount = applications.filter((a) => a.status === "pending").length;


  return (
    <div className="main-content">
      {/* HEADER */}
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
            Underwriting & Operations
          </span>
          <h1 className="view-title">Applications & Policies</h1>
          <p className="view-description">
            Review submitted insurance applications, verify medical disclosures, issue coverage, and inspect active policies.
          </p>
        </div>

        <div className="view-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={() => loadData(currentPage)}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh Data"}
          </button>
        </div>
      </div>

      {/* POP-UP TOAST */}
      {toastMessage && (
        <div className={`toast-banner ${toastMessage.type}`}>
          <span>
            {toastMessage.type === "success" ? "✓" : "⚠"} {toastMessage.text}
          </span>
          <button
            type="button"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
            }}
            onClick={() => setToastMessage(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* TABS */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          marginBottom: "1.5rem",
          borderBottom: "1px solid var(--border-light)",
          paddingBottom: "10px",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("applications")}
          style={{
            padding: "8px 16px",
            borderRadius: "var(--radius-md)",
            border: "none",
            cursor: "pointer",
            fontWeight: 700,
            fontSize: "0.9rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background:
              activeTab === "applications"
                ? "var(--primary-700)"
                : "transparent",
            color:
              activeTab === "applications"
                ? "#ffffff"
                : "var(--text-muted)",
          }}
        >
          <span>Insurance Applications</span>

          {pendingCount > 0 && (
            <span
              style={{
                background:
                  activeTab === "applications"
                    ? "#ffffff"
                    : "var(--accent-amber)",
                color:
                  activeTab === "applications"
                    ? "var(--primary-800)"
                    : "#ffffff",
                padding: "2px 7px",
                borderRadius: "10px",
                fontSize: "0.72rem",
                fontWeight: 800,
              }}
            >
              {pendingCount} Pending on this page
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("policies")}
          style={{
            padding: "8px 16px",
            borderRadius: "var(--radius-md)",
            border: "none",
            cursor: "pointer",
            fontWeight: 700,
            fontSize: "0.9rem",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background:
              activeTab === "policies"
                ? "var(--primary-700)"
                : "transparent",
            color:
              activeTab === "policies"
                ? "#ffffff"
                : "var(--text-muted)",
          }}
        >
          <span>Issued Policies</span>
          <span
            style={{
              background:
                activeTab === "policies"
                  ? "rgba(255,255,255,0.25)"
                  : "var(--bg-subtle)",
              color:
                activeTab === "policies"
                  ? "#ffffff"
                  : "var(--text-main)",
              padding: "2px 7px",
              borderRadius: "10px",
              fontSize: "0.72rem",
              fontWeight: 800,
            }}
          >
            {policies.length}
          </span>
        </button>
      </div>

      {/* TAB 1: APPLICATIONS */}
      {activeTab === "applications" && (
        <div className="content-card" style={{ padding: "1.75rem" }}>
          {/* SEARCH & FILTERS */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "1.5rem",
            }}
          >
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <div className="search-box">
                <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search applicant or plan..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ width: "260px" }}
                />
              </div>

              <div style={{ display: "flex", gap: "6px" }}>
                {["All", "Pending", "Approved", "Rejected"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--border-light)",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      background:
                        statusFilter === st
                          ? "var(--primary-700)"
                          : "#ffffff",
                      color:
                        statusFilter === st
                          ? "#ffffff"
                          : "var(--text-main)",
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Showing {filteredApplications.length} matching applications on this page
              ({totalApplications} total)
            </span>
          </div>

          {loading ? (
            <p style={{ color: "var(--text-muted)" }}>
              Loading applications...
            </p>
          ) : filteredApplications.length === 0 ? (
            <div
              style={{
                padding: "2.5rem",
                textAlign: "center",
                color: "var(--text-muted)",
              }}
            >
              <p>No insurance applications match your filters.</p>
            </div>
          ) : (
            <div className="table-responsive" style={{ maxHeight: "600px", overflowY: "auto", width: "100%" }}>
              <table className="custom-table" style={{ borderCollapse: "separate", borderSpacing: "0", width: "100%" }}>
                <thead style={{ position: "sticky", top: 0, zIndex: 10, background: "#ffffff" }}>
                  <tr>
                    <th style={{ padding: "12px 16px" }}>Applicant / Customer</th>
                    <th style={{ padding: "12px 16px" }}>Plan</th>
                    <th style={{ padding: "12px 16px" }}>Monthly Premium</th>
                    <th style={{ padding: "12px 16px" }}>Coverage</th>
                    <th style={{ padding: "12px 16px" }}>DOB / Gender</th>
                    <th style={{ padding: "12px 16px" }}>Nominee</th>
                    <th style={{ padding: "12px 16px" }}>Submitted On</th>
                    <th style={{ padding: "12px 16px" }}>Status</th>
                    <th style={{ padding: "12px 16px", textAlign: "center" }}>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredApplications.map((app) => (
                    <tr key={app.id}>
                      <td style={{ padding: "12px 16px" }}>
                        <strong
                          style={{
                            color: "var(--text-main)",
                            display: "block",
                          }}
                        >
                          {app.customer_name || "Customer"}
                        </strong>
                        <span
                          style={{
                            fontSize: "0.78rem",
                            color: "var(--text-muted)",
                          }}
                        >
                          {app.customer_email || app.customer_id}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <strong style={{ color: "var(--text-main)" }}>
                          {app.plan_name}
                        </strong>
                      </td>

                      <td style={{ padding: "12px 16px" }}>{formatCurrency(app.premium_amount)}</td>

                      <td style={{ padding: "12px 16px" }}>
                        <span
                          style={{
                            color: "var(--accent-emerald)",
                            fontWeight: 700,
                          }}
                        >
                          {formatCurrency(app.coverage_amount)}
                        </span>
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ fontSize: "0.85rem" }}>
                          <div style={{ color: "var(--text-main)" }}>{app.date_of_birth}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "capitalize" }}>
                            {app.gender}
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ fontSize: "0.85rem" }}>
                          <div style={{ color: "var(--text-main)", fontWeight: 600 }}>{app.nominee_name}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{app.nominee_relationship}</div>
                        </div>
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        {app.created_at
                          ? new Date(app.created_at).toLocaleDateString()
                          : "—"}
                      </td>

                      <td style={{ padding: "12px 16px" }}>
                        {app.status === "pending" && (
                          <span
                            style={{
                              background: "#fef3c7",
                              color: "#92400e",
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              border: "1px solid #fde68a",
                            }}
                          >
                            Pending
                          </span>
                        )}

                        {app.status === "approved" && (
                          <span
                            style={{
                              background: "#f0fdf4",
                              color: "#15803d",
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontWeight: 700,
                              fontSize: "0.75rem",
                              border: "1px solid #bbf7d0",
                            }}
                          >
                            Approved
                          </span>
                        )}

                        {app.status === "rejected" && (
                          <div>
                            <span
                              style={{
                                background: "#fef2f2",
                                color: "#b91c1c",
                                padding: "3px 10px",
                                borderRadius: "12px",
                                fontWeight: 700,
                                fontSize: "0.75rem",
                                border: "1px solid #fecaca",
                              }}
                            >
                              Rejected
                            </span>
                          </div>
                        )}
                      </td>

                      <td style={{ padding: "12px 16px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="secondary-btn"
                            style={{
                              padding: "4px 9px",
                              fontSize: "0.78rem",
                            }}
                            onClick={() => setInspectingApp(app)}
                          >
                            Details
                          </button>

                          {app.status === "pending" && (
                            <>
                              <button
                                type="button"
                                className="primary-btn"
                                style={{
                                  padding: "4px 10px",
                                  fontSize: "0.78rem",
                                  background: "#059669",
                                  borderColor: "#059669",
                                }}
                                onClick={() => setApprovingApp(app)}
                              >
                                Approve
                              </button>

                              <button
                                type="button"
                                className="secondary-btn"
                                style={{
                                  padding: "4px 9px",
                                  fontSize: "0.78rem",
                                  color: "#dc2626",
                                  borderColor: "#fecaca",
                                }}
                                onClick={() => {
                                  setRejectingApp(app);
                                  setRejectionReason("");
                                }}
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PAGINATION */}
          {!loading && totalApplications > 0 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "1.5rem",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "0.85rem",
                  color: "var(--text-muted)",
                }}
              >
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, totalApplications)}
                {" "}of {totalApplications} applications
              </span>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={currentPage === 1}
                  onClick={() =>
                    setCurrentPage((prev) => prev - 1)
                  }
                >
                  Previous
                </button>

                <span>
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setCurrentPage((prev) => prev + 1)
                  }
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: POLICIES */}
      {activeTab === "policies" && (
        <div className="content-card" style={{ padding: "1.75rem" }}>
          {/* SEARCH */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "1.5rem",
            }}
          >
            <div className="search-box">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                className="form-input"
                placeholder="Search policy number, customer, plan..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ width: "320px" }}
              />
            </div>
            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Total Issued: {filteredPolicies.length}
            </span>
          </div>

          {loading ? (
            <p style={{ color: "var(--text-muted)" }}>Loading policies...</p>
          ) : filteredPolicies.length === 0 ? (
            <div
              style={{
                padding: "2.5rem",
                textAlign: "center",
                color: "var(--text-muted)",
              }}
            >
              <p>No active policies found.</p>
            </div>
          ) : (
            <div className="table-responsive" style={{ maxHeight: "600px", overflowY: "auto", width: "100%" }}>
              <table className="custom-table" style={{ borderCollapse: "separate", borderSpacing: "0", width: "100%" }}>
                <thead style={{ position: "sticky", top: 0, zIndex: 10, background: "#ffffff" }}>
                  <tr>
                    <th style={{ padding: "12px 16px" }}>Policy Number</th>
                    <th style={{ padding: "12px 16px" }}>Customer</th>
                    <th style={{ padding: "12px 16px" }}>Plan Name</th>
                    <th style={{ padding: "12px 16px" }}>Coverage Limit</th>
                    <th style={{ padding: "12px 16px" }}>Monthly Premium</th>
                    <th style={{ padding: "12px 16px" }}>Term Dates</th>
                    <th style={{ padding: "12px 16px" }}>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPolicies.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <span className="id-badge" style={{ fontWeight: 700 }}>
                          {p.policy_number}
                        </span>
                      </td>

                      <td>
                        <strong
                          style={{
                            color: "var(--text-main)",
                            display: "block",
                          }}
                        >
                          {p.customer_name || "Customer"}
                        </strong>
                        <span
                          style={{
                            fontSize: "0.78rem",
                            color: "var(--text-muted)",
                          }}
                        >
                          {p.customer_email || p.customer_id}
                        </span>
                      </td>

                      <td>{p.plan_name}</td>

                      <td>
                        <span
                          style={{
                            color: "var(--accent-emerald)",
                            fontWeight: 700,
                          }}
                        >
                          {formatCurrency(p.coverage_amount)}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontSize: "0.85rem" }}>
                          <div>
                            <span style={{ color: "var(--text-muted)" }}>Primary: </span>
                            <strong>{formatCurrency(p.primary_premium)}</strong>
                          </div>
                          {p.child_dependent && (
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Child: </span>
                              <strong>{formatCurrency(p.child_premium)}</strong>
                            </div>
                          )}
                          {p.disease_premium && Number(p.disease_premium) > 0 && (
                            <div>
                              <span style={{ color: "var(--text-muted)" }}>Disease: </span>
                              <strong>{formatCurrency(p.disease_premium)}</strong>
                            </div>
                          )}
                          <div
                            style={{
                              marginTop: "4px",
                              paddingTop: "4px",
                              borderTop: "1px solid var(--border-light)",
                            }}
                          >
                            <span style={{ color: "var(--text-muted)" }}>Total: </span>
                            <strong style={{ color: "var(--accent-emerald)" }}>
                              {formatCurrency(p.premium_amount)}
                            </strong>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span style={{ fontSize: "0.82rem" }}>
                          {new Date(p.start_date).toLocaleDateString()} –{" "}
                          {new Date(p.end_date).toLocaleDateString()}
                        </span>
                      </td>

                      <td>
                        <span
                          style={{
                            background: "#f0fdf4",
                            color: "#15803d",
                            padding: "3px 10px",
                            borderRadius: "12px",
                            fontWeight: 700,
                            fontSize: "0.75rem",
                            border: "1px solid #bbf7d0",
                          }}
                        >
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* POP-UP MODAL: DETAILS */}
      {inspectingApp && (
        <div
          className="modal-backdrop"
          onClick={() => setInspectingApp(null)}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "700px" }}
          >
            <div className="modal-header-banner">
              <div className="modal-header-top">
                <span className="modal-badge">
                  Application Specification
                </span>
                <button
                  className="modal-close-btn"
                  onClick={() => setInspectingApp(null)}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <h2 className="modal-title">{inspectingApp.plan_name}</h2>
              <p className="modal-subtitle">
                Applicant: {inspectingApp.customer_name || inspectingApp.customer_id}
              </p>
            </div>

            <div
              style={{
                padding: "1.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              {/* Premium Breakdown - Horizontal */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(5, 1fr)",
                  gap: "1rem",
                  padding: "1rem",
                  background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Primary</span>
                  <span style={{ fontSize: "1rem", fontWeight: 700, color: "#1e293b" }}>
                    {formatCurrency(inspectingApp.primary_premium)}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Child</span>
                  <span style={{ fontSize: "1rem", fontWeight: 700, color: "#1e293b" }}>
                    {formatCurrency(inspectingApp.child_premium)}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Disease</span>
                  <span style={{ fontSize: "1rem", fontWeight: 700, color: "#d97706" }}>
                    {inspectingApp.disease_premium && Number(inspectingApp.disease_premium) > 0
                      ? formatCurrency(inspectingApp.disease_premium)
                      : "—"}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Total</span>
                  <span style={{ fontSize: "1rem", fontWeight: 700, color: "#059669" }}>
                    {formatCurrency(inspectingApp.premium_amount)}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Coverage</span>
                  <span style={{ fontSize: "1rem", fontWeight: 700, color: "#1e293b" }}>
                    {formatCurrency(inspectingApp.coverage_amount)}
                  </span>
                </div>
              </div>

              {/* Declared Diseases */}
              {inspectingApp.diseases && inspectingApp.diseases.length > 0 && (
                <div
                  style={{
                    padding: "1rem",
                    background: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
                    borderRadius: "8px",
                    border: "1px solid #fde68a",
                  }}
                >
                  <span style={{ fontSize: "0.7rem", color: "#92400e", display: "block", marginBottom: "8px", fontWeight: 700 }}>
                    Declared Pre-existing Conditions ({inspectingApp.diseases.length})
                  </span>

                  {/* Configured Diseases */}
                  {inspectingApp.diseases.filter(d => !d.is_other_disease).length > 0 && (
                    <div style={{ marginBottom: "12px" }}>
                      <span style={{ fontSize: "0.7rem", color: "#92400e", display: "block", marginBottom: "6px", fontWeight: 600 }}>
                        From Master List ({inspectingApp.diseases.filter(d => !d.is_other_disease).length})
                      </span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {inspectingApp.diseases.filter(d => !d.is_other_disease).map((disease) => (
                          <span
                            key={disease.id}
                            style={{
                              background: "#ffffff",
                              color: "#92400e",
                              padding: "4px 10px",
                              borderRadius: "12px",
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              border: "1px solid #fde68a",
                            }}
                          >
                            {disease.name} – {disease.waiting_period_months} Months
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Child Dependent - Horizontal */}
              {inspectingApp.child_dependent && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: "1rem",
                    padding: "1rem",
                    background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                    borderRadius: "8px",
                    border: "1px solid #bbf7d0",
                  }}
                >
                  <div>
                    <span style={{ fontSize: "0.7rem", color: "#15803d", display: "block" }}>Child Name</span>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b" }}>
                      {inspectingApp.child_dependent.full_name}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: "0.7rem", color: "#15803d", display: "block" }}>DOB</span>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b" }}>
                      {inspectingApp.child_dependent.date_of_birth}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: "0.7rem", color: "#15803d", display: "block" }}>Gender</span>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b", textTransform: "capitalize" }}>
                      {inspectingApp.child_dependent.gender}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: "0.7rem", color: "#15803d", display: "block" }}>Category</span>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b", textTransform: "capitalize" }}>
                      {inspectingApp.child_dependent.inclusion_category.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              )}

              {/* Relationship Details - Horizontal */}

              {/* Family Members */}
              {inspectingApp.family_members &&
                inspectingApp.family_members.length > 0 && (
                  <div
                    style={{
                      padding: "1rem",
                      background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
                      borderRadius: "8px",
                      border: "1px solid #bfdbfe",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.8rem",
                        color: "#1e40af",
                        display: "block",
                        marginBottom: "12px",
                        fontWeight: 700,
                      }}
                    >
                      Included Family Members ({inspectingApp.family_members.length})
                    </span>

                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {inspectingApp.family_members.map((member, index) => (
                        <div
                          key={member.id || index}
                          style={{
                            padding: "12px",
                            background: "#ffffff",
                            border: "1px solid #bfdbfe",
                            borderRadius: "8px",
                          }}
                        >
                          {/* Member Details */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(4, 1fr)",
                              gap: "10px",
                              marginBottom: "12px",
                            }}
                          >
                            <div>
                              <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                                Name
                              </span>
                              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1e293b" }}>
                                {member.full_name}
                              </span>
                            </div>

                            <div>
                              <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                                Relationship
                              </span>
                              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1e293b", textTransform: "capitalize" }}>
                                {member.relationship_type}
                              </span>
                            </div>

                            <div>
                              <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                                Date of Birth
                              </span>
                              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1e293b" }}>
                                {member.date_of_birth}
                              </span>
                            </div>

                            <div>
                              <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>
                                Gender
                              </span>
                              <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1e293b", textTransform: "capitalize" }}>
                                {member.gender}
                              </span>
                            </div>
                          </div>

                          {/* Member Diseases */}
                          {member.diseases && member.diseases.length > 0 ? (
                            <div
                              style={{
                                borderTop: "1px solid #e2e8f0",
                                paddingTop: "10px",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  color: "#92400e",
                                  display: "block",
                                  marginBottom: "8px",
                                  fontWeight: 700,
                                }}
                              >
                                Declared Diseases ({member.diseases.length})
                              </span>

                              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                                {member.diseases.map((disease, diseaseIndex) => (
                                  <span
                                    key={disease.id || `disease-${diseaseIndex}`}
                                    style={{
                                      background: disease.is_other_disease ? "#fef3c7" : "#fffbeb",
                                      color: "#92400e",
                                      padding: "5px 10px",
                                      borderRadius: "12px",
                                      fontSize: "0.78rem",
                                      fontWeight: 600,
                                      border: "1px solid #fde68a",
                                    }}
                                  >
                                    {disease.is_other_disease
                                      ? disease.other_disease_description || disease.name
                                      : disease.name}
                                    {" – "}
                                    {disease.waiting_period_months} Months
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                              No diseases declared.
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Applicant Details - Horizontal */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: "1rem",
                  padding: "1rem",
                  background: "#ffffff",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>DOB</span>
                  <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b" }}>
                    {inspectingApp.date_of_birth}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Gender</span>
                  <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b", textTransform: "capitalize" }}>
                    {inspectingApp.gender}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Status</span>
                  <span
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "4px",
                      textTransform: "capitalize",
                      color:
                        inspectingApp.status === "approved"
                          ? "#059669"
                          : inspectingApp.status === "rejected"
                            ? "#dc2626"
                            : inspectingApp.status === "pending"
                              ? "#d97706"
                              : "#64748b",
                      background:
                        inspectingApp.status === "approved"
                          ? "#dcfce7"
                          : inspectingApp.status === "rejected"
                            ? "#fee2e2"
                            : inspectingApp.status === "pending"
                              ? "#fef3c7"
                              : "#f1f5f9",
                    }}
                  >
                    {inspectingApp.status}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block" }}>Nominee</span>
                  <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b" }}>
                    {inspectingApp.nominee_name}
                  </span>
                </div>
              </div>

              {/* Address & Medical - Horizontal */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "1rem",
                }}
              >
                <div
                  style={{
                    padding: "1rem",
                    background: "#ffffff",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block", marginBottom: "4px" }}>Address</span>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#334155", lineHeight: "1.4" }}>
                    {inspectingApp.address}
                  </p>
                </div>
                <div
                  style={{
                    padding: "1rem",
                    background: "#ffffff",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ fontSize: "0.7rem", color: "#64748b", display: "block", marginBottom: "4px" }}>Medical History</span>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#334155", lineHeight: "1.4" }}>
                    {inspectingApp.medical_history || "None stated"}
                  </p>
                </div>
              </div>

              {/* Rejection Reason */}
              {inspectingApp.rejection_reason && (
                <div
                  style={{
                    padding: "1rem",
                    background: "linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)",
                    border: "1px solid #fecaca",
                    borderRadius: "8px",
                  }}
                >
                  <span style={{ fontSize: "0.7rem", color: "#991b1b", display: "block", marginBottom: "4px" }}>Rejection Reason</span>
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#7f1d1d", lineHeight: "1.4" }}>
                    {inspectingApp.rejection_reason}
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                marginTop: "0.5rem",
                padding: "0 1.5rem 1.5rem",
              }}
            >
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setInspectingApp(null)}
              >
                Close
              </button>

              {inspectingApp.status === "pending" && (
                <>
                  <button
                    type="button"
                    className="primary-btn"
                    style={{
                      background: "#059669",
                      borderColor: "#059669",
                    }}
                    onClick={() => {
                      const app = inspectingApp;
                      setInspectingApp(null);
                      setApprovingApp(app);
                    }}
                  >
                    Approve & Issue Policy
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    style={{
                      color: "#dc2626",
                      borderColor: "#fecaca",
                    }}
                    onClick={() => {
                      const app = inspectingApp;
                      setInspectingApp(null);
                      setRejectingApp(app);
                      setRejectionReason("");
                    }}
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL: APPROVE CONFIRMATION */}
      {approvingApp && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: "460px" }}>
            <div
              className="modal-header-banner"
              style={{
                background: "linear-gradient(135deg, #065f46 0%, #059669 100%)",
                textAlign: "center",
                padding: "1.75rem 1.5rem",
              }}
            >
              <div
                style={{
                  width: "50px",
                  height: "50px",
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 10px",
                  fontSize: "24px",
                  color: "#ffffff",
                }}
              >
                ✓
              </div>

              <h2 className="modal-title" style={{ fontSize: "1.3rem" }}>
                Approve Application?
              </h2>
              <p className="modal-subtitle" style={{ color: "#d1fae5" }}>
                This will automatically issue an active policy to the customer.
              </p>
            </div>

            <div
              style={{
                padding: "1.5rem 1.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              <div
                style={{
                  background: "var(--bg-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "1rem",
                  fontSize: "0.85rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Applicant:</span>
                  <strong>
                    {approvingApp.customer_name || approvingApp.customer_id}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Plan:</span>
                  <strong>{approvingApp.plan_name}</strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Coverage:</span>
                  <strong style={{ color: "var(--accent-emerald)" }}>
                    {formatCurrency(approvingApp.coverage_amount)}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    Monthly Premium:
                  </span>
                  <strong>
                    {formatCurrency(approvingApp.premium_amount)}
                  </strong>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  justifyContent: "flex-end",
                  marginTop: "0.5rem",
                }}
              >
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setApprovingApp(null)}
                  disabled={processing}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="primary-btn"
                  style={{
                    background: "#059669",
                    borderColor: "#059669",
                  }}
                  onClick={handleApprove}
                  disabled={processing}
                >
                  {processing ? "Issuing Policy..." : "Confirm & Issue Policy"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL: REJECT APPLICATION */}
      {rejectingApp && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: "460px" }}>
            <div
              className="modal-header-banner"
              style={{
                background: "linear-gradient(135deg, #991b1b 0%, #dc2626 100%)",
              }}
            >
              <div className="modal-header-top">
                <span className="modal-badge">Application Review</span>
                <button
                  className="modal-close-btn"
                  onClick={() => setRejectingApp(null)}
                >
                  ✕
                </button>
              </div>

              <h2 className="modal-title" style={{ fontSize: "1.3rem" }}>
                Reject Application
              </h2>
              <p className="modal-subtitle" style={{ color: "#fee2e2" }}>
                Applicant: {rejectingApp.customer_name || rejectingApp.customer_id}
              </p>
            </div>

            <form
              onSubmit={handleReject}
              style={{
                padding: "1.5rem 1.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              <div className="form-field">
                <label className="form-label">
                  Rejection Reason (Required)
                </label>
                <textarea
                  className="form-input"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Incomplete medical history, pre-existing condition beyond plan threshold..."
                  required
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  justifyContent: "flex-end",
                }}
              >
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setRejectingApp(null)}
                  disabled={processing}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  style={{
                    background: "#dc2626",
                    borderColor: "#dc2626",
                  }}
                  disabled={processing}
                >
                  {processing ? "Rejecting..." : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

};
