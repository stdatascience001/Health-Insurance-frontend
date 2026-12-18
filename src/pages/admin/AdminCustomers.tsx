import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getAdminCustomers,
  getCustomerOverview,
  updateCustomer,
  deleteCustomer,
  banUserAccount,
  reinstateUserAccount,
  type Customer,
  type CustomerUpdate,
  type CustomerOverview
} from "../../services/customerservices";

function getInitials(name: string) {
  if (!name) return "AB";
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getAvatarColor(name: string) {
  if (!name) return "#e0f2f1";
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash % 360);
  return `hsl(${hue}, 70%, 90%)`;
}

export const AdminCustomers: React.FC = () => {
  const { token } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successToast, setSuccessToast] = useState("");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [customerOverview, setCustomerOverview] = useState<CustomerOverview | null>(null);  //Stores the four statistics returned by the backend.
  const [overviewLoading, setOverviewLoading] = useState(false);  //Tracks whether the api is fetching the statstics
  const [overviewError, setOverviewError] = useState("");    //Stores an error if the api request failed.



  // Edit Customer Modal state
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Customer Modal state
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Ban Customer Modal state
  const [banningCustomer, setBanningCustomer] = useState<Customer | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banning, setBanning] = useState(false);

  //For the pagination 
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;


  const loadCustomers = async () => {
    if (!token) return;
    try {
      setLoading(true);
      setError("");
      const data = await getAdminCustomers(token);
      setCustomers(data);
    } catch (err) {
      console.error("Failed to load customers:", err);
      setError(err instanceof Error ? err.message : "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  };
  const loadCustomerOverview = async (customerId: string) => {
    if (!token) return;

    try {
      setOverviewLoading(true);
      setOverviewError("");
      setCustomerOverview(null);

      const data = await getCustomerOverview(token, customerId);
      setCustomerOverview(data);
    } catch (err) {
      console.error("Failed to load customer overview:", err);
      setOverviewError(
        err instanceof Error
          ? err.message
          : "Unable to load customer overview."
      );
    } finally {
      setOverviewLoading(false);
    }
  };
  useEffect(() => {
    loadCustomers();

    // Listen for ban status changes from login activity page
    const handleBanStatusChange = (event: CustomEvent) => {
      const { userId, isBanned } = event.detail;
      setCustomers((prev) =>
        prev.map((c) => (c.user_id === userId ? { ...c, is_banned: isBanned } : c))
      );
      setSelectedCustomer((prev) => {
        if (prev?.user_id === userId) {
          return { ...prev, is_banned: isBanned } as Customer;
        }
        return prev;
      });
    };

    window.addEventListener('userBanStatusChanged', handleBanStatusChange as EventListener);

    return () => {
      window.removeEventListener('userBanStatusChanged', handleBanStatusChange as EventListener);
    };
  }, [token]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchQuery =
        !q ||
        customer.full_name.toLowerCase().includes(q) ||
        customer.email.toLowerCase().includes(q) ||
        (customer.phone || "").includes(q) ||
        customer.id.toLowerCase().includes(q);

      if (!matchQuery) return false;

      if (statusFilter === "With Phone") return Boolean(customer.phone);
      if (statusFilter === "Email Verified") return customer.email.includes("@");

      return true;
    });
  }, [customers, query, statusFilter]);

  const totalPages = Math.ceil(filteredCustomers.length / pageSize);

  const paginatedCustomers = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;

    return filteredCustomers.slice(startIndex, startIndex + pageSize);
  }, [filteredCustomers, currentPage]);

  const openEditModal = (cust: Customer) => {
    setEditingCustomer(cust);
    setEditName(cust.full_name);
    setEditEmail(cust.email);
    setEditPhone(cust.phone || "");
  };

  const handleUpdateCustomer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || !editingCustomer) return;

    try {
      setSavingEdit(true);
      setError("");

      const payload: CustomerUpdate = {
        full_name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        phone: editPhone.trim() || null,
      };

      const res = await updateCustomer(token, editingCustomer.id, payload);
      setCustomers((prev) =>
        prev.map((c) => (c.id === editingCustomer.id ? res.customer : c))
      );

      if (selectedCustomer?.id === editingCustomer.id) {
        setSelectedCustomer(res.customer);
      }

      setEditingCustomer(null);
      setSuccessToast(`Customer "${res.customer.full_name}" updated successfully.`);
      setTimeout(() => setSuccessToast(""), 4000);
    } catch (err) {
      console.error("Failed to update customer:", err);
      setError(err instanceof Error ? err.message : "Failed to update customer.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCustomer = (cust: Customer) => {
    setDeletingCustomer(cust);
  };

  const confirmDeleteCustomer = async () => {
    if (!token || !deletingCustomer) return;

    try {
      setDeleting(true);
      setError("");

      await deleteCustomer(token, deletingCustomer.id);

      setCustomers((prev) =>
        prev.filter((c) => c.id !== deletingCustomer.id)
      );

      if (selectedCustomer?.id === deletingCustomer.id) {
        setSelectedCustomer(null);
      }

      setSuccessToast(
        `Customer "${deletingCustomer.full_name}" deleted successfully.`
      );
      setTimeout(() => setSuccessToast(""), 4000);

      setDeletingCustomer(null);
    } catch (err) {
      console.error("Failed to delete customer:", err);
      setError(
        err instanceof Error ? err.message : "Failed to delete customer."
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleBanCustomer = (cust: Customer) => {
    setBanningCustomer(cust);
    setBanReason("");
  };

  const confirmBanCustomer = async () => {
    if (!token || !banningCustomer || !banningCustomer.user_id) return;

    const reason = banReason.trim();
    if (reason.length < 5) {
      setError("Please provide a reason with at least 5 characters.");
      return;
    }

    try {
      setBanning(true);
      setError("");

      await banUserAccount(token, banningCustomer.user_id, reason);

      setCustomers((prev) =>
        prev.map((c) =>
          c.id === banningCustomer.id ? { ...c, is_banned: true } : c
        )
      );

      if (selectedCustomer?.id === banningCustomer.id) {
        setSelectedCustomer({ ...selectedCustomer, is_banned: true });
      }

      setSuccessToast(
        `Customer "${banningCustomer.full_name}" has been banned.`
      );
      setTimeout(() => setSuccessToast(""), 4000);

      setBanningCustomer(null);
      setBanReason("");

      // Dispatch event to sync with login activity page
      window.dispatchEvent(new CustomEvent('userBanStatusChanged', { detail: { userId: banningCustomer.user_id, isBanned: true } }));
    } catch (err) {
      console.error("Failed to ban customer:", err);
      setError(err instanceof Error ? err.message : "Failed to ban customer.");
    } finally {
      setBanning(false);
    }
  };

  const handleReinstateCustomer = async (cust: Customer) => {
    if (!token || !cust.user_id) return;

    try {
      setBanning(true);
      setError("");

      await reinstateUserAccount(token, cust.user_id);

      setCustomers((prev) =>
        prev.map((c) => (c.id === cust.id ? { ...c, is_banned: false } : c))
      );

      if (selectedCustomer?.id === cust.id) {
        setSelectedCustomer({ ...selectedCustomer, is_banned: false });
      }

      setSuccessToast(
        `Customer "${cust.full_name}" has been reinstated.`
      );
      setTimeout(() => setSuccessToast(""), 4000);

      // Dispatch event to sync with login activity page
      window.dispatchEvent(new CustomEvent('userBanStatusChanged', { detail: { userId: cust.user_id, isBanned: false } }));
    } catch (err) {
      console.error("Failed to reinstate customer:", err);
      setError(
        err instanceof Error ? err.message : "Failed to reinstate customer."
      );
    } finally {
      setBanning(false);
    }
  };

  return (
    <div className="main-content">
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
            Authorized Administrative View
          </span>
          <h1 className="view-title">Individual Customers Directory</h1>
          <p className="view-description">
            Complete database of registered individual policyholders with management actions.
          </p>
        </div>

        <div className="view-actions">
          <button className="secondary-btn" onClick={loadCustomers} disabled={loading}>
            {loading ? "Syncing..." : "Refresh Records"}
          </button>
        </div>
      </div>

      {successToast && (
        <div className="toast-banner success">
          <span>✓ {successToast}</span>
          <button
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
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
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
            onClick={() => setError("")}
          >
            ✕
          </button>
        </div>
      )}

      {/* METRICS STRIP */}
      <div className="metrics-strip">
        <div className="metric-strip-card">
          <div className="metric-icon-box teal">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Total Policyholders</span>
            <span className="metric-strip-value">{customers.length}</span>
            <span className="metric-strip-sub">Active in database</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box emerald">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">With Phone Number</span>
            <span className="metric-strip-value">
              {customers.filter((c) => Boolean(c.phone)).length}
            </span>
            <span className="metric-strip-sub">Direct contactable</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box blue">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Filtered Customers</span>
            <span className="metric-strip-value">{filteredCustomers.length}</span>
            <span className="metric-strip-sub">Matches current view</span>
          </div>
        </div>
      </div>

      {/* CUSTOMER TABLE CARD */}
      <div className="content-card">
        <div className="table-toolbar">
          <div className="search-box">
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="search-input"
              placeholder="Search customers by name, email, phone, or ID..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="filter-pills">
            {["All", "With Phone", "Email Verified"].map((pill) => (
              <button
                key={pill}
                type="button"
                className={`filter-pill ${statusFilter === pill ? "active" : ""}`}
                onClick={() => {
                  setStatusFilter(pill);
                  setCurrentPage(1);
                }}
              >
                {pill}
              </button>
            ))}
          </div>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Individual Customer</th>
                <th>Email Contact</th>
                <th>Phone Number</th>
                <th>Registration Date</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>
                    <div className="table-empty-state">
                      <div
                        style={{
                          width: "30px",
                          height: "30px",
                          border: "3px solid var(--border-light)",
                          borderTopColor: "var(--primary-600)",
                          borderRadius: "50%",
                          animation: "spin 0.8s linear infinite",
                          marginBottom: "0.75rem",
                        }}
                      />
                      Loading customer records...
                    </div>
                  </td>
                </tr>
              ) : filteredCustomers.length > 0 ? (
                paginatedCustomers.map((customer) => {
                  return (
                    <tr
                      key={customer.id}
                      onClick={() => {
                        setSelectedCustomer(customer);
                        loadCustomerOverview(customer.id)
                      }}
                      style={{cursor:"pointer"}}
                      title="Click to view customer details"
                    >
                      <td>
                        <div className="customer-profile-cell">
                          <div className="avatar-container">
                            <div className="avatar-fallback" style={{ background: getAvatarColor(customer.full_name) }}>{getInitials(customer.full_name)}</div>
                          </div>
                          <div className="customer-names">
                            <span className="customer-name">{customer.full_name}</span>
                            {customer.is_banned && (
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  fontSize: "0.7rem",
                                  fontWeight: 600,
                                  color: "#dc2626",
                                  background: "#fef2f2",
                                  padding: "2px 8px",
                                  borderRadius: "12px",
                                  border: "1px solid #fecaca",
                                  marginLeft: "8px",
                                }}
                              >
                                BANNED
                              </span>
                            )}
                            <span className="customer-meta-small">ID: {customer.id}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <a
                          href={`mailto:${customer.email}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ color: "inherit", textDecoration: "none" }}
                        >
                          {customer.email}
                        </a>
                      </td>

                      <td>
                        {customer.phone ? (
                          <a
                            href={`tel:${customer.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            style={{ color: "var(--primary-600)", textDecoration: "none", fontWeight: 600 }}
                          >
                            {customer.phone}
                          </a>
                        ) : (
                          <span style={{ color: "var(--text-light)" }}>—</span>
                        )}
                      </td>

                      <td>
                        {customer.created_at
                          ? new Date(customer.created_at).toLocaleDateString()
                          : "—"}
                      </td>

                      <td style={{ textAlign: "right" }}>
                        <div className="row-actions" onClick={(e) => e.stopPropagation()}>
                          {/* VIEW DETAILS */}
                          <button
                            type="button"
                            className="table-action-btn"
                            title="View details"
                            onClick={() => {
                              setSelectedCustomer(customer);
                              loadCustomerOverview(customer.id)
                            }}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>

                          {/* EDIT CUSTOMER */}
                          <button
                            type="button"
                            className="table-action-btn"
                            title="Edit customer"
                            onClick={() => openEditModal(customer)}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                            </svg>
                          </button>

                          {/* BAN/REINSTATE CUSTOMER */}
                          {customer.is_banned ? (
                            <button
                              type="button"
                              className="table-action-btn"
                              title="Reinstate customer"
                              style={{ color: "var(--accent-emerald)" }}
                              onClick={() => handleReinstateCustomer(customer)}
                              disabled={banning}
                            >
                              <span>Reinstate</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="table-action-btn"
                              title="Ban customer"
                              style={{ color: "var(--accent-amber)" }}
                              onClick={() => handleBanCustomer(customer)}
                            >
                              <span>Ban</span>
                            </button>
                          )}

                          {/* DELETE CUSTOMER */}
                          <button
                            type="button"
                            className="table-action-btn"
                            title="Delete customer"
                            style={{ color: "var(--accent-rose)" }}
                            onClick={() => handleDeleteCustomer(customer)}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>
                    <div className="table-empty-state">
                      <div className="empty-illustration">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" />
                          <line x1="8" y1="12" x2="16" y2="12" />
                        </svg>
                      </div>
                      <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 700, marginBottom: "4px" }}>
                        {customers.length === 0 ? "No customers registered yet" : "No matching customers"}
                      </h3>
                      <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
                        {customers.length === 0
                          ? "Customers registered through customer signup will appear here."
                          : `No customers match query "${query}".`}
                      </p>
                      {query && (
                        <button className="secondary-btn" onClick={() => setQuery("")}>
                          Clear Search
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          <span>
            Showing{" "}
            <strong>
              {filteredCustomers.length === 0
                ? 0
                : (currentPage - 1) * pageSize + 1}
              {"–"}
              {Math.min(currentPage * pageSize, filteredCustomers.length)}
            </strong>{" "}
            of <strong>{filteredCustomers.length}</strong> customers
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              className="secondary-btn"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              Previous
            </button>

            <span>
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

      {/* CUSTOMER DETAILS DRAWER */}
      {selectedCustomer && (
        <div className="drawer-backdrop" onClick={() => setSelectedCustomer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--primary-600)", fontWeight: 800, textTransform: "uppercase" }}>
                  Policyholder Details
                </span>
                <strong style={{ fontSize: "1.1rem" }}>{selectedCustomer.full_name}</strong>
              </div>
              <button
                className="modal-close-btn"
                style={{ color: "var(--text-main)", background: "#f0f4f3" }}
                onClick={() => setSelectedCustomer(null)}
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              <div className="drawer-profile-hero">
                <div className="drawer-avatar-lg">
                  <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2.5rem", fontWeight: 700, color: "var(--primary-600)", background: getAvatarColor(selectedCustomer.full_name), borderRadius: "50%" }}>
                    {getInitials(selectedCustomer.full_name)}
                  </div>
                </div>
                <h3 style={{ fontFamily: "var(--font-display)", fontSize: "1.25rem", fontWeight: 800 }}>
                  {selectedCustomer.full_name}
                </h3>
                <span className="single-coverage-tag" style={{ marginTop: "6px" }}>
                  Individual Customer
                </span>
              </div>

              <div className="drawer-info-grid">
                <div className="drawer-info-item">
                  <span className="drawer-info-label">Customer ID</span>
                  <span className="drawer-info-val" style={{ fontFamily: "monospace", fontSize: "0.78rem" }}>
                    {selectedCustomer.id}
                  </span>
                </div>

                <div className="drawer-info-item">
                  <span className="drawer-info-label">Email Address</span>
                  <a
                    href={`mailto:${selectedCustomer.email}`}
                    className="drawer-info-val"
                    style={{ color: "var(--primary-600)", textDecoration: "none" }}
                  >
                    {selectedCustomer.email}
                  </a>
                </div>

                <div className="drawer-info-item">
                  <span className="drawer-info-label">Phone Number</span>
                  <span className="drawer-info-val">
                    {selectedCustomer.phone || "Not Provided"}
                  </span>
                </div>

                <div className="drawer-info-item">
                  <span className="drawer-info-label">Registration Date</span>
                  <span className="drawer-info-val">
                    {selectedCustomer.created_at
                      ? new Date(selectedCustomer.created_at).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
              </div>
              {/* Display the total stats of customer (Applications, policies, enrolled plans)  */}
              <div style={{ marginTop: "28px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                  <div style={{ width: "4px", height: "18px", background: "var(--primary-600)", borderRadius: "2px" }} />
                  <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700 }}>Insurance Overview</h3>
                </div>

                {overviewLoading && (
                  <div style={{ padding: "24px", textAlign: "center", background: "#f9fafb", borderRadius: "12px", border: "1px dashed #e5e7eb" }}>
                    <div style={{ width: "24px", height: "24px", border: "3px solid var(--border-light)", borderTopColor: "var(--primary-600)", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
                    <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>Loading insurance overview...</span>
                  </div>
                )}

                {overviewError && (
                  <div style={{ padding: "20px", background: "#fef2f2", borderRadius: "12px", border: "1px solid #fecaca" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                      <span style={{ fontSize: "0.85rem", color: "#dc2626" }}>{overviewError}</span>
                    </div>
                  </div>
                )}

                {customerOverview && !overviewLoading && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: "14px",
                    }}
                  >
                    {[
                      {
                        label: "Total Applications",
                        value: customerOverview.total_applications,
                        icon: (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                            <polyline points="10 9 9 9 8 9" />
                          </svg>
                        ),
                        theme: "blue"
                      },
                      {
                        label: "Total Policies",
                        value: customerOverview.total_policies,
                        icon: (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          </svg>
                        ),
                        theme: "emerald"
                      },
                      {
                        label: "Plans Purchased",
                        value: customerOverview.total_plans_purchased,
                        icon: (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="9" cy="21" r="1" />
                            <circle cx="20" cy="21" r="1" />
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                          </svg>
                        ),
                        theme: "teal"
                      },
                      {
                        label: "Active Policies",
                        value: customerOverview.active_policies,
                        icon: (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                            <polyline points="22 4 12 14.01 9 11.01" />
                          </svg>
                        ),
                        theme: "indigo"
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        style={{
                          padding: "16px",
                          borderRadius: "12px",
                          background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                          transition: "all 0.2s ease",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                          <div style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "10px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: stat.theme === "blue" ? "#dbeafe" :
                                       stat.theme === "emerald" ? "#d1fae5" :
                                       stat.theme === "teal" ? "#ccfbf1" : "#e0e7ff",
                            color: stat.theme === "blue" ? "#2563eb" :
                                   stat.theme === "emerald" ? "#059669" :
                                   stat.theme === "teal" ? "#0d9488" : "#6366f1",
                          }}>
                            {stat.icon}
                          </div>
                          <span style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                            {stat.label}
                          </span>
                        </div>
                        <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "#1e293b", lineHeight: 1.2 }}>
                          {stat.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <button
                  type="button"
                  className="primary-btn"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => openEditModal(selectedCustomer)}
                >
                  Edit Customer Profile
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => window.open(`mailto:${selectedCustomer.email}`)}
                >
                  Send Customer Email
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    color: "var(--accent-rose)",
                    borderColor: "#fecaca",
                  }}
                  onClick={() => handleDeleteCustomer(selectedCustomer)}
                >
                  Delete Customer Record
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT CUSTOMER MODAL */}
      {editingCustomer && (
        <div className="modal-backdrop" onClick={() => !savingEdit && setEditingCustomer(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-banner">
              <div className="modal-header-top">
                <span className="modal-badge">Customer Edit</span>
                <button
                  className="modal-close-btn"
                  onClick={() => setEditingCustomer(null)}
                  disabled={savingEdit}
                >
                  ✕
                </button>
              </div>
              <h2 className="modal-title">Update Customer Information</h2>
              <p className="modal-subtitle">Modify contact and profile details.</p>
            </div>

            <form className="modal-form" onSubmit={handleUpdateCustomer}>
              <div className="form-field">
                <label className="form-label">
                  <span>Full Legal Name</span>
                  <span className="label-required">* Required</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">
                  <span>Email Address</span>
                  <span className="label-required">* Required</span>
                </label>
                <input
                  type="email"
                  className="form-input"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">
                  <span>Phone Number</span>
                </label>
                <input
                  type="tel"
                  className="form-input"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setEditingCustomer(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={savingEdit}>
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* DELETE CUSTOMER CONFIRMATION MODAL */}
      {deletingCustomer && (
        <div
          className="modal-backdrop"
          onClick={() => !deleting && setDeletingCustomer(null)}
        >
          <div
            className="modal-card delete-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="delete-confirm-close"
              aria-label="Close modal"
              onClick={() => setDeletingCustomer(null)}
              disabled={deleting}
            >
              ✕
            </button>

            <div className="delete-confirm-icon">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10.3 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.7 3.86a2 2 0 0 0-3.4 0z" />
              </svg>
            </div>

            <div className="delete-confirm-content">
              <span className="delete-confirm-badge">Delete Customer</span>

              <h2 id="delete-customer-title" className="delete-confirm-title">
                Delete Customer Record?
              </h2>

              <p className="delete-confirm-desc">
                You are about to remove this customer from the active directory.
              </p>

              <div className="delete-confirm-target">
                <div className="delete-confirm-avatar">
                  {getInitials(deletingCustomer.full_name)}
                </div>
                <div className="delete-confirm-target-info">
                  <span className="delete-confirm-target-name">
                    {deletingCustomer.full_name}
                  </span>
                  <span className="delete-confirm-target-email">
                    {deletingCustomer.email}
                  </span>
                </div>
              </div>

              <div className="delete-confirm-warning">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>Please make sure you want to continue before confirming.</span>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setDeletingCustomer(null)}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="delete-confirm-btn"
                onClick={confirmDeleteCustomer}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BAN CUSTOMER CONFIRMATION MODAL */}
      {banningCustomer && (
        <div
          className="modal-backdrop"
          onClick={() => !banning && setBanningCustomer(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ban-customer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-banner">
              <div className="modal-header-top">
                <span className="modal-badge" style={{ background: "#fef3c7", color: "#92400e" }}>
                  Ban Account
                </span>
                <button
                  className="modal-close-btn"
                  onClick={() => setBanningCustomer(null)}
                  disabled={banning}
                >
                  ✕
                </button>
              </div>
              <h2 className="modal-title">Ban Customer Account</h2>
              <p className="modal-subtitle">
                This action will prevent the customer from logging in to their account.
              </p>
            </div>

            <form className="modal-form" onSubmit={(e) => { e.preventDefault(); confirmBanCustomer(); }}>
              <div className="form-field">
                <label className="form-label">
                  <span>Customer</span>
                </label>
                <div
                  style={{
                    padding: "12px",
                    background: "#f9fafb",
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      background: getAvatarColor(banningCustomer.full_name),
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "0.9rem",
                      fontWeight: 700,
                      color: "var(--primary-600)",
                    }}
                  >
                    {getInitials(banningCustomer.full_name)}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                      {banningCustomer.full_name}
                    </div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                      {banningCustomer.email}
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">
                  <span>Reason for Banning</span>
                  <span className="label-required">* Required</span>
                </label>
                <textarea
                  className="form-input"
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Please provide a detailed reason for banning this account (minimum 5 characters)..."
                  rows={4}
                  required
                  minLength={5}
                  maxLength={500}
                />
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px", display: "block" }}>
                  {banReason.length}/500 characters
                </span>
              </div>

              <div
                style={{
                  padding: "12px",
                  background: "#fef2f2",
                  borderRadius: "8px",
                  border: "1px solid #fecaca",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "16px",
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span style={{ fontSize: "0.85rem", color: "#dc2626" }}>
                  The customer will not be able to log in while banned. This action can be reversed.
                </span>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setBanningCustomer(null)}
                  disabled={banning}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-btn"
                  style={{ background: "#dc2626", borderColor: "#dc2626" }}
                  disabled={banning || banReason.trim().length < 5}
                >
                  {banning ? "Banning..." : "Confirm Ban"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
