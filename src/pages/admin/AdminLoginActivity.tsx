import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getLoginActivities,
  type LoginActivityRecord,
} from "../../services/loginActivity";
import {
  banUserAccount,
  reinstateUserAccount,
} from "../../services/customerservices";
import {
  DEFAULT_FILTERS,
  classifyFailureIndicator,
  computeAuthMethodDistribution,
  computeSecurityInsights,
  computeSecurityKpis,
  computeTimeTrends,
  filterLoginActivities,
  formatAuthMethodLabel,
  formatDateTime,
  normalizeLoginStatus,
  type DateRangePreset,
  type LoginActivityFilters,
  type StatusFilterValue,
  type SuspiciousFilterValue,
  type SuspiciousGranularity,
  type TrendGranularity,
} from "../../utils/loginSecurityAnalytics";
import {
  AuthMethodBarChart,
  LoginActivityTrendsChart,
  LoginStatusDonutChart,
  SecurityInsightsSection,
  SuspiciousActivityTrendsChart,
} from "../../components/security/SecurityCharts";
import { LoginActivityDetailsDrawer } from "../../components/security/LoginActivityDetailsDrawer";

const PAGE_SIZE = 10;

const AuthMethodIcon: React.FC<{ method: string }> = ({ method }) => {
  const lower = (method || "").toLowerCase();
  if (lower === "google") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4l3 2" />
      </svg>
    );
  }
  if (lower === "authenticator" || lower === "totp" || lower === "mobile_otp") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
};

const DeviceIcon: React.FC<{ device: string }> = ({ device }) => {
  const lower = (device || "").toLowerCase();
  if (lower.includes("iphone") || lower.includes("android") || lower.includes("mobile") || lower.includes("phone")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="6" y="2" width="12" height="20" rx="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
      </svg>
    );
  }
  if (lower.includes("ipad") || lower.includes("tablet")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
};

const BrowserIcon: React.FC<{ browser: string }> = ({ browser }) => {
  const lower = (browser || "").toLowerCase();
  if (lower.includes("chrome")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    );
  }
  if (lower.includes("firefox")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a10 10 0 0 1 10 10" />
        <path d="M12 2a10 10 0 0 0-10 10" />
        <path d="M12 12l8-3" />
      </svg>
    );
  }
  if (lower.includes("safari")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    );
  }
  if (lower.includes("edge")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <line x1="12" y1="2" x2="12" y2="22" />
    </svg>
  );
};

const OSIcon: React.FC<{ os: string }> = ({ os }) => {
  const lower = (os || "").toLowerCase();
  if (lower.includes("windows")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 3h7v7H3z" />
        <path d="M14 3h7v7h-7z" />
        <path d="M14 14h7v7h-7z" />
        <path d="M3 14h7v7H3z" />
      </svg>
    );
  }
  if (lower.includes("mac") || lower.includes("os x") || lower.includes("macos")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
        <path d="M8.5 8.5v.01" />
        <path d="M16 15.5v.01" />
        <path d="M12 12v.01" />
      </svg>
    );
  }
  if (lower.includes("linux")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    );
  }
  if (lower.includes("android")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="6" y="2" width="12" height="20" rx="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
        <line x1="8" y1="2" x2="8" y2="0" />
        <line x1="16" y1="2" x2="16" y2="0" />
      </svg>
    );
  }
  if (lower.includes("ios") || lower.includes("iphone") || lower.includes("ipad")) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
        <line x1="12" y1="18" x2="12.01" y2="18" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
};

export const AdminLoginActivity: React.FC = () => {
  const { token } = useAuth();

  // Raw API state
  const [records, setRecords] = useState<LoginActivityRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [refreshFeedback, setRefreshFeedback] = useState<string>("");

  // Search & Filter state (debounced email search)
  const [searchInput, setSearchInput] = useState<string>("");
  const [filters, setFilters] = useState<LoginActivityFilters>(DEFAULT_FILTERS);

  // Chart granularity states
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>("daily");
  const [suspiciousGranularity, setSuspiciousGranularity] =
    useState<SuspiciousGranularity>("daily");

  // Table pagination & drawer state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedRecord, setSelectedRecord] = useState<LoginActivityRecord | null>(null);

  // Ban modal state
  const [banningRecord, setBanningRecord] = useState<LoginActivityRecord | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banning, setBanning] = useState(false);

  const fetchActivities = useCallback(
    async (showFeedback = false) => {
      if (!token) return;
      try {
        setLoading(true);
        setError("");
        const result = await getLoginActivities(token);
        setRecords(result.items);
        setLastRefreshedAt(result.fetchedAt);
        if (showFeedback) {
          setRefreshFeedback(`Synced ${result.items.length} login activity record${result.items.length === 1 ? "" : "s"}.`);
          window.setTimeout(() => setRefreshFeedback(""), 3200);
        }
      } catch (err) {
        console.error("Failed to fetch login activities:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load login activity and security logs."
        );
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    getLoginActivities(token, controller.signal)
      .then((result) => {
        setRecords(result.items);
        setLastRefreshedAt(result.fetchedAt);
        setError("");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("Failed to fetch login activities:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load login activity and security logs."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    // Listen for ban status changes from customers page
    const handleBanStatusChange = (event: CustomEvent) => {
      const { userId, isBanned } = event.detail;
      setRecords((prev) =>
        prev.map((r) => (r.user_id === userId ? { ...r, is_banned: isBanned } : r))
      );
    };

    window.addEventListener('userBanStatusChanged', handleBanStatusChange as EventListener);

    return () => {
      controller.abort();
      window.removeEventListener('userBanStatusChanged', handleBanStatusChange as EventListener);
    };
  }, [token]);

  // Debounce email search input (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) => {
        if (prev.emailQuery === searchInput) return prev;
        return { ...prev, emailQuery: searchInput };
      });
      setCurrentPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Dynamic authentication methods derived from backend records
  const availableAuthMethods = useMemo(() => {
    const set = new Set<string>();
    for (const rec of records) {
      if (rec.auth_method && rec.auth_method.trim()) {
        set.add(rec.auth_method.trim().toLowerCase());
      }
    }
    return Array.from(set).sort();
  }, [records]);

  const hasBlockedRecords = useMemo(
    () => records.some((rec) => normalizeLoginStatus(rec.status) === "blocked"),
    [records]
  );

  // Filtered dataset shared across KPIs, charts, insights, and table so totals always match
  const filteredRecords = useMemo(
    () => filterLoginActivities(records, filters),
    [records, filters]
  );

  const kpis = useMemo(() => computeSecurityKpis(filteredRecords), [filteredRecords]);

  const activityTrends = useMemo(
    () => computeTimeTrends(filteredRecords, trendGranularity),
    [filteredRecords, trendGranularity]
  );

  const suspiciousTrends = useMemo(
    () => computeTimeTrends(filteredRecords, suspiciousGranularity),
    [filteredRecords, suspiciousGranularity]
  );

  const authMethodDistribution = useMemo(
    () => computeAuthMethodDistribution(filteredRecords),
    [filteredRecords]
  );

  const securityInsights = useMemo(
    () => computeSecurityInsights(filteredRecords),
    [filteredRecords]
  );

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedRecords = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredRecords.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredRecords, safeCurrentPage]);

  // Filter update helpers
  const updateFilter = <K extends keyof LoginActivityFilters>(
    key: K,
    value: LoginActivityFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const handleDatePresetChange = (preset: DateRangePreset) => {
    setFilters((prev) => ({
      ...prev,
      datePreset: preset,
      startDate: preset === "custom" ? prev.startDate : "",
      endDate: preset === "custom" ? prev.endDate : "",
    }));
    setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setFilters(DEFAULT_FILTERS);
    setCurrentPage(1);
  };

  const handleBanUser = (record: LoginActivityRecord) => {
    if (!record.user_id) {
      setError("Cannot ban this user - no user ID available.");
      return;
    }
    setBanningRecord(record);
    setBanReason("");
  };

  const confirmBanUser = async () => {
    if (!token || !banningRecord || !banningRecord.user_id) return;

    const reason = banReason.trim();
    if (reason.length < 5) {
      setError("Please provide a reason with at least 5 characters.");
      return;
    }

    try {
      setBanning(true);
      setError("");

      await banUserAccount(token, banningRecord.user_id, reason);

      setRecords((prev) =>
        prev.map((r) =>
          r.id === banningRecord.id ? { ...r, is_banned: true } : r
        )
      );

      setRefreshFeedback(`User "${banningRecord.email}" has been banned.`);
      window.setTimeout(() => setRefreshFeedback(""), 4000);

      setBanningRecord(null);
      setBanReason("");

      // Dispatch event to sync with customers page
      window.dispatchEvent(new CustomEvent('userBanStatusChanged', { detail: { userId: banningRecord.user_id, isBanned: true } }));
    } catch (err) {
      console.error("Failed to ban user:", err);
      setError(err instanceof Error ? err.message : "Failed to ban user.");
    } finally {
      setBanning(false);
    }
  };

  const handleReinstateUser = async (record: LoginActivityRecord) => {
    if (!token || !record.user_id) return;

    try {
      setBanning(true);
      setError("");

      await reinstateUserAccount(token, record.user_id);

      setRecords((prev) =>
        prev.map((r) => (r.id === record.id ? { ...r, is_banned: false } : r))
      );

      setRefreshFeedback(`User "${record.email}" has been reinstated.`);
      window.setTimeout(() => setRefreshFeedback(""), 4000);

      // Dispatch event to sync with customers page
      window.dispatchEvent(new CustomEvent('userBanStatusChanged', { detail: { userId: record.user_id, isBanned: false } }));
    } catch (err) {
      console.error("Failed to reinstate user:", err);
      setError(err instanceof Error ? err.message : "Failed to reinstate user.");
    } finally {
      setBanning(false);
    }
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];

    if (filters.emailQuery.trim()) {
      chips.push({
        key: "email",
        label: `Email: "${filters.emailQuery.trim()}"`,
        onRemove: () => {
          setSearchInput("");
          updateFilter("emailQuery", "");
        },
      });
    }
    if (filters.status !== "all") {
      chips.push({
        key: "status",
        label: `Status: ${filters.status.charAt(0).toUpperCase() + filters.status.slice(1)}`,
        onRemove: () => updateFilter("status", "all"),
      });
    }
    if (filters.authMethod !== "all") {
      chips.push({
        key: "authMethod",
        label: `Method: ${formatAuthMethodLabel(filters.authMethod)}`,
        onRemove: () => updateFilter("authMethod", "all"),
      });
    }
    if (filters.suspicious !== "all") {
      chips.push({
        key: "suspicious",
        label:
          filters.suspicious === "suspicious" ? "Suspicious Only" : "Normal Activity Only",
        onRemove: () => updateFilter("suspicious", "all"),
      });
    }
    if (filters.datePreset !== "all") {
      const dateLabel =
        filters.datePreset === "custom"
          ? `Date: ${filters.startDate || "Start"} → ${filters.endDate || "Now"}`
          : filters.datePreset === "24h"
            ? "Date: Last 24 Hours"
            : filters.datePreset === "7d"
              ? "Date: Last 7 Days"
              : "Date: Last 30 Days";
      chips.push({
        key: "date",
        label: dateLabel,
        onRemove: () => handleDatePresetChange("all"),
      });
    }

    return chips;
  }, [filters]);

  const hasActiveFilters = activeFilterChips.length > 0;

  return (
    <div className="main-content security-dashboard-root">
      {/* 1. DASHBOARD HEADER */}
      <div className="view-header sec-header">
        <div className="view-title-wrap">
          <span className="view-eyebrow">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            Super Admin Security Monitoring
          </span>

          <div className="sec-title-row">
            <div className="sec-header-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </svg>
            </div>
            <div>
              <h1 className="view-title">Login Activity &amp; Security Logs</h1>
              <p className="view-description">
                Monitor authentication activity, identify suspicious login attempts, and track account access across the platform.
              </p>
            </div>
          </div>
        </div>

        <div className="sec-header-actions">
          <div className="sec-refresh-meta">
            <span className="sec-refresh-label">Last refreshed</span>
            <span className="sec-refresh-time">
              {lastRefreshedAt ? formatDateTime(lastRefreshedAt) : loading ? "Syncing..." : "—"}
            </span>
          </div>

          <button
            type="button"
            className="primary-btn"
            onClick={() => fetchActivities(true)}
            disabled={loading}
            title="Refresh login activity records and security analytics"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={loading ? "spin-icon" : ""}
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            <span>{loading ? "Refreshing..." : "Refresh Logs"}</span>
          </button>
        </div>
      </div>

      {/* FEEDBACK & ERROR BANNERS */}
      {refreshFeedback && (
        <div className="toast-banner success" role="status">
          <span>✓ {refreshFeedback}</span>
          <button
            type="button"
            className="sec-banner-close"
            onClick={() => setRefreshFeedback("")}
            aria-label="Dismiss message"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="toast-banner error" role="alert">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span>⚠ {error}</span>
          </div>
          <button
            type="button"
            className="sec-retry-btn"
            onClick={() => fetchActivities(true)}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. KPI SUMMARY CARDS */}
      <section aria-label="Security KPI Summary" className="metrics-strip-four sec-kpi-grid">
        {/* Card 1: Total Login Attempts */}
        <div className="metric-strip-card sec-kpi-card">
          <div className="metric-icon-box teal">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" y1="12" x2="3" y2="12" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Total Login Attempts</span>
            {loading ? (
              <div className="sec-skeleton-shimmer sec-kpi-skel" />
            ) : (
              <span className="metric-strip-value">{kpis.totalAttempts.toLocaleString()}</span>
            )}
            <span className="metric-strip-sub">
              {hasActiveFilters ? `Filtered from ${records.length} fetched` : "Recorded authentication events"}
            </span>
          </div>
        </div>

        {/* Card 2: Successful Logins */}
        <div className="metric-strip-card sec-kpi-card">
          <div className="metric-icon-box emerald">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Successful Logins</span>
            {loading ? (
              <div className="sec-skeleton-shimmer sec-kpi-skel" />
            ) : (
              <span className="metric-strip-value" style={{ color: "var(--accent-emerald)" }}>
                {kpis.successfulLogins.toLocaleString()}
              </span>
            )}
            <span className="metric-strip-sub">
              {loading ? "—" : `${kpis.successRate}% of filtered attempts`}
            </span>
          </div>
        </div>

        {/* Card 3: Failed Login Attempts */}
        <div className="metric-strip-card sec-kpi-card">
          <div className="metric-icon-box rose">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Failed Login Attempts</span>
            {loading ? (
              <div className="sec-skeleton-shimmer sec-kpi-skel" />
            ) : (
              <span className="metric-strip-value" style={{ color: "var(--accent-rose)" }}>
                {kpis.failedLogins.toLocaleString()}
              </span>
            )}
            <span className="metric-strip-sub">
              {loading
                ? "—"
                : kpis.blockedAttempts > 0
                  ? `${kpis.failureRate}% failed · ${kpis.blockedAttempts} blocked`
                  : `${kpis.failureRate}% failure rate`}
            </span>
          </div>
        </div>

        {/* Card 4: Suspicious Activities */}
        <div className="metric-strip-card sec-kpi-card">
          <div className="metric-icon-box amber">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="metric-strip-info">
            <span className="metric-strip-label">Suspicious Activities</span>
            {loading ? (
              <div className="sec-skeleton-shimmer sec-kpi-skel" />
            ) : (
              <span className="metric-strip-value" style={{ color: "var(--accent-amber)" }}>
                {kpis.suspiciousActivities.toLocaleString()}
              </span>
            )}
            <span className="metric-strip-sub">
              {loading ? "—" : `${kpis.suspiciousRate}% flagged for review`}
            </span>
          </div>
        </div>
      </section>

      {/* 3. SECURITY ANALYTICS & INTERACTIVE CHARTS */}
      <section aria-label="Security Analytics Charts" className="sec-analytics-section">
        <div className="sec-section-title-bar">
          <div>
            <h2 className="sec-section-heading">Security Analytics</h2>
            <p className="sec-section-sub">
              Interactive visualizations synchronized with your active search and filter criteria.
            </p>
          </div>
          <span className="sec-pill-neutral">
            {filteredRecords.length} event{filteredRecords.length === 1 ? "" : "s"} analyzed
          </span>
        </div>

        <div className="sec-charts-grid">
          <LoginActivityTrendsChart
            data={activityTrends}
            granularity={trendGranularity}
            onGranularityChange={setTrendGranularity}
            datePreset={filters.datePreset}
            onDatePresetChange={handleDatePresetChange}
            loading={loading}
          />

          <LoginStatusDonutChart kpis={kpis} loading={loading} />

          <AuthMethodBarChart data={authMethodDistribution} loading={loading} />

          <SuspiciousActivityTrendsChart
            data={suspiciousTrends}
            granularity={suspiciousGranularity}
            onGranularityChange={setSuspiciousGranularity}
            datePreset={filters.datePreset}
            onDatePresetChange={handleDatePresetChange}
            loading={loading}
          />
        </div>

        {/* Additional Security Insights */}
        <SecurityInsightsSection insights={securityInsights} loading={loading} />
      </section>

      {/* 4. SEARCH, FILTER TOOLBAR & 5. LOGIN ACTIVITY DATA TABLE */}
      <section aria-label="Login Activity Records" className="content-card sec-table-card">
        <div className="admin-section-header sec-table-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <h2 className="admin-section-title">Authentication Audit Log</h2>
              <span className="count-pill">
                {filteredRecords.length} record{filteredRecords.length === 1 ? "" : "s"}
              </span>
            </div>
            <p className="admin-section-subtitle">
              Click any login event row to inspect device telemetry, IP details, and security signals.
            </p>
          </div>
        </div>

        {/* SEARCH AND FILTER TOOLBAR */}
        <div className="sec-filter-toolbar">
          <div className="sec-filter-row">
            {/* Debounced Email Search */}
            <div className="sec-search-wrap">
              <svg
                className="sec-search-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                className="sec-filter-input"
                placeholder="Search by email address..."
                aria-label="Search login logs by email address"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            {/* Login Status Filter */}
            <select
              className="sec-filter-select"
              aria-label="Filter by login status"
              value={filters.status}
              onChange={(e) => updateFilter("status", e.target.value as StatusFilterValue)}
            >
              <option value="all">All Statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
              {hasBlockedRecords && <option value="blocked">Blocked</option>}
            </select>

            {/* Auth Method Filter (Dynamic) */}
            <select
              className="sec-filter-select"
              aria-label="Filter by authentication method"
              value={filters.authMethod}
              onChange={(e) => updateFilter("authMethod", e.target.value)}
            >
              <option value="all">All Auth Methods</option>
              {availableAuthMethods.map((method) => (
                <option key={method} value={method}>
                  {formatAuthMethodLabel(method)}
                </option>
              ))}
            </select>

            {/* Suspicious Activity Filter */}
            <select
              className="sec-filter-select"
              aria-label="Filter by suspicious activity"
              value={filters.suspicious}
              onChange={(e) =>
                updateFilter("suspicious", e.target.value as SuspiciousFilterValue)
              }
            >
              <option value="all">All Risk Levels</option>
              <option value="suspicious">Suspicious Only</option>
              <option value="normal">Normal Only</option>
            </select>

            {/* Date Range Filter */}
            <select
              className="sec-filter-select"
              aria-label="Filter by date range"
              value={filters.datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value as DateRangePreset)}
            >
              <option value="all">All Dates</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="custom">Custom Date Range</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="secondary-btn sec-clear-btn"
                onClick={clearAllFilters}
              >
                Clear Filters
              </button>
            )}
          </div>

          {filters.datePreset === "custom" && (
            <div className="sec-custom-dates">
              <label className="sec-date-field">
                <span>From</span>
                <input
                  type="date"
                  className="sec-filter-select"
                  value={filters.startDate}
                  max={filters.endDate || undefined}
                  onChange={(e) => updateFilter("startDate", e.target.value)}
                />
              </label>
              <label className="sec-date-field">
                <span>To</span>
                <input
                  type="date"
                  className="sec-filter-select"
                  value={filters.endDate}
                  min={filters.startDate || undefined}
                  onChange={(e) => updateFilter("endDate", e.target.value)}
                />
              </label>
            </div>
          )}

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div className="sec-active-filters" aria-label="Active filters">
              <span className="sec-active-filters-label">Active filters:</span>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className="sec-active-chip"
                  onClick={chip.onRemove}
                  title="Remove filter"
                >
                  <span>{chip.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* DATA TABLE */}
        <div className="sec-table-responsive">
          <table className="custom-table sec-audit-table">
            <thead>
              <tr>
                <th>Email Address</th>
                <th>Authentication Method</th>
                <th>IP Address</th>
                <th>Device & Environment</th>
                <th>Login Status</th>
                <th>Failure Reason</th>
                <th>Date &amp; Time</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`}>
                    {Array.from({ length: 8 }).map((__, colIdx) => (
                      <td key={`skel-${idx}-${colIdx}`}>
                        <div
                          className="sec-skeleton-shimmer"
                          style={{
                            height: 14,
                            width: colIdx === 0 ? "150px" : colIdx === 9 ? "68px" : "86px",
                            borderRadius: 6,
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              ) : error && records.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <div className="table-empty-state">
                      <h3 style={{ fontWeight: 700, marginBottom: 6 }}>
                        Unable to load security logs
                      </h3>
                      <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginBottom: 14 }}>
                        {error}
                      </p>
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => fetchActivities(true)}
                      >
                        Retry Request
                      </button>
                    </div>
                  </td>
                </tr>
              ) : paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <div className="table-empty-state">
                      <div className="empty-illustration">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      </div>
                      <h3 style={{ fontWeight: 700, marginBottom: 4 }}>
                        {records.length === 0
                          ? "No login activity recorded yet"
                          : "No matching login records"}
                      </h3>
                      <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginBottom: 14 }}>
                        {records.length === 0
                          ? "Authentication events will appear here as users and admins sign in."
                          : "Try adjusting or clearing your active search and filter criteria."}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={clearAllFilters}
                        >
                          Clear All Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((record) => {
                  const statusBucket = normalizeLoginStatus(record.status);
                  const failureIndicator = classifyFailureIndicator(record);
                  const isRepeatedEmail = securityInsights.repeatedFailedEmails.has(
                    record.email.trim().toLowerCase()
                  );
                  const browserText =
                    record.browser && record.browser !== "Unknown"
                      ? record.browser_version && record.browser_version !== "Unknown"
                        ? `${record.browser} ${record.browser_version}`
                        : record.browser
                      : "Not available";

                  return (
                    <tr
                      key={record.id}
                      className={record.is_suspicious ? "sec-row-suspicious" : undefined}
                      onClick={() => setSelectedRecord(record)}
                      style={{ cursor: "pointer" }}
                      title="Click to inspect full login activity details"
                    >
                      {/* 1. Email Address */}
                      <td>
                        <div className="sec-email-cell">
                          <span className="sec-email-primary">{record.email}</span>
                          <div className="sec-email-badges">
                            {record.super_admin_id && (
                              <span className="sec-badge role-sa">Super Admin</span>
                            )}
                            {record.is_banned && (
                              <span className="sec-badge" style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}>BANNED</span>
                            )}
                            {record.is_suspicious && (
                              <span className="sec-badge suspicious">Suspicious</span>
                            )}
                            {isRepeatedEmail && statusBucket !== "success" && (
                              <span className="sec-badge warning">Repeated Fails</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Authentication Method */}
                      <td>
                        <span className="sec-icon-cell">
                          <AuthMethodIcon method={record.auth_method} />
                          <span>{formatAuthMethodLabel(record.auth_method)}</span>
                        </span>
                      </td>

                      {/* 3. IP Address */}
                      <td>
                        {record.ip_address ? (
                          <code className="sec-mono-chip">{record.ip_address}</code>
                        ) : (
                          <span className="sec-muted-na">Not available</span>
                        )}
                      </td>

                      {/* 4. Device and Environment */}
                      <td>
                        <div className="sec-environment-cell">
                          {/* Browser */}
                          <div className="sec-env-item">
                            <div className="sec-env-icon-box">
                              <BrowserIcon browser={record.browser} />
                            </div>
                            <div className="sec-env-content">
                              <span className="sec-env-label">Browser</span>
                              <span className={browserText === "Not available" ? "sec-env-value muted" : "sec-env-value"}>
                                {browserText}
                              </span>
                            </div>
                          </div>

                          {/* OS */}
                          <div className="sec-env-item">
                            <div className="sec-env-icon-box">
                              <OSIcon os={record.os} />
                            </div>
                            <div className="sec-env-content">
                              <span className="sec-env-label">OS</span>
                              <span className={record.os && record.os !== "Unknown" ? "sec-env-value" : "sec-env-value muted"}>
                                {record.os && record.os !== "Unknown" ? record.os : "Not available"}
                              </span>
                            </div>
                          </div>

                          {/* Device */}
                          <div className="sec-env-item">
                            <div className="sec-env-icon-box">
                              <DeviceIcon device={record.device} />
                            </div>
                            <div className="sec-env-content">
                              <span className="sec-env-label">Device</span>
                              <span className={record.device && record.device !== "Unknown" ? "sec-env-value" : "sec-env-value muted"}>
                                {record.device && record.device !== "Unknown" ? record.device : "Not available"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 6. Login Status */}
                      <td>
                        <span className={`sec-badge ${statusBucket}`}>
                          {statusBucket === "success"
                            ? "Success"
                            : statusBucket === "blocked"
                              ? "Blocked"
                              : statusBucket === "failed"
                                ? "Failed"
                                : record.status}
                        </span>
                      </td>

                      {/* 7. Failure Reason */}
                      <td>
                        {record.failure_reason ? (
                          <div className="sec-reason-cell">
                            <span className="sec-reason-text" title={record.failure_reason}>
                              {record.failure_reason}
                            </span>
                            {failureIndicator === "blocked" && (
                              <span className="sec-indicator-tag danger">Blocked</span>
                            )}
                            {failureIndicator === "inactive" && (
                              <span className="sec-indicator-tag warning">Inactive</span>
                            )}
                            {failureIndicator === "invalid_credentials" && (
                              <span className="sec-indicator-tag neutral">Invalid Creds</span>
                            )}
                          </div>
                        ) : (
                          <span className="sec-muted-na">—</span>
                        )}
                      </td>

                      {/* 8. Date & Time */}
                      <td>
                        <span className="sec-date-cell">{formatDateTime(record.created_at)}</span>
                      </td>

                      {/* 9. Actions */}
                      <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", alignItems: "center" }}>
                          {record.user_id && (
                            <>
                              {record.is_banned ? (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  title="Reinstate user"
                                  style={{ color: "var(--accent-emerald)" }}
                                  onClick={() => handleReinstateUser(record)}
                                  disabled={banning}
                                >
                                  <span>Reinstate</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="table-action-btn"
                                  title="Ban user"
                                  style={{ color: "var(--accent-amber)" }}
                                  onClick={() => handleBanUser(record)}
                                >
                                  <span>Ban</span>
                                </button>
                              )}
                            </>
                          )}
                          <button
                            type="button"
                            className="plan-preview-btn"
                            onClick={() => setSelectedRecord(record)}
                          >
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION FOOTER */}
        <div className="table-footer">
          <span style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
            Showing{" "}
            <strong>
              {filteredRecords.length === 0 ? 0 : (safeCurrentPage - 1) * PAGE_SIZE + 1}
              {"–"}
              {Math.min(safeCurrentPage * PAGE_SIZE, filteredRecords.length)}
            </strong>{" "}
            of <strong>{filteredRecords.length}</strong> record{filteredRecords.length === 1 ? "" : "s"}
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="secondary-btn"
              disabled={safeCurrentPage <= 1 || loading}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </button>

            <span style={{ fontSize: "0.82rem", color: "var(--text-muted)", padding: "0 6px" }}>
              Page {safeCurrentPage} of {totalPages}
            </span>

            <button
              type="button"
              className="secondary-btn"
              disabled={safeCurrentPage >= totalPages || loading}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* 6. LOGIN ACTIVITY DETAILS DRAWER */}
      <LoginActivityDetailsDrawer
        record={selectedRecord}
        isRepeatedFailureAccount={
          selectedRecord
            ? securityInsights.repeatedFailedEmails.has(
              selectedRecord.email.trim().toLowerCase()
            )
            : false
        }
        onClose={() => setSelectedRecord(null)}
      />

      {/* BAN USER CONFIRMATION MODAL */}
      {banningRecord && (
        <div
          className="modal-backdrop"
          onClick={() => !banning && setBanningRecord(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ban-user-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-banner">
              <div className="modal-header-top">
                <span className="modal-badge" style={{ background: "#fef3c7", color: "#92400e" }}>
                  Ban Account
                </span>
                <button
                  className="modal-close-btn"
                  onClick={() => setBanningRecord(null)}
                  disabled={banning}
                >
                  ✕
                </button>
              </div>
              <h2 className="modal-title">Ban User Account</h2>
              <p className="modal-subtitle">
                This action will prevent the user from logging in to their account.
              </p>
            </div>

            <form className="modal-form" onSubmit={(e) => { e.preventDefault(); confirmBanUser(); }}>
              <div className="form-field">
                <label className="form-label">
                  <span>User Email</span>
                </label>
                <div
                  style={{
                    padding: "12px",
                    background: "#f9fafb",
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    fontWeight: 600,
                    fontSize: "0.95rem",
                  }}
                >
                  {banningRecord.email}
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
                  The user will not be able to log in while banned. This action can be reversed.
                </span>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setBanningRecord(null)}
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
