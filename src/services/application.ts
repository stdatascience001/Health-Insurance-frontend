const API_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

export type ApplicationStatus = "pending" | "approved" | "rejected";

export type ChildInclusionCategory =
  | "initially_included"
  | "separately_added";

export interface ChildDependent {
  full_name: string;
  date_of_birth: string;
  gender: string;
  inclusion_category: ChildInclusionCategory;
}

export interface FamilyMember {
  full_name: string;
  date_of_birth: string;
  gender: string;
  relationship_type: string;
  disease_ids: string[];
  other_disease_description: string | null;
}

export interface FamilyMemberDisease {
  id: string | null;
  name: string;
  is_other_disease: boolean;
  other_disease_description: string | null;
  waiting_period_months: number;
}

export interface ApplicationFamilyMember {
  id: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  relationship_type: string;
  diseases: FamilyMemberDisease[];
}
export interface InsuranceApplication {
  id: string;
  customer_id: string;
  plan_id: string;
  plan_name: string;
  pricing_rule_id?: string | null;
  duration_months?: number | null;
  premium_frequency?: "annual" | "monthly" | null;
  primary_premium: string;
  child_premium: string;
  disease_premium: string;
  premium_amount: string;
  coverage_amount: string;
  date_of_birth: string;
  gender: string;
  address: string;
  nominee_name: string;
  nominee_relationship: string;
  nominee_dob: string | null;
  nominee_phone: string | null;
  medical_history: string | null;
  status: ApplicationStatus;
  rejection_reason: string | null;
  created_at: string;
  customer_name?: string;
  customer_email?: string;
  child_dependent?: ChildDependent | null;
  diseases?: { id: string | null; name: string; is_other_disease?: boolean; other_disease_description?: string | null; waiting_period_months: number }[];
  family_members?: ApplicationFamilyMember[];
}

export interface InsuranceApplicationCreate {
  plan_id: string;
  coverage_amount: number;
  premium_frequency: "annual" | "monthly";
  date_of_birth: string;
  gender: string;
  address: string;
  nominee_name: string;
  nominee_relationship: string;
  nominee_dob?: string | null;
  nominee_phone?: string | null;
  medical_history?: string | null;
  child_dependent?: ChildDependent | null;
  family_members?: FamilyMember[];
  disease_ids?: string[];
  other_disease_description?: string | null;
}

export interface ApplicationReview {
  status: "approved" | "rejected";
  rejection_reason?: string | null;
}

//Pagination application
export interface PaginatedApplications {
  items: InsuranceApplication[],
  total: number,
  page: number,
  limit: number,
  total_pages: number;
}

// Customer: Submit insurance application
export const createApplication = async (
  token: string,
  data: InsuranceApplicationCreate
): Promise<{ message: string; application: InsuranceApplication }> => {
  const response = await fetch(`${API_URL}/applications/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    let message = resData.detail || "Failed to submit application";
    if (Array.isArray(message)) {
      message = message
        .map((item: { msg?: string }) => item.msg)
        .filter(Boolean)
        .join(", ");
    }
    throw new Error(message || "Failed to submit application");
  }

  return resData;
};

// Customer: Fetch own applications
export const getMyApplications = async (
  token: string
): Promise<InsuranceApplication[]> => {
  const response = await fetch(`${API_URL}/applications/my`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to fetch applications");
  }

  return resData;
};

// Admin: Fetch all applications
export const getAllApplications = async (
  token: string,
  page: number = 1,
  limit: number = 10
): Promise<PaginatedApplications> => {
  const response = await fetch(
    `${API_URL}/applications/?page=${page}&limit=${limit}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to fetch applications");
  }

  return resData;
};

// Customer/Admin: Fetch individual application
export const getApplicationById = async (
  token: string,
  applicationId: string
): Promise<InsuranceApplication> => {
  const response = await fetch(
    `${API_URL}/applications/${applicationId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to fetch application details");
  }

  return resData;
};

// Admin: Approve or reject application
export const reviewApplication = async (
  token: string,
  applicationId: string,
  data: ApplicationReview
): Promise<{ message: string; application: InsuranceApplication }> => {
  const response = await fetch(
    `${API_URL}/applications/${applicationId}/review`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    }
  );

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to review application");
  }

  return resData;
};