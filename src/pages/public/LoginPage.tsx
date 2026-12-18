import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { loginUser, setupSuperAdminMFA, verifySuperAdminMFASetup, verifySuperAdminMFA, googleLoginUser, AuthApiError } from "../../services/auth";
import { GoogleLogin } from "@react-oauth/google";


const getLockoutStorageKey = (email: string) =>
  `healthInsuranceLoginLockout:${email.trim().toLowerCase()}`;

const BAN_NOTICE_KEY = "account_banned_notice";

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isLoginLocked, setIsLoginLocked] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [showErrorToast, setShowErrorToast] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    mfaCode?: string;
  }>({});

  const { login, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  //This will fetch the plan id after the login
  const searchParams = new URLSearchParams(location.search);
  const planId = searchParams.get("planId");

  //show password eye button
  const [showPassword, setShowPassword] = useState(false);

  const [authStep, setAuthStep] = useState<"login" | "setup" | "verify">("login");
  const [challengeToken, setChallengeToken] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [mfaCode, setMfaCode] = useState("");


  // Restore the countdown when the email is entered or the page is refreshed.
  useEffect(() => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) return;

    const storageKey = getLockoutStorageKey(normalizedEmail);
    const savedExpiry = localStorage.getItem(storageKey);

    if (!savedExpiry) {
      setLockoutSeconds(0);
      setIsLoginLocked(false);
      return;
    }

    const remainingSeconds = Math.ceil(
      (Number(savedExpiry) - Date.now()) / 1000
    );

    if (remainingSeconds > 0) {
      setLockoutSeconds(remainingSeconds);
      setIsLoginLocked(true);
    } else {
      localStorage.removeItem(storageKey);
      setLockoutSeconds(0);
      setIsLoginLocked(false);
    }
  }, [email]);

  // Update the countdown every second.
  // Update the countdown every second.
  useEffect(() => {
    if (lockoutSeconds <= 0) {
      setIsLoginLocked(false);
      return;
    }

    setIsLoginLocked(true);

    const timer = setInterval(() => {
      setLockoutSeconds((prev) => Math.max(prev - 1, 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [lockoutSeconds > 0]);

  // Synchronize lockout changes across browser tabs.
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail) return;

      const storageKey = getLockoutStorageKey(normalizedEmail);

      if (event.key !== storageKey) return;

      if (!event.newValue) {
        setLockoutSeconds(0);
        setIsLoginLocked(false);
        return;
      }

      const remainingSeconds = Math.ceil(
        (Number(event.newValue) - Date.now()) / 1000
      );

      if (remainingSeconds > 0) {
        setLockoutSeconds(remainingSeconds);
        setIsLoginLocked(true);
      } else {
        setLockoutSeconds(0);
        setIsLoginLocked(false);
        localStorage.removeItem(storageKey);
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [email]);
  // Message disapprea after 3 seconds
  useEffect(() => {
    if (!error) {
      setShowErrorToast(false);
      return;
    }

    setShowErrorToast(true);

    const hideTimer = setTimeout(() => {
      setShowErrorToast(false);
    }, 2700);

    const clearTimer = setTimeout(() => {
      setError("");
    }, 3000);

    return () => {
      clearTimeout(hideTimer);
      clearTimeout(clearTimer);
    };
  }, [error]);

  useEffect(() => {
    const banMessage = sessionStorage.getItem(BAN_NOTICE_KEY);

    if (banMessage) {
      sessionStorage.removeItem(BAN_NOTICE_KEY);
      setError(banMessage);
    }
  }, []);

  // If already authenticated, redirect to appropriate portal
  React.useEffect(() => {
    if (isAuthenticated) {
      if (isAdmin) {
        navigate("/admin/dashboard", { replace: true });
      } else if (planId) {
        navigate(`/customer/apply?planId=${planId}`, {
          replace: true,
        });
      } else {
        navigate("/customer/dashboard", { replace: true });
      }
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const validateLoginForm = () => {
    const errors: {
      email?: string;
      password?: string;
    } = {};

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Password is required.";
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoginLocked || lockoutSeconds > 0) {
      return;
    }
    setError("");

    if (!validateLoginForm()) {
      return;
    }

    try {
      setLoading(true);
      const res = await loginUser({
        email: email.trim().toLowerCase(),
        password,
      });

      if ("challenge_token" in res) {
        setChallengeToken(res.challenge_token);

        if (res.setup_required) {
          // First-time login: generate Authenticator QR code
          const setupResponse = await setupSuperAdminMFA(res.challenge_token);

          setQrCode(setupResponse.qr_code);
          setAuthStep("setup");
        } else {
          // Subsequent login: ask for Authenticator code
          setAuthStep("verify");
        }

        return;
      }

      // Customer/Admin authentication
      const loggedInUser = await login(res.access_token);

      // Check destination from location.state if user was redirected from protected route
      const destination = (location.state as { from?: { pathname?: string } })?.from?.pathname;

      if (loggedInUser.role === "admin") {
        if (destination && destination.startsWith("/admin")) {
          navigate(destination, { replace: true });
        } else {
          navigate("/admin/dashboard", { replace: true });
        }
      } else {
        if (planId) {
          navigate(`/customer/apply?planId=${planId}`, {
            replace: true,
          });
        } else if (destination && destination.startsWith("/customer")) {
          navigate(destination, { replace: true });
        } else {
          navigate("/customer/dashboard", { replace: true });
        }
      }
    } catch (err) {
      console.error("Login failed:", err);

      if (err instanceof AuthApiError && err.status === 429) {
        const seconds = err.lockoutSeconds ?? 0;

        if (seconds > 0) {
          const expiryTime = Date.now() + seconds * 1000;

          localStorage.setItem(
            getLockoutStorageKey(email),
            expiryTime.toString()
          );

          setIsLoginLocked(true);
          setLockoutSeconds(seconds);
        }

        setError(err.message);
      } else {
        setError(
          err instanceof Error ? err.message : "Invalid email or password."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credential: string) => {
    setError("");

    try {
      setLoading(true);

      // Send Google's ID token to FastAPI
      const res = await googleLoginUser({
        credential,
      });

      // Authenticate using your existing AuthContext
      await login(res.access_token);

      // Redirect customer to the appropriate page
      if (planId) {
        navigate(`/customer/apply?planId=${planId}`, {
          replace: true,
        });
      } else {
        navigate("/customer/dashboard", {
          replace: true,
        });
      }

    } catch (err) {
      console.error("Google login failed:", err);
      setError(
        err instanceof Error ? err.message : "Google login failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerification = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError("");

    if (!mfaCode.trim()) {
      setError("Please enter your Authenticator code.");
      return;
    }

    try {
      setLoading(true);

      const response =
        authStep === "setup"
          ? await verifySuperAdminMFASetup(challengeToken, mfaCode)
          : await verifySuperAdminMFA(challengeToken, mfaCode);

      // Store the Super Admin token through the same mechanism as Admin/Customer
      await login(response.access_token);

      // Navigate to the shared admin dashboard
      navigate("/admin/dashboard", { replace: true });
    } catch (err) {
      console.error("MFA verification failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "calc(100vh - 120px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem 1rem",
      }}
    >
      <div
        className="modal-card"
        style={{
          maxWidth: "460px",
          width: "100%",
          boxShadow: "var(--shadow-xl)",
          border: "1px solid var(--border-light)",
        }}
      >
        <div className="modal-header-banner">
          <div className="modal-header-top">
            <span className="modal-badge">Secure Authentication</span>
          </div>
          <h1 className="modal-title" style={{ fontSize: "1.45rem" }}>
            Sign In to Health Care
          </h1>
          <p className="modal-subtitle">
            Access your insurance policy portal or administrator dashboard.
          </p>
        </div>

        <form
          className="modal-form"
          noValidate
          onSubmit={authStep === "login" ? handleSubmit : handleMfaVerification}
        >
          {error && (
            <div
              className="toast-banner error"
              style={{
                position: "fixed",
                top: "20px",
                right: "20px",
                zIndex: 9999,
                width: "auto",
                minWidth: "280px",
                maxWidth: "400px",
                margin: 0,
                boxShadow: "0 4px 15px rgba(0,0,0,0.15)",

                opacity: showErrorToast ? 1 : 0,
                transform: showErrorToast
                  ? "translateY(0)"
                  : "translateY(-15px)",
                transition: "opacity 300ms ease, transform 300ms ease",
                pointerEvents: showErrorToast ? "auto" : "none",
              }}
            >
              <span>⚠ {error}</span>

              <button
                type="button"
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
          {/* Timeout error  */}
          {isLoginLocked && (
            <div style={{ color: "#ff0000d8", textAlign: "center", fontWeight: 600 }}>
              Try again after{" "}
              {Math.floor(lockoutSeconds / 60)
                .toString()
                .padStart(2, "0")}
              :
              {(lockoutSeconds % 60).toString().padStart(2, "0")}
            </div>
          )}

          {authStep === "login" ? (
            <>

              <div className="form-field">
                <label className="form-label">
                  <span>Email Address</span>
                  <span className="label-required">* Required</span>
                </label>
                <div className="input-with-icon">
                  <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="name@example.com"
                    value={email}
                    disabled={loading}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, email: "" }));
                    }}
                    required
                    autoFocus
                  />
                </div>
                {fieldErrors.email && (
                  <small style={{ color: "red", fontSize: "0.8rem" }}>
                    {fieldErrors.email}
                  </small>
                )}
              </div>

              <div className="form-field">
                <label className="form-label">
                  <span>Password</span>
                  <span className="label-required">* Required</span>
                </label>
                <div className="input-with-icon">
                  <svg className="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    type={showPassword ? "text" : "password"}
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    disabled={loading}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, password: "" }));
                    }}
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      // Eye icon (password visible)
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    ) : (
                      // Eye-off icon (password hidden)
                      <svg
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M3 3l18 18" />
                        <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                        <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 9 4 10 7-0.4 1.3-1.4 2.7-2.7 3.7" />
                        <path d="M6.2 6.2C4.1 7.4 2.6 9.3 2 12c1 3 5 7 10 7 1 0 2-.2 2.9-.5" />
                      </svg>
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <small style={{ color: "red", fontSize: "0.8rem" }}>
                    {fieldErrors.password}
                  </small>
                )}
              </div>
              <GoogleLogin
                onSuccess={(credentialResponse) => {
                  if (credentialResponse.credential) {
                    handleGoogleSuccess(credentialResponse.credential);
                  } else {
                    setError("Google did not return an authentication token.");
                  }
                }}
                onError={() => {
                  setError("Google Login Failed. Please try again.");
                }}
                useOneTap={false}
                theme="outline"
                size="large"
              />
              <div style={{ marginTop: "0.5rem" }}>
                <button
                  type="submit"
                  className="primary-btn"
                  style={{ width: "100%", justifyContent: "center", padding: "12px" }}
                  disabled={loading}
                >
                  {loading ? "Authenticating..." : "Sign In →"}
                </button>
              </div>
              <div
                style={{
                  textAlign: "center",
                  marginTop: "0.5rem",
                  paddingTop: "1rem",
                  borderTop: "1px solid var(--border-subtle)",
                  fontSize: "0.85rem",
                  color: "var(--text-muted)",
                }}
              >
                Don't have an account?{" "}
                <Link
                  to={planId ? `/register?planId=${planId}` : "/register"}
                  style={{ color: "var(--primary-600)", fontWeight: 700, textDecoration: "none" }}
                >
                  Register as Customer
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="form-field">
                <h3>
                  {authStep === "setup"
                    ? "Set Up Authenticator"
                    : "Verify Your Identity"}
                </h3>

                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  {authStep === "setup"
                    ? "Scan this QR code using your Authenticator app."
                    : "Enter the six-digit code from your Authenticator app."}
                </p>
              </div>

              {authStep === "setup" && qrCode && (
                <div style={{ textAlign: "center", margin: "1rem 0" }}>
                  <img
                    src={qrCode}
                    alt="Authenticator QR Code"
                    style={{ width: "220px", maxWidth: "100%" }}
                  />
                </div>
              )}

              <div className="form-field">
                <label className="form-label">
                  Authenticator Code
                </label>

                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter 6-digit code"
                  value={mfaCode}
                  onChange={(e) =>
                    setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="primary-btn"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  padding: "12px",
                }}
                disabled={loading || mfaCode.length !== 6}
              >
                {loading ? "Verifying..." : "Verify & Continue →"}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
