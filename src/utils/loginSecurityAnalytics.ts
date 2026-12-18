import type { LoginActivityRecord } from "../services/loginActivity";

export type DateRangePreset = "all" | "24h" | "7d" | "30d" | "custom";
export type TrendGranularity = "daily" | "weekly" | "monthly";
export type SuspiciousGranularity = "daily" | "weekly";
export type StatusFilterValue = "all" | "success" | "failed" | "blocked";
export type SuspiciousFilterValue = "all" | "suspicious" | "normal";

export interface LoginActivityFilters {
  emailQuery: string;
  status: StatusFilterValue;
  authMethod: string;
  suspicious: SuspiciousFilterValue;
  datePreset: DateRangePreset;
  startDate: string; // YYYY-MM-DD in local timezone
  endDate: string;   // YYYY-MM-DD in local timezone
}

export interface SecurityKpiSummary {
  totalAttempts: number;
  successfulLogins: number;
  failedLogins: number;
  blockedAttempts: number;
  suspiciousActivities: number;
  successRate: number;
  failureRate: number;
  suspiciousRate: number;
}

export interface TrendBucketPoint {
  key: string;
  label: string;
  fullLabel: string;
  success: number;
  failed: number;
  blocked: number;
  suspicious: number;
  total: number;
}

export interface CategoryCountItem {
  key: string;
  label: string;
  count: number;
  successCount?: number;
  failedCount?: number;
  percentage: number;
}

export interface SecurityInsightSummary {
  topFailedIps: CategoryCountItem[];
  topFailureReasons: CategoryCountItem[];
  browsers: CategoryCountItem[];
  operatingSystems: CategoryCountItem[];
  devices: CategoryCountItem[];
  repeatedFailedEmails: Set<string>;
}

export const DEFAULT_FILTERS: LoginActivityFilters = {
  emailQuery: "",
  status: "all",
  authMethod: "all",
  suspicious: "all",
  datePreset: "all",
  startDate: "",
  endDate: "",
};

/**
 * Normalizes backend status values into mutually exclusive buckets so no event is double-counted.
 */
export function normalizeLoginStatus(
  status: string | null | undefined
): "success" | "failed" | "blocked" | "other" {
  const normalized = (status || "").trim().toLowerCase();
  if (normalized === "success" || normalized === "succeeded") return "success";
  if (normalized === "blocked" || normalized === "locked") return "blocked";
  if (normalized === "failed" || normalized === "failure") return "failed";
  return "other";
}

/**
 * Detects whether a failed login reason indicates an account lockout / block / ban
 * (used purely for security indicator badges, separate from status bucket totals).
 */
export function classifyFailureIndicator(
  record: LoginActivityRecord
): "blocked" | "inactive" | "invalid_credentials" | "other" | null {
  const statusBucket = normalizeLoginStatus(record.status);
  const reason = (record.failure_reason || "").toLowerCase();

  if (statusBucket === "blocked") return "blocked";
  if (statusBucket !== "failed") return null;

  if (
    reason.includes("banned") ||
    reason.includes("blocked") ||
    reason.includes("locked") ||
    reason.includes("too many")
  ) {
    return "blocked";
  }

  if (
    reason.includes("inactive") ||
    reason.includes("deleted") ||
    reason.includes("disabled")
  ) {
    return "inactive";
  }

  if (
    reason.includes("invalid password") ||
    reason.includes("invalid credential") ||
    reason.includes("invalid authenticator") ||
    reason.includes("incorrect")
  ) {
    return "invalid_credentials";
  }

  return "other";
}

export function formatAuthMethodLabel(method: string | null | undefined): string {
  const raw = (method || "").trim();
  if (!raw) return "Unknown";
  const lower = raw.toLowerCase();
  if (lower === "password") return "Password";
  if (lower === "google") return "Google OAuth";
  if (lower === "authenticator" || lower === "totp") return "Authenticator MFA";
  if (lower === "mobile_otp" || lower === "otp") return "Mobile OTP";
  if (lower === "microsoft") return "Microsoft SSO";

  return raw
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function parseSafeDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats an ISO timestamp consistently in local timezone for display.
 */
export function formatDateTime(value: string | null | undefined): string {
  const date = parseSafeDate(value);
  if (!date) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateTimeDetailed(value: string | null | undefined): string {
  const date = parseSafeDate(value);
  if (!date) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(date);
}

/**
 * Computes inclusive local start/end Date bounds for the selected date range filter.
 */
export function getDateRangeBounds(
  filters: Pick<LoginActivityFilters, "datePreset" | "startDate" | "endDate">,
  now: Date = new Date()
): { start: Date | null; end: Date | null } {
  if (filters.datePreset === "all") {
    return { start: null, end: null };
  }

  if (filters.datePreset === "24h") {
    return {
      start: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      end: now,
    };
  }

  if (filters.datePreset === "7d") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  if (filters.datePreset === "30d") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 29);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  // Custom range using YYYY-MM-DD local day boundaries
  let start: Date | null = null;
  let end: Date | null = null;

  if (filters.startDate) {
    const [y, m, d] = filters.startDate.split("-").map(Number);
    if (y && m && d) {
      start = new Date(y, m - 1, d, 0, 0, 0, 0);
    }
  }

  if (filters.endDate) {
    const [y, m, d] = filters.endDate.split("-").map(Number);
    if (y && m && d) {
      end = new Date(y, m - 1, d, 23, 59, 59, 999);
    }
  }

  return { start, end };
}

/**
 * Applies all active dashboard filters consistently to the raw login activity records.
 */
export function filterLoginActivities(
  records: LoginActivityRecord[],
  filters: LoginActivityFilters
): LoginActivityRecord[] {
  const emailTerm = filters.emailQuery.trim().toLowerCase();
  const { start, end } = getDateRangeBounds(filters);

  return records.filter((record) => {
    if (emailTerm && !record.email.toLowerCase().includes(emailTerm)) {
      return false;
    }

    if (filters.status !== "all") {
      const normalized = normalizeLoginStatus(record.status);
      if (normalized !== filters.status) return false;
    }

    if (filters.authMethod !== "all") {
      if ((record.auth_method || "").toLowerCase() !== filters.authMethod.toLowerCase()) {
        return false;
      }
    }

    if (filters.suspicious === "suspicious" && !record.is_suspicious) {
      return false;
    }
    if (filters.suspicious === "normal" && record.is_suspicious) {
      return false;
    }

    if (start || end) {
      const createdDate = parseSafeDate(record.created_at);
      if (!createdDate) return false;
      if (start && createdDate < start) return false;
      if (end && createdDate > end) return false;
    }

    return true;
  });
}

/**
 * Computes exact KPI totals from filtered records without double-counting any event.
 */
export function computeSecurityKpis(records: LoginActivityRecord[]): SecurityKpiSummary {
  let successfulLogins = 0;
  let failedLogins = 0;
  let blockedAttempts = 0;
  let suspiciousActivities = 0;

  for (const record of records) {
    const statusBucket = normalizeLoginStatus(record.status);
    if (statusBucket === "success") successfulLogins += 1;
    else if (statusBucket === "blocked") blockedAttempts += 1;
    else if (statusBucket === "failed") failedLogins += 1;

    if (record.is_suspicious) suspiciousActivities += 1;
  }

  const totalAttempts = records.length;
  const pct = (part: number) =>
    totalAttempts > 0 ? Math.round((part / totalAttempts) * 1000) / 10 : 0;

  return {
    totalAttempts,
    successfulLogins,
    failedLogins,
    blockedAttempts,
    suspiciousActivities,
    successRate: pct(successfulLogins),
    failureRate: pct(failedLogins),
    suspiciousRate: pct(suspiciousActivities),
  };
}

function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getStartOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day; // Start week on Monday
  copy.setDate(copy.getDate() + diff);
  return copy;
}

/**
 * Aggregates login records into chronological buckets for Daily, Weekly, or Monthly views.
 * Every record falls into exactly one bucket so bucket totals sum to filtered records length.
 */
export function computeTimeTrends(
  records: LoginActivityRecord[],
  granularity: TrendGranularity
): TrendBucketPoint[] {
  const buckets = new Map<
    string,
    {
      sortKey: number;
      label: string;
      fullLabel: string;
      success: number;
      failed: number;
      blocked: number;
      suspicious: number;
      total: number;
    }
  >();

  for (const record of records) {
    const date = parseSafeDate(record.created_at);
    if (!date) continue;

    let key: string;
    let sortKey: number;
    let label: string;
    let fullLabel: string;

    if (granularity === "daily") {
      key = getLocalDayKey(date);
      const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      sortKey = dayStart.getTime();
      label = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(dayStart);
      fullLabel = new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(dayStart);
    } else if (granularity === "weekly") {
      const weekStart = getStartOfWeek(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      key = getLocalDayKey(weekStart);
      sortKey = weekStart.getTime();
      const fmtShort = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" });
      label = fmtShort.format(weekStart);
      fullLabel = `Week of ${fmtShort.format(weekStart)} – ${fmtShort.format(weekEnd)}`;
    } else {
      const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
      key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      sortKey = monthStart.getTime();
      label = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(monthStart);
      fullLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(monthStart);
    }

    const existing = buckets.get(key) ?? {
      sortKey,
      label,
      fullLabel,
      success: 0,
      failed: 0,
      blocked: 0,
      suspicious: 0,
      total: 0,
    };

    const statusBucket = normalizeLoginStatus(record.status);
    if (statusBucket === "success") existing.success += 1;
    else if (statusBucket === "blocked") existing.blocked += 1;
    else if (statusBucket === "failed") existing.failed += 1;

    if (record.is_suspicious) existing.suspicious += 1;
    existing.total += 1;

    buckets.set(key, existing);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[1].sortKey - b[1].sortKey)
    .map(([key, item]) => ({
      key,
      label: item.label,
      fullLabel: item.fullLabel,
      success: item.success,
      failed: item.failed,
      blocked: item.blocked,
      suspicious: item.suspicious,
      total: item.total,
    }));
}

/**
 * Computes dynamic authentication method distribution directly from backend records.
 */
export function computeAuthMethodDistribution(
  records: LoginActivityRecord[]
): CategoryCountItem[] {
  const counts = new Map<
    string,
    { count: number; successCount: number; failedCount: number }
  >();

  for (const record of records) {
    const methodKey = (record.auth_method || "unknown").trim().toLowerCase() || "unknown";
    const entry = counts.get(methodKey) ?? { count: 0, successCount: 0, failedCount: 0 };
    entry.count += 1;
    const status = normalizeLoginStatus(record.status);
    if (status === "success") entry.successCount += 1;
    else if (status === "failed" || status === "blocked") entry.failedCount += 1;
    counts.set(methodKey, entry);
  }

  const total = records.length;
  return Array.from(counts.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([key, stats]) => ({
      key,
      label: formatAuthMethodLabel(key),
      count: stats.count,
      successCount: stats.successCount,
      failedCount: stats.failedCount,
      percentage: total > 0 ? Math.round((stats.count / total) * 1000) / 10 : 0,
    }));
}

function toSortedTopList(
  map: Map<string, number>,
  totalDenominator: number,
  limit = 5
): CategoryCountItem[] {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => ({
      key,
      label: key,
      count,
      percentage:
        totalDenominator > 0 ? Math.round((count / totalDenominator) * 1000) / 10 : 0,
    }));
}

/**
 * Computes additional security insights from real backend fields (`ip_address`, `failure_reason`,
 * `browser`, `os`, `device`) without fabricating values.
 */
export function computeSecurityInsights(
  records: LoginActivityRecord[]
): SecurityInsightSummary {
  const failedIpMap = new Map<string, number>();
  const failureReasonMap = new Map<string, number>();
  const browserMap = new Map<string, number>();
  const osMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  const emailFailureCounts = new Map<string, number>();

  let failedOrBlockedCount = 0;
  let failureReasonCount = 0;

  for (const record of records) {
    const status = normalizeLoginStatus(record.status);
    if (status === "failed" || status === "blocked") {
      failedOrBlockedCount += 1;

      if (record.ip_address && record.ip_address.trim()) {
        const ip = record.ip_address.trim();
        failedIpMap.set(ip, (failedIpMap.get(ip) ?? 0) + 1);
      }

      if (record.failure_reason && record.failure_reason.trim()) {
        const reason = record.failure_reason.trim();
        failureReasonMap.set(reason, (failureReasonMap.get(reason) ?? 0) + 1);
        failureReasonCount += 1;
      }

      const emailKey = record.email.trim().toLowerCase();
      emailFailureCounts.set(emailKey, (emailFailureCounts.get(emailKey) ?? 0) + 1);
    }

    const browserName = record.browser?.trim() || "Unknown";
    browserMap.set(browserName, (browserMap.get(browserName) ?? 0) + 1);

    const osName = record.os?.trim() || "Unknown";
    osMap.set(osName, (osMap.get(osName) ?? 0) + 1);

    const deviceName = record.device?.trim() || "Unknown";
    deviceMap.set(deviceName, (deviceMap.get(deviceName) ?? 0) + 1);
  }

  const repeatedFailedEmails = new Set<string>();
  for (const [email, count] of emailFailureCounts.entries()) {
    if (count >= 3) {
      repeatedFailedEmails.add(email);
    }
  }

  return {
    topFailedIps: toSortedTopList(failedIpMap, failedOrBlockedCount, 5),
    topFailureReasons: toSortedTopList(failureReasonMap, failureReasonCount, 5),
    browsers: toSortedTopList(browserMap, records.length, 5),
    operatingSystems: toSortedTopList(osMap, records.length, 5),
    devices: toSortedTopList(deviceMap, records.length, 5),
    repeatedFailedEmails,
  };
}
