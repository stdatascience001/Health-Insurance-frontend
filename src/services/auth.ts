const API_URL = (import.meta.env.VITE_API_BASE_URL || "/api");

// We added this class so the frontend can understand why the login failed, not just display the error message.
export class AuthApiError extends Error {
  status: number;
  lockoutSeconds?: number;
  constructor(message: string, status: number, lockoutSeconds?: number) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.lockoutSeconds = lockoutSeconds;
  }
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  phone?: string | null;
  password: string;
  confirm_password: string;
}

export interface RegisterResponse {
  message: string;
  customer_id: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
}
export interface GoogleLoginRequest {
  credential: string;
}

export interface CustomerProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  created_at: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "customer" | "super_admin";
  customer?: CustomerProfile | null;
}

export const registerUser = async (data: RegisterRequest): Promise<RegisterResponse> => {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    let errorMsg = resData.detail || "Registration failed.";
    if (Array.isArray(resData.detail)) {
      errorMsg = resData.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(", ");
    }
    throw new Error(errorMsg);
  }

  return resData;
};

export const loginUser = async (
  data: LoginRequest
): Promise<UnifiedLoginResponse> => {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    let errorMsg = resData.detail || "Invalid email or password.";

    if (Array.isArray(resData.detail)) {
      errorMsg = resData.detail
        .map((d: { msg?: string }) => d.msg)
        .filter(Boolean)
        .join(", ");
    }

    const retryAfter = response.headers.get("Retry-After");

    throw new AuthApiError(
      errorMsg,
      response.status,
      retryAfter ? Number(retryAfter) : undefined
    );
  }

  return resData;
};

export const googleLoginUser = async (
  data: GoogleLoginRequest
): Promise<LoginResponse> => {
  const response = await fetch(`${API_URL}/auth/google`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    let errorMsg = resData.detail || "Google login failed.";

    if (Array.isArray(resData.detail)) {
      errorMsg = resData.detail
        .map((d: { msg?: string }) => d.msg)
        .filter(Boolean)
        .join(", ");
    }

    throw new Error(errorMsg);
  }

  return resData;
};

export const getMe = async (token: string): Promise<AuthUser> => {
  const response = await fetch(`${API_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMessage =
      typeof resData.detail === "string"
        ? resData.detail
        : "Failed to authenticate session.";

    throw new AuthApiError(errorMessage, response.status);
  }

  return resData;
};

export const updateMe = async (
  token: string,
  data: { full_name?: string; phone?: string | null }
): Promise<{ message: string; customer: CustomerProfile }> => {
  const response = await fetch(`${API_URL}/auth/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Failed to update profile.");
  }

  return resData;
};

export interface SuperAdminLoginChallengeResponse {
  message: string;
  challenge_token: string;
  available_methods: string[];
  setup_required: boolean;
}

export type UnifiedLoginResponse =
  | LoginResponse
  | SuperAdminLoginChallengeResponse;

export interface SuperAdminMFASetupResponse {
  message: string;
  qr_code: string;
}

export interface SuperAdminAuthResponse {
  access_token: string;
  token_type: string;
}

// Step 2: Generate Authenticator QR code
export const setupSuperAdminMFA = async (
  challengeToken: string
): Promise<SuperAdminMFASetupResponse> => {
  const response = await fetch(`${API_URL}/auth/super-admin/mfa/setup`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${challengeToken}`,
    },
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Unable to generate MFA QR code.");
  }

  return resData;
};

// Step 3: Verify initial Authenticator setup
export const verifySuperAdminMFASetup = async (
  challengeToken: string,
  code: string
): Promise<SuperAdminAuthResponse> => {
  const response = await fetch(`${API_URL}/auth/super-admin/mfa/verify-setup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${challengeToken}`,
    },
    body: JSON.stringify({ code }),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Authenticator setup verification failed.");
  }

  return resData;
};

// Step 4: Verify Authenticator during subsequent logins
export const verifySuperAdminMFA = async (
  challengeToken: string,
  code: string
): Promise<SuperAdminAuthResponse> => {
  const response = await fetch(`${API_URL}/auth/super-admin/verify-mfa`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${challengeToken}`,
    },
    body: JSON.stringify({ code }),
  });

  const resData = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(resData.detail || "Authenticator verification failed.");
  }

  return resData;
};

