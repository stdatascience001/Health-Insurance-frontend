import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getAllDiseases,
  createDisease,
  updateDiseaseStatus,
  updateDiseaseWaitingPeriod,
  type Disease,
} from "../../services/diseases";

export const AdminDiseases: React.FC = () => {
  const { token } = useAuth();

  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Add disease form state
  const [newDiseaseName, setNewDiseaseName] = useState("");
  const [newDiseaseWaitingPeriod, setNewDiseaseWaitingPeriod] = useState("");
  const [addingDisease, setAddingDisease] = useState(false);

  // Status update state
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Edit waiting period state
  const [editingDiseaseId, setEditingDiseaseId] = useState<string | null>(null);
  const [editWaitingPeriod, setEditWaitingPeriod] = useState("");
  const [updatingWaitingPeriod, setUpdatingWaitingPeriod] = useState(false);

  const loadDiseases = async () => {
    if (!token) return;

    try {
      setLoading(true);
      setError("");
      const data = await getAllDiseases(token);
      setDiseases(data);
    } catch (err) {
      console.error("Failed to load diseases:", err);
      setError(err instanceof Error ? err.message : "Failed to load diseases.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiseases();
  }, [token]);

  const handleAddDisease = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) return;

    const trimmedName = newDiseaseName.trim();
    const waitingPeriod = parseInt(newDiseaseWaitingPeriod, 10);

    if (!trimmedName) {
      setError("Disease name cannot be empty.");
      return;
    }

    if (isNaN(waitingPeriod) || waitingPeriod < 0) {
      setError("Waiting period must be a non-negative integer.");
      return;
    }

    try {
      setAddingDisease(true);
      setError("");
      setSuccessMessage("");

      await createDisease(token, { name: trimmedName, waiting_period_months: waitingPeriod });
      setNewDiseaseName("");
      setNewDiseaseWaitingPeriod("");
      setSuccessMessage("Disease added successfully.");
      await loadDiseases();
    } catch (err) {
      console.error("Failed to add disease:", err);
      setError(err instanceof Error ? err.message : "Failed to add disease.");
    } finally {
      setAddingDisease(false);
    }
  };

  const handleToggleStatus = async (disease: Disease) => {
    if (!token) return;

    try {
      setUpdatingId(disease.id);
      setError("");
      setSuccessMessage("");

      await updateDiseaseStatus(token, disease.id, !disease.is_active);
      setSuccessMessage(
        `Disease ${disease.is_active ? "deactivated" : "activated"} successfully.`
      );
      await loadDiseases();
    } catch (err) {
      console.error("Failed to update disease status:", err);
      setError(
        err instanceof Error ? err.message : "Failed to update disease status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleEditWaitingPeriod = (disease: Disease) => {
    setEditingDiseaseId(disease.id);
    setEditWaitingPeriod(String(disease.waiting_period_months));
  };

  const handleCancelEdit = () => {
    setEditingDiseaseId(null);
    setEditWaitingPeriod("");
  };

  const handleUpdateWaitingPeriod = async (diseaseId: string) => {
    if (!token) return;

    const waitingPeriod = parseInt(editWaitingPeriod, 10);

    if (isNaN(waitingPeriod) || waitingPeriod < 0) {
      setError("Waiting period must be a non-negative integer.");
      return;
    }

    try {
      setUpdatingWaitingPeriod(true);
      setError("");
      setSuccessMessage("");

      await updateDiseaseWaitingPeriod(token, diseaseId, waitingPeriod);
      setSuccessMessage("Waiting period updated successfully.");
      setEditingDiseaseId(null);
      setEditWaitingPeriod("");
      await loadDiseases();
    } catch (err) {
      console.error("Failed to update waiting period:", err);
      setError(
        err instanceof Error ? err.message : "Failed to update waiting period."
      );
    } finally {
      setUpdatingWaitingPeriod(false);
    }
  };

  const activeCount = diseases.filter((d) => d.is_active).length;
  const inactiveCount = diseases.filter((d) => !d.is_active).length;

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
            Medical Underwriting
          </span>
          <h1 className="view-title">Disease Management</h1>
          <p className="view-description">
            Manage the master list of pre-existing medical conditions available
            for customer declarations during insurance applications.
          </p>
        </div>

        <div className="view-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={loadDiseases}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh List"}
          </button>
        </div>
      </div>

      {/* TOAST BANNERS */}
      {error && (
        <div className="toast-banner error">
          <span>⚠ {error}</span>
          <button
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

      {successMessage && (
        <div className="toast-banner success">
          <span>✓ {successMessage}</span>
          <button
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
            }}
            onClick={() => setSuccessMessage("")}
          >
            ✕
          </button>
        </div>
      )}

      {/* STATS STRIP */}
      <div className="metrics-strip" style={{ marginBottom: "1.75rem" }}>
        <div className="metric-strip-card">
          <div className="metric-icon-box emerald">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Total Diseases</span>
            <span className="metric-strip-value">{diseases.length}</span>
            <span className="metric-strip-sub">All conditions in master list</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box teal">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Active</span>
            <span className="metric-strip-value" style={{ color: "var(--accent-emerald)" }}>
              {activeCount}
            </span>
            <span className="metric-strip-sub">Available for selection</span>
          </div>
        </div>

        <div className="metric-strip-card">
          <div className="metric-icon-box blue">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Inactive</span>
            <span className="metric-strip-value" style={{ color: "var(--text-muted)" }}>
              {inactiveCount}
            </span>
            <span className="metric-strip-sub">Hidden from new applications</span>
          </div>
        </div>
      </div>

      {/* ADD DISEASE FORM */}
      <div className="content-card" style={{ padding: "1.75rem", marginBottom: "1.75rem" }}>
        <h3
          style={{
            fontSize: "1.1rem",
            fontWeight: 800,
            color: "var(--text-main)",
            marginBottom: "1rem",
          }}
        >
          Add New Disease
        </h3>

        <form
          onSubmit={handleAddDisease}
          style={{
            display: "flex",
            gap: "12px",
            alignItems: "flex-end",
            flexWrap: "wrap",
          }}
        >
          <div className="form-field" style={{ flex: 1, minWidth: "250px" }}>
            <label className="form-label">Disease Name</label>
            <input
              type="text"
              className="form-input"
              value={newDiseaseName}
              onChange={(e) => setNewDiseaseName(e.target.value)}
              placeholder="e.g. Diabetes, Hypertension, Asthma"
              required
              disabled={addingDisease}
            />
          </div>

          <div className="form-field" style={{ minWidth: "180px" }}>
            <label className="form-label">Waiting Period (in Months)</label>
            <input
              type="number"
              className="form-input"
              value={newDiseaseWaitingPeriod}
              onChange={(e) => setNewDiseaseWaitingPeriod(e.target.value)}
              placeholder="e.g. 24"
              min="0"
              required
              disabled={addingDisease}
            />
          </div>

          <button
            type="submit"
            className="primary-btn"
            disabled={addingDisease || !newDiseaseName.trim() || !newDiseaseWaitingPeriod.trim()}
          >
            {addingDisease ? "Adding..." : "Add Disease"}
          </button>
        </form>
      </div>

      {/* DISEASES TABLE */}
      <div className="content-card" style={{ padding: "1.75rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1.25rem",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3
              style={{
                fontSize: "1.15rem",
                fontWeight: 800,
                color: "var(--text-main)",
                margin: 0,
              }}
            >
              Disease List
            </h3>
            <span
              style={{
                fontSize: "0.78rem",
                color: "var(--text-muted)",
              }}
            >
              {diseases.length} condition{diseases.length !== 1 ? "s" : ""} configured
            </span>
          </div>
        </div>

        {loading ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Loading diseases...
          </p>
        ) : diseases.length === 0 ? (
          <div
            style={{
              padding: "2.5rem",
              textAlign: "center",
              color: "var(--text-muted)",
            }}
          >
            <p>No diseases have been added yet.</p>
          </div>
        ) : (
          <div
            className="table-responsive"
            style={{
              maxHeight: "500px",
              overflowY: "auto",
              overflowX: "auto",
              borderRadius: "8px",
            }}
          >
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Disease Name</th>
                  <th>Waiting Period</th>
                  <th>Status</th>
                  <th>Created On</th>
                  <th style={{ textAlign: "center" }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {diseases.map((disease) => (
                  <tr key={disease.id}>
                    <td>
                      <strong style={{ color: "var(--text-main)" }}>
                        {disease.name}
                      </strong>
                    </td>

                    <td>
                      {editingDiseaseId === disease.id ? (
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <input
                            type="number"
                            value={editWaitingPeriod}
                            onChange={(e) => setEditWaitingPeriod(e.target.value)}
                            min="0"
                            style={{
                              width: "80px",
                              padding: "4px 8px",
                              border: "1px solid var(--border-light)",
                              borderRadius: "4px",
                              fontSize: "0.85rem",
                            }}
                            disabled={updatingWaitingPeriod}
                          />
                          <button
                            type="button"
                            className="primary-btn"
                            style={{
                              padding: "4px 8px",
                              fontSize: "0.75rem",
                            }}
                            onClick={() => handleUpdateWaitingPeriod(disease.id)}
                            disabled={updatingWaitingPeriod}
                          >
                            {updatingWaitingPeriod ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            className="secondary-btn"
                            style={{
                              padding: "4px 8px",
                              fontSize: "0.75rem",
                            }}
                            onClick={handleCancelEdit}
                            disabled={updatingWaitingPeriod}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontWeight: 600, color: "var(--text-main)" }}>
                            {disease.waiting_period_months} Months
                          </span>
                          <button
                            type="button"
                            className="secondary-btn"
                            style={{
                              padding: "3px 8px",
                              fontSize: "0.72rem",
                              color: "var(--primary-700)",
                              borderColor: "var(--primary-200)",
                            }}
                            onClick={() => handleEditWaitingPeriod(disease)}
                            disabled={updatingId === disease.id}
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </td>

                    <td>
                      {disease.is_active ? (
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
                      ) : (
                        <span
                          style={{
                            background: "#f1f5f9",
                            color: "#64748b",
                            padding: "3px 10px",
                            borderRadius: "12px",
                            fontWeight: 700,
                            fontSize: "0.75rem",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          Inactive
                        </span>
                      )}
                    </td>

                    <td>
                      {disease.created_at
                        ? new Date(disease.created_at).toLocaleDateString()
                        : "—"}
                    </td>

                    <td style={{ textAlign: "center" }}>
                      <button
                        type="button"
                        className={disease.is_active ? "secondary-btn" : "primary-btn"}
                        style={{
                          padding: "6px 12px",
                          fontSize: "0.78rem",
                          ...(disease.is_active
                            ? {
                                color: "#dc2626",
                                borderColor: "#fecaca",
                              }
                            : {}),
                        }}
                        onClick={() => handleToggleStatus(disease)}
                        disabled={updatingId === disease.id || editingDiseaseId === disease.id}
                      >
                        {updatingId === disease.id
                          ? "Updating..."
                          : disease.is_active
                          ? "Deactivate"
                          : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
