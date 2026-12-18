const API_URL = import.meta.env.VITE_API_BASE_URL || "/api";

/**
 * Matches backend schema `LoginActivityResponse` in `backend/app/schemas/login_activity.py`.
 */
export interface LoginActivityRecord {
  id: string;
  user_id: string | null;
  super_admin_id: string | null;
  email: string;
  auth_method: string;
  status: string;
  failure_reason: string | null;
  ip_address: string | null;
  user_agent: string | null;
  browser: string;
  browser_version: string;
  os: string;
  device: string;
  is_suspicious: boolean;
  suspicious_reason: string | null;
  is_banned?: boolean;
  created_at: string;
}

export interface LoginActivityQueryParams {
  email?: string;
  status?: string;
  auth_method?: string;
  is_suspicious?: boolean;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}

export interface LoginActivityListResult {
  items: LoginActivityRecord[];
  total: number;
  fetchedAt: string;
}

/**
 * Fetches login activity records from the existing `/admin/login-activities` endpoint.
 * Note: The current backend endpoint returns `list[LoginActivityResponse]` (up to 100 latest records)
 * without server-side filter/pagination query parameters; filtering & pagination are applied
 * client-side on the fetched records until backend filtering/pagination endpoints are added.
 */
export const getLoginActivities = async (
  token: string,
  signal?: AbortSignal
): Promise<LoginActivityListResult> => {
  const response = await fetch(`${API_URL}/admin/login-activities`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const detail =
      typeof errorBody?.detail === "string"
        ? errorBody.detail
        : `Failed to fetch login activities (HTTP ${response.status}).`;
    throw new Error(detail);
  }

  const payload: unknown = await response.json();
  const fetchedAt = new Date().toISOString();

  if (Array.isArray(payload)) {
    return {
      items: payload as LoginActivityRecord[],
      total: payload.length,
      fetchedAt,
    };
  }

  if (
    payload &&
    typeof payload === "object" &&
    "items" in payload &&
    Array.isArray((payload as { items: unknown }).items)
  ) {
    const typed = payload as { items: LoginActivityRecord[]; total?: number };
    return {
      items: typed.items,
      total: typeof typed.total === "number" ? typed.total : typed.items.length,
      fetchedAt,
    };
  }

  throw new Error("Unexpected response format received from login activities API.");
};
