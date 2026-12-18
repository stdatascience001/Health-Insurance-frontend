import React, { useEffect } from "react";
import type { LoginActivityRecord } from "../../services/loginActivity";
import {
  classifyFailureIndicator,
  formatAuthMethodLabel,
  formatDateTimeDetailed,
  normalizeLoginStatus,
} from "../../utils/loginSecurityAnalytics";

interface LoginActivityDetailsDrawerProps {
  record: LoginActivityRecord | null;
  isRepeatedFailureAccount: boolean;
  onClose: () => void;
}

function displayOrUnavailable(value: string | null | undefined): string {
  if (!value || !value.trim()) return "Not available";
  return value.trim();
}

export const LoginActivityDetailsDrawer: React.FC<LoginActivityDetailsDrawerProps> = ({
  record,
  isRepeatedFailureAccount,
  onClose,
}) => {
  useEffect(() => {
    if (!record) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const statusBucket = normalizeLoginStatus(record.status);
  const failureIndicator = classifyFailureIndicator(record);
  const browserDisplay =
    record.browser && record.browser !== "Unknown"
      ? record.browser_version && record.browser_version !== "Unknown"
        ? `${record.browser} ${record.browser_version}`
        : record.browser
      : "Not available";

  const osDisplay =
    record.os && record.os !== "Unknown" ? record.os : "Not available";

  const deviceDisplay =
    record.device && record.device !== "Unknown" ? record.device : "Not available";

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <aside
        className="drawer-panel sec-drawer-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sec-drawer-title"
      >
        <div className="drawer-header">
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span className="sec-drawer-eyebrow">Authentication Event Record</span>
            <h2 id="sec-drawer-title" className="sec-drawer-heading">
              Login Activity Details
            </h2>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            style={{ color: "var(--text-main)", background: "#f0f4f3" }}
            onClick={onClose}
            aria-label="Close login details drawer"
          >
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {/* Summary header strip */}
          <div className={`sec-drawer-hero ${record.is_suspicious ? "suspicious" : ""}`}>
            <div className="sec-drawer-hero-top">
              <span className={`sec-badge ${statusBucket}`}>
                {statusBucket === "success"
                  ? "Successful Login"
                  : statusBucket === "blocked"
                  ? "Blocked Attempt"
                  : statusBucket === "failed"
                  ? "Failed Login"
                  : record.status || "Unknown"}
              </span>

              {record.is_suspicious && (
                <span className="sec-badge suspicious">
                  Suspicious Activity
                </span>
              )}
            </div>

            <div className="sec-drawer-email">{displayOrUnavailable(record.email)}</div>
            <div className="sec-drawer-time">{formatDateTimeDetailed(record.created_at)}</div>

            {/* Subtle contextual security indicators */}
            {(isRepeatedFailureAccount ||
              failureIndicator === "blocked" ||
              failureIndicator === "inactive" ||
              failureIndicator === "invalid_credentials") && (
              <div className="sec-drawer-indicators">
                {failureIndicator === "invalid_credentials" && (
                  <span className="sec-indicator-tag neutral">Invalid Credentials</span>
                )}
                {failureIndicator === "blocked" && (
                  <span className="sec-indicator-tag danger">Blocked / Rate-Limited</span>
                )}
                {failureIndicator === "inactive" && (
                  <span className="sec-indicator-tag warning">Inactive / Deleted Account</span>
                )}
                {isRepeatedFailureAccount && (
                  <span className="sec-indicator-tag amber">Repeated Failed Attempts</span>
                )}
              </div>
            )}
          </div>

          {/* Account & Authentication Details */}
          <div className="sec-drawer-section">
            <h3 className="sec-drawer-section-title">Account &amp; Authentication</h3>
            <div className="drawer-info-grid">
              <div className="drawer-info-item">
                <span className="drawer-info-label">Email Address</span>
                <span className="drawer-info-val">{displayOrUnavailable(record.email)}</span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">User ID</span>
                <span className="drawer-info-val sec-mono">
                  {displayOrUnavailable(record.user_id)}
                </span>
              </div>

              {record.super_admin_id && (
                <div className="drawer-info-item">
                  <span className="drawer-info-label">Super Admin ID</span>
                  <span className="drawer-info-val sec-mono">{record.super_admin_id}</span>
                </div>
              )}

              <div className="drawer-info-item">
                <span className="drawer-info-label">Authentication Method</span>
                <span className="drawer-info-val">
                  {formatAuthMethodLabel(record.auth_method)}
                </span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Login Status</span>
                <span className="drawer-info-val">
                  {displayOrUnavailable(record.status)}
                </span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Timestamp</span>
                <span className="drawer-info-val">
                  {formatDateTimeDetailed(record.created_at)}
                </span>
              </div>
            </div>
          </div>

          {/* Network & Device Telemetry */}
          <div className="sec-drawer-section">
            <h3 className="sec-drawer-section-title">Network &amp; Client Environment</h3>
            <div className="drawer-info-grid">
              <div className="drawer-info-item">
                <span className="drawer-info-label">IP Address</span>
                <span className="drawer-info-val sec-mono">
                  {displayOrUnavailable(record.ip_address)}
                </span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Browser</span>
                <span className="drawer-info-val">{browserDisplay}</span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Operating System</span>
                <span className="drawer-info-val">{osDisplay}</span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Device</span>
                <span className="drawer-info-val">{deviceDisplay}</span>
              </div>
            </div>
          </div>

          {/* Security & Risk Assessment */}
          <div className="sec-drawer-section">
            <h3 className="sec-drawer-section-title">Security &amp; Risk Signals</h3>
            <div className="drawer-info-grid">
              <div className="drawer-info-item sec-drawer-item-stacked">
                <span className="drawer-info-label">Failure Reason</span>
                <span className="drawer-info-val">
                  {displayOrUnavailable(record.failure_reason)}
                </span>
              </div>

              <div className="drawer-info-item">
                <span className="drawer-info-label">Suspicious Activity Status</span>
                <span className="drawer-info-val">
                  {record.is_suspicious ? (
                    <span className="sec-badge suspicious">Flagged Suspicious</span>
                  ) : (
                    <span className="sec-badge neutral">No Anomaly Flagged</span>
                  )}
                </span>
              </div>

              <div className="drawer-info-item sec-drawer-item-stacked">
                <span className="drawer-info-label">Suspicious Activity Reason</span>
                <span className="drawer-info-val">
                  {displayOrUnavailable(record.suspicious_reason)}
                </span>
              </div>
            </div>

            {record.is_suspicious && (
              <p className="sec-drawer-note">
                This event was flagged for security review (e.g., repeated failed attempts). It indicates anomalous activity and is not automatically a confirmed account breach.
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
