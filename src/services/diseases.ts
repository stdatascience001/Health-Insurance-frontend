const API_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

export interface Disease {
  id: string;
  name: string;
  waiting_period_months: number;
  is_active: boolean;
  created_at: string;
}

export interface DiseaseCreate {
  name: string;
  waiting_period_months: number;
}

// Customer: Get active diseases for application form
export const getActiveDiseases = async (token: string): Promise<Disease[]> => {
  const response = await fetch(`${API_URL}/admin/diseases/active`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to fetch active diseases");
  }

  return resData;
};

// Admin: Get all diseases
export const getAllDiseases = async (token: string): Promise<Disease[]> => {
  const response = await fetch(`${API_URL}/admin/diseases/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to fetch diseases");
  }

  return resData;
};

// Admin: Create a new disease
export const createDisease = async (
  token: string,
  data: DiseaseCreate
): Promise<Disease> => {
  const response = await fetch(`${API_URL}/admin/diseases/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to create disease");
  }

  return resData;
};

// Admin: Update disease status (activate/deactivate)
export const updateDiseaseStatus = async (
  token: string,
  diseaseId: string,
  isActive: boolean
): Promise<Disease> => {
  const response = await fetch(
    `${API_URL}/admin/diseases/${diseaseId}/status?is_active=${isActive}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to update disease status");
  }

  return resData;
};

// Admin: Update disease waiting period
export const updateDiseaseWaitingPeriod = async (
  token: string,
  diseaseId: string,
  waitingPeriodMonths: number
): Promise<Disease> => {
  const response = await fetch(
    `${API_URL}/admin/diseases/${diseaseId}/waiting-period`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ waiting_period_months: waitingPeriodMonths }),
    }
  );

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to update disease waiting period");
  }

  return resData;
};
