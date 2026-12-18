import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  getAvailablePlans,
  type Plan,
  type PlanPricingRule,
} from "../../services/plans";
import {
  createApplication,
  type ChildDependent,
  type ChildInclusionCategory,
  type FamilyMember,
  type InsuranceApplication,
  type InsuranceApplicationCreate,
} from "../../services/application";
import { getActiveDiseases, type Disease } from "../../services/diseases";

function calculateAgeFromDob(dob: string): number | null {
  if (!dob) return null;

  const parts = dob.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }

  const [year, month, day] = parts;
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  if (birthDate >= todayStart) {
    return null;
  }

  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }

  return age;
}

function findMatchingRule(
  plan: Plan | null,
  age: number | null,
  frequency: "monthly" | "annual"
): PlanPricingRule | null {
  if (!plan || age === null) return null;
  if (age < plan.min_entry_age || age > plan.max_entry_age) return null;

  return (
    plan.pricing_rules.find(
      (rule) =>
        rule.is_active &&
        rule.premium_frequency === frequency &&
        age >= rule.min_age &&
        age <= rule.max_age
    ) ?? null
  );
}

function getChildInclusionCategory(
  age: number | null
): ChildInclusionCategory | null {
  if (age === null) return null;

  // Children aged 0–5 are included in family insurance.
  if (age >= 0 && age <= 5) {
    return "initially_included";
  }

  // Children aged 6 or above require a separate insurance plan.
  return null;
}

const RELATIONSHIP_QUICK_PICKS = ["Spouse", "Parent", "Child", "Sibling"];

const FAMILY_RELATIONSHIP_OPTIONS = [
  { value: "father", label: "Father" },
  { value: "mother", label: "Mother" },
  { value: "spouse", label: "Spouse" },
  { value: "son", label: "Son" },
  { value: "daughter", label: "Daughter" },
  { value: "brother", label: "Brother" },
  { value: "sister", label: "Sister" },
  { value: "other", label: "Other" },
];

export const ApplicationPage: React.FC = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const planId = searchParams.get("planId") || "";

  const [plan, setPlan] = useState<Plan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(Boolean(planId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(
    planId ? "" : "No insurance plan was selected."
  );
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedApplication, setSubmittedApplication] =
    useState<InsuranceApplication | null>(null);

  const [formData, setFormData] = useState<InsuranceApplicationCreate>({
    plan_id: planId,
    coverage_amount: 0,
    premium_frequency: "monthly",
    date_of_birth: "",
    gender: "",
    address: "",
    nominee_name: "",
    nominee_relationship: "",
    nominee_dob: "",
    nominee_phone: "",
    medical_history: "",
    child_dependent: null,
  });

  const [includeChild, setIncludeChild] = useState(false);
  const [childDependent, setChildDependent] = useState({
    full_name: "",
    date_of_birth: "",
    gender: "",
  });

  //Family Dependent
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);

  const createEmptyFamilyMember = (): FamilyMember => ({
    full_name: "",
    date_of_birth: "",
    gender: "",
    relationship_type: "",
    disease_ids: [],
    other_disease_description: null,
  });

  // Disease selection state
  const [diseases, setDiseases] = useState<Disease[]>([]);
  const [selectedDiseaseIds, setSelectedDiseaseIds] = useState<string[]>([]);
  const [loadingDiseases, setLoadingDiseases] = useState(false);
  const [otherDiseaseSelected, setOtherDiseaseSelected] = useState(false);
  const [otherDiseaseDescription, setOtherDiseaseDescription] = useState("");

  // Fetch available diseases
  useEffect(() => {
    if (!token) return;

    const fetchDiseases = async () => {
      try {
        setLoadingDiseases(true);
        const diseasesData = await getActiveDiseases(token);
        setDiseases(diseasesData);
      } catch (err) {
        console.error("Failed to fetch diseases:", err);
      } finally {
        setLoadingDiseases(false);
      }
    };

    fetchDiseases();
  }, [token]);

  // Fetch the selected plan
  useEffect(() => {
    if (!planId) return;

    let cancelled = false;
    const fetchPlan = async () => {
      try {
        const plans = await getAvailablePlans();
        if (cancelled) return;

        const selectedPlan = plans.find((item) => item.id === planId);

        if (!selectedPlan) {
          setError("Selected insurance plan could not be found.");
          return;
        }

        const activeRules = selectedPlan.pricing_rules.filter(
          (rule) => rule.is_active
        );

        if (activeRules.length === 0) {
          setError("No active pricing configuration is available for this plan.");
          return;
        }

        const hasMonthlyRule = activeRules.some(
          (rule) => rule.premium_frequency === "monthly"
        );
        const defaultFrequency: "monthly" | "annual" = hasMonthlyRule
          ? "monthly"
          : "annual";

        setPlan(selectedPlan);

        setFormData((prev) => ({
          ...prev,
          plan_id: selectedPlan.id,
          coverage_amount: 0,
          premium_frequency: defaultFrequency,
        }));
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load insurance plan."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPlan(false);
        }
      }
    };

    fetchPlan();
    return () => {
      cancelled = true;
    };
  }, [planId]);

  const customerAge = useMemo(
    () => calculateAgeFromDob(formData.date_of_birth),
    [formData.date_of_birth]
  );

  const isDobInvalid = Boolean(formData.date_of_birth) && customerAge === null;

  const isOutsideEntryAge = Boolean(
    plan &&
    customerAge !== null &&
    (customerAge < plan.min_entry_age || customerAge > plan.max_entry_age)
  );

  const monthlyMatchingRule = useMemo(
    () => findMatchingRule(plan, customerAge, "monthly"),
    [plan, customerAge]
  );

  const annualMatchingRule = useMemo(
    () => findMatchingRule(plan, customerAge, "annual"),
    [plan, customerAge]
  );

  const matchingPricingRule =
    formData.premium_frequency === "monthly"
      ? monthlyMatchingRule
      : annualMatchingRule;

  const childAge = useMemo(
    () => (includeChild ? calculateAgeFromDob(childDependent.date_of_birth) : null),
    [includeChild, childDependent.date_of_birth]
  );

  const isChildDobInvalid =
    includeChild && Boolean(childDependent.date_of_birth) && childAge === null;

  const isSameDobAsApplicant =
    includeChild &&
    Boolean(childDependent.date_of_birth) &&
    Boolean(formData.date_of_birth) &&
    childDependent.date_of_birth === formData.date_of_birth;

  const childInclusionCategory = useMemo(
    () => (includeChild ? getChildInclusionCategory(childAge) : null),
    [includeChild, childAge]
  );

  const childValidationError = useMemo(() => {
    if (!includeChild) return "";

    if (isChildDobInvalid) {
      return "Child's date of birth must be in the past.";
    }

    if (isSameDobAsApplicant) {
      return "The child and primary applicant cannot have the same date of birth.";
    }

    return "";
  }, [
    includeChild,
    isChildDobInvalid,
    isSameDobAsApplicant,
  ]);

  const sectionStatus = useMemo(() => {
    const personalComplete = Boolean(
      matchingPricingRule &&
      formData.gender &&
      formData.address.trim().length > 0
    );
    const personalWarning = Boolean(
      isDobInvalid || (customerAge !== null && !matchingPricingRule)
    );

    const childComplete =
      includeChild &&
      childDependent.full_name.trim().length >= 2 &&
      Boolean(childInclusionCategory) &&
      Boolean(childDependent.gender) &&
      !childValidationError;
    const childWarning = Boolean(includeChild && childValidationError);

    const nomineeComplete = Boolean(
      formData.nominee_name.trim() && formData.nominee_relationship.trim()
    );

    const medicalFilled = Boolean(formData.medical_history?.trim());

    return {
      personalComplete,
      personalWarning,
      childComplete,
      childWarning,
      nomineeComplete,
      medicalFilled,
    };
  }, [
    matchingPricingRule,
    formData.gender,
    formData.address,
    formData.nominee_name,
    formData.nominee_relationship,
    formData.medical_history,
    isDobInvalid,
    customerAge,
    includeChild,
    childDependent.full_name,
    childDependent.gender,
    childInclusionCategory,
    childValidationError,
  ]);

  const includedBenefits = useMemo(
    () =>
      (plan?.benefits ?? []).filter((benefit) => benefit.is_included).slice(0, 4),
    [plan]
  );

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFrequencyChange = (frequency: "monthly" | "annual") => {
    setFormData((prev) => ({
      ...prev,
      premium_frequency: frequency,
    }));
  };

  const handleChildChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setChildDependent((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFamilyMemberChange = (
    index: number,
    field: keyof FamilyMember,
    value: string | string[] | null
  ) => {
    setFamilyMembers((prev) =>
      prev.map((member, i) =>
        i === index ? { ...member, [field]: value } : member
      )
    );
  };

  const addFamilyMember = () => {
    setFamilyMembers((prev) => [
      ...prev,
      createEmptyFamilyMember(),
    ]);
  };

  const removeFamilyMember = (index: number) => {
    setFamilyMembers((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!token) {
      setError("Please log in to submit your application.");
      return;
    }

    if (!plan) {
      setError("Please select a valid insurance plan.");
      return;
    }

    if (customerAge === null) {
      setError("Please enter a valid date of birth in the past.");
      return;
    }

    if (isOutsideEntryAge) {
      setError(
        `Applicant age (${customerAge}) must be between ${plan.min_entry_age} and ${plan.max_entry_age} years for this plan.`
      );
      return;
    }

    if (!matchingPricingRule) {
      setError(
        `No active ${formData.premium_frequency} pricing rule is available for age ${customerAge}.`
      );
      return;
    }

    let childDependentPayload: ChildDependent | null = null;

    if (includeChild) {
      if (!childDependent.date_of_birth || childAge === null) {
        setError("Please enter a valid child's date of birth.");
        return;
      }

      if (childDependent.date_of_birth === formData.date_of_birth) {
        setError(
          "The child and primary applicant cannot have the same date of birth."
        );
        return;
      }

      // Only children aged 0–5 can be included in family insurance.
      if (childInclusionCategory === "initially_included") {
        const trimmedChildName = childDependent.full_name.trim();

        if (trimmedChildName.length < 2) {
          setError("Child's full name must be at least 2 characters.");
          return;
        }

        if (!childDependent.gender) {
          setError("Please select the child's gender.");
          return;
        }

        childDependentPayload = {
          full_name: trimmedChildName,
          date_of_birth: childDependent.date_of_birth,
          gender: childDependent.gender,
          inclusion_category: "initially_included",
        };
      }
    }
    // Validate family members
    const isFamilyPlan = plan.plan_type?.toLowerCase() === "family";

    if (isFamilyPlan) {
      if (familyMembers.length < 2) {
        setError("Please add at least 2 family members.");
        return;
      }

      for (let i = 0; i < familyMembers.length; i++) {
        const member = familyMembers[i];

        if (member.full_name.trim().length < 2) {
          setError(`Please enter a valid name for Family Member ${i + 1}.`);
          return;
        }

        if (!member.date_of_birth || new Date(member.date_of_birth) >= new Date()) {
          setError(`Please enter a valid date of birth for Family Member ${i + 1}.`);
          return;
        }

        if (!member.gender) {
          setError(`Please select gender for Family Member ${i + 1}.`);
          return;
        }

        if (!member.relationship_type) {
          setError(`Please select relationship for Family Member ${i + 1}.`);
          return;
        }
        if (member.other_disease_description!==null && !member.other_disease_description.trim()){
          setError(
            `Please enter other disease description for family member ${i + 1}.`
          );
          return
        }
      }
    }
    // Validate medical history vs disease selection
    const medicalHistoryLower = formData.medical_history?.trim().toLowerCase() || "";
    const hasNoneInMedicalHistory = medicalHistoryLower === "none";
    const hasSelectedDiseases = selectedDiseaseIds.length > 0 || otherDiseaseSelected;

    if (hasNoneInMedicalHistory && hasSelectedDiseases) {
      setError(
        "You cannot select 'No pre-existing conditions' and also declare specific medical conditions. Please either remove 'None' from medical history or uncheck the selected conditions."
      );
      return;
    }

    // Validate other disease description
    if (otherDiseaseSelected && !otherDiseaseDescription.trim()) {
      setError("Please describe your medical condition when 'Other disease' is selected.");
      return;
    }

    if (otherDiseaseDescription.length > 500) {
      setError("Other disease description cannot exceed 500 characters.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const res = await createApplication(token, {
        ...formData,
        plan_id: plan.id,
        coverage_amount: Number(matchingPricingRule.coverage_amount),
        premium_frequency: matchingPricingRule.premium_frequency,
        nominee_dob: formData.nominee_dob || null,
        nominee_phone: formData.nominee_phone?.trim() || null,
        medical_history: formData.medical_history?.trim() || null,
        child_dependent: childDependentPayload,
        family_members: isFamilyPlan ? familyMembers.map((member) => ({
          full_name: member.full_name.trim(),
          date_of_birth: member.date_of_birth,
          gender: member.gender,
          relationship_type: member.relationship_type,
          disease_ids: member.disease_ids,
          other_disease_description: member.other_disease_description?.trim() || null,
        })) : [],
        disease_ids: selectedDiseaseIds,
        other_disease_description: otherDiseaseSelected ? otherDiseaseDescription.trim() : null,
      });

      setSubmittedApplication(res.application);
      setShowSuccessModal(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit application."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingPlan) {
    return (
      <div className="main-content application-page">
        <div className="app-state-card">
          <div className="app-spinner" aria-hidden="true" />
          <h3 style={{ marginBottom: "6px", color: "var(--text-main)" }}>
            Preparing Your Application
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
            Loading your selected health insurance plan and pricing options...
          </p>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="main-content application-page">
        <div className="app-state-card">
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "16px",
              background: "#fef2f2",
              color: "#dc2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 1rem",
              fontSize: "1.4rem",
              fontWeight: 800,
            }}
          >
            !
          </div>
          <h2 style={{ marginBottom: "8px", color: "var(--text-main)" }}>
            Unable to Load Plan
          </h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: "0.92rem" }}>
            {error || "No insurance plan was selected for this application."}
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link to="/plans" className="primary-btn" style={{ textDecoration: "none" }}>
              Browse Available Plans
            </Link>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => navigate("/customer/dashboard")}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-content application-page">
      <div className="app-breadcrumb-row">
        <Link to="/plans" className="app-back-link">
          ← Back to Plans
        </Link>
      </div>

      <div className="view-header">
        <div className="view-title-wrap">
          <span className="view-eyebrow">Insurance Enrollment</span>
          <h1 className="view-title">Health Insurance Application</h1>
          <p className="view-description">
            Review your plan coverage, fill in applicant and nominee details, and submit for quick verification.
          </p>
        </div>
      </div>

      {error && (
        <div className="toast-banner error" role="alert">
          <span>⚠ {error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "inherit",
              fontWeight: 700,
              fontSize: "1rem",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* QUICK SECTION STEPPER */}
      <nav className="app-stepper" aria-label="Application sections">
        <button
          type="button"
          className={`app-step-pill ${sectionStatus.personalWarning
            ? "warning"
            : sectionStatus.personalComplete
              ? "complete"
              : ""
            }`}
          onClick={() => scrollToSection("section-personal")}
        >
          <span className="app-step-num">
            {sectionStatus.personalComplete ? "✓" : "1"}
          </span>
          <span className="app-step-meta">
            <span className="app-step-title">Personal & Billing</span>
            <span className="app-step-status">
              {sectionStatus.personalWarning
                ? "Check DOB"
                : sectionStatus.personalComplete
                  ? "Ready"
                  : "Required"}
            </span>
          </span>
        </button>

        <button
          type="button"
          className={`app-step-pill ${sectionStatus.childWarning
            ? "warning"
            : sectionStatus.childComplete
              ? "complete"
              : ""
            }`}
          onClick={() => scrollToSection("section-child")}
        >
          <span className="app-step-num">
            {sectionStatus.childComplete ? "✓" : "2"}
          </span>
          <span className="app-step-meta">
            <span className="app-step-title">Child Dependent</span>
            <span className="app-step-status">
              {sectionStatus.childWarning
                ? "Needs attention"
                : includeChild
                  ? sectionStatus.childComplete
                    ? "Added"
                    : "In progress"
                  : "Optional"}
            </span>
          </span>
        </button>

        <button
          type="button"
          className={`app-step-pill ${sectionStatus.nomineeComplete ? "complete" : ""
            }`}
          onClick={() => scrollToSection("section-nominee")}
        >
          <span className="app-step-num">
            {sectionStatus.nomineeComplete ? "✓" : "3"}
          </span>
          <span className="app-step-meta">
            <span className="app-step-title">Nominee Details</span>
            <span className="app-step-status">
              {sectionStatus.nomineeComplete ? "Ready" : "Required"}
            </span>
          </span>
        </button>

        <button
          type="button"
          className={`app-step-pill ${sectionStatus.medicalFilled ? "complete" : ""
            }`}
          onClick={() => scrollToSection("section-medical")}
        >
          <span className="app-step-num">
            {sectionStatus.medicalFilled ? "✓" : "4"}
          </span>
          <span className="app-step-meta">
            <span className="app-step-title">Medical History</span>
            <span className="app-step-status">
              {sectionStatus.medicalFilled ? "Declared" : "Optional"}
            </span>
          </span>
        </button>
      </nav>

      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="app-layout">
        <form onSubmit={handleSubmit} className="app-form-column">
          {/* SECTION 1: PERSONAL & BILLING */}
          <section id="section-personal" className="app-section-card">
            <div className="app-section-header">
              <div className="app-section-title-group">
                <div className="app-section-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
                <div>
                  <h2 className="app-section-title">Personal & Billing Details</h2>
                  <p className="app-section-subtitle">
                    Your date of birth determines your eligible premium rate and coverage limit.
                  </p>
                </div>
              </div>
            </div>

            <div className="app-field">
              <label className="app-label">
                <span>
                  Billing Frequency<span className="app-req-mark">*</span>
                </span>
                <span className="app-label-hint">Choose monthly or annual billing</span>
              </label>

              <div className="app-frequency-grid">
                {(
                  [
                    {
                      value: "monthly",
                      label: "Monthly Plan",
                      unit: "mo",
                      rule: monthlyMatchingRule,
                    },
                    {
                      value: "annual",
                      label: "Annual Plan",
                      unit: "yr",
                      rule: annualMatchingRule,
                    },
                  ] as const
                ).map((option) => {
                  const isSelected = formData.premium_frequency === option.value;
                  const isUnavailable = customerAge !== null && !option.rule;
                  return (
                    <label
                      key={option.value}
                      className={`app-frequency-card ${isSelected ? "selected" : ""} ${isUnavailable ? "unavailable" : ""
                        }`}
                    >
                      <div className="app-frequency-top">
                        <div className="app-frequency-title-wrap">
                          <input
                            type="radio"
                            name="premium_frequency"
                            value={option.value}
                            checked={isSelected}
                            onChange={() => handleFrequencyChange(option.value)}
                          />
                          <span className="app-frequency-name">{option.label}</span>
                        </div>
                        {isSelected && (
                          <span className="app-frequency-badge">Selected</span>
                        )}
                      </div>

                      <div className="app-frequency-price">
                        {option.rule
                          ? `₹${Number(option.rule.premium_amount).toLocaleString("en-IN")}`
                          : "—"}
                        {option.rule && (
                          <span
                            style={{
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              color: "var(--text-muted)",
                              marginLeft: "4px",
                            }}
                          >
                            / {option.unit}
                          </span>
                        )}
                      </div>

                      <div className="app-frequency-meta">
                        {option.rule
                          ? `Cover ₹${Number(option.rule.coverage_amount).toLocaleString("en-IN")} • ${option.rule.duration_months} months`
                          : customerAge !== null
                            ? "Not available for your age"
                            : "Enter DOB below to unlock pricing"}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="app-form-grid-2">
              <div className="app-field">
                <label htmlFor="app-dob" className="app-label">
                  <span>
                    Date of Birth<span className="app-req-mark">*</span>
                  </span>
                  <span className="app-label-hint">
                    Eligible: {plan.min_entry_age}–{plan.max_entry_age} yrs
                  </span>
                </label>
                <input
                  id="app-dob"
                  type="date"
                  name="date_of_birth"
                  className={`app-input ${isDobInvalid || isOutsideEntryAge ? "has-error" : ""
                    }`}
                  value={formData.date_of_birth}
                  onChange={handleChange}
                  required
                />
                {isDobInvalid && (
                  <div className="app-inline-feedback error">
                    ✕ Date of birth must be in the past.
                  </div>
                )}
                {customerAge !== null && (
                  <div
                    className={`app-inline-feedback ${matchingPricingRule ? "success" : "warning"
                      }`}
                  >
                    {matchingPricingRule
                      ? `✓ Age ${customerAge} years — Pricing rule matched`
                      : isOutsideEntryAge
                        ? `⚠ Age ${customerAge} yrs is outside ${plan.min_entry_age}–${plan.max_entry_age} yrs`
                        : `⚠ Age ${customerAge} yrs — No active ${formData.premium_frequency} rule`}
                  </div>
                )}
              </div>

              <div className="app-field">
                <label htmlFor="app-gender" className="app-label">
                  <span>
                    Gender<span className="app-req-mark">*</span>
                  </span>
                </label>
                <select
                  id="app-gender"
                  name="gender"
                  className="app-select"
                  value={formData.gender}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="app-field">
              <label htmlFor="app-address" className="app-label">
                <span>
                  Residential Address<span className="app-req-mark">*</span>
                </span>
                <span className="app-label-hint">Include city, state & PIN code</span>
              </label>
              <textarea
                id="app-address"
                name="address"
                className="app-textarea"
                value={formData.address}
                onChange={handleChange}
                rows={3}
                placeholder="House/Flat No., Street, Locality, City, State, PIN Code"
                required
              />
            </div>
          </section>

          {/* SECTION 2: CHILD DEPENDENT */}
          <section id="section-child" className="app-section-card">
            <div
              className={`app-section-header ${!includeChild ? "collapsed" : ""}`}
            >
              <div className="app-section-title-group">
                <div className="app-section-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <div>
                  <h2 className="app-section-title">
                    Child Dependent
                    <span className="app-optional-badge">Optional</span>
                  </h2>
                  <p className="app-section-subtitle">
                    Children aged 0–5 years can be included under Parent insurance. Children aged 6 years or above require a separate insurance plan.
                  </p>
                </div>
              </div>

              <label
                className={`app-toggle-label ${includeChild ? "active" : ""}`}
              >
                <input
                  type="checkbox"
                  className="app-toggle-input"
                  checked={includeChild}
                  onChange={(e) => setIncludeChild(e.target.checked)}
                />
                <span className="app-toggle-track" aria-hidden="true">
                  <span className="app-toggle-thumb" />
                </span>
                <span>{includeChild ? "Included" : "Add Child"}</span>
              </label>
            </div>

            {!includeChild ? (
              <div className="app-child-info-strip">
                <span>• Ages 0–5 yrs: <strong>Initially Included</strong></span>
                <span>• Ages 6–10 yrs: <strong>Separately Added</strong></span>
              </div>
            ) : (
              <div className="app-child-panel">
                <div className="app-field">
                  <label htmlFor="child-full-name" className="app-label">
                    <span>
                      Child's Full Name<span className="app-req-mark">*</span>
                    </span>
                  </label>
                  <input
                    id="child-full-name"
                    type="text"
                    name="full_name"
                    className="app-input"
                    value={childDependent.full_name}
                    onChange={handleChildChange}
                    placeholder="Enter child's full name"
                    minLength={2}
                    maxLength={150}
                    required
                  />
                </div>

                <div className="app-form-grid-2">
                  <div className="app-field">
                    <label htmlFor="child-dob" className="app-label">
                      <span>
                        Child's Date of Birth<span className="app-req-mark">*</span>
                      </span>
                      <span className="app-label-hint">Family inclusion: 0–5 yrs</span>
                    </label>
                    <input
                      id="child-dob"
                      type="date"
                      name="date_of_birth"
                      className={`app-input ${childValidationError ? "has-error" : ""
                        }`}
                      value={childDependent.date_of_birth}
                      onChange={handleChildChange}
                      required
                    />
                  </div>

                  <div className="app-field">
                    <label htmlFor="child-gender" className="app-label">
                      <span>
                        Child's Gender<span className="app-req-mark">*</span>
                      </span>
                    </label>
                    <select
                      id="child-gender"
                      name="gender"
                      className="app-select"
                      value={childDependent.gender}
                      onChange={handleChildChange}
                      required
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                {childValidationError && (
                  <div
                    className="app-inline-feedback error"
                    style={{ marginTop: "10px" }}
                  >
                    ✕ {childValidationError}
                  </div>
                )}

                {!childValidationError &&
                  childAge !== null &&
                  childAge >= 0 &&
                  childAge <= 5 && (
                    <div
                      className="app-inline-feedback success"
                      style={{ marginTop: "10px" }}
                    >
                      ✓ Age {childAge} {childAge === 1 ? "year" : "years"} — Included
                      with Family Insurance
                    </div>
                  )}
                {!childValidationError && childAge !== null && childAge >= 6 && (
                  <div
                    className="app-inline-feedback"
                    style={{
                      marginTop: "10px",
                      background: "#fff7ed",
                      color: "#b45309",
                      border: "1px solid #fed7aa",
                      padding: "14px",
                      borderRadius: "8px",
                    }}
                  >
                    <strong>Separate Insurance Plan Required</strong>

                    <p style={{ margin: "8px 0" }}>
                      Children aged 6 years or above cannot be included in this family
                      application. You can explore separate insurance plans for your child.
                    </p>

                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() =>
                        navigate(
                          `/plans?childDob=${encodeURIComponent(childDependent.date_of_birth)}`
                        )
                      }
                    >
                      Explore Plans for Your Child →
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* SECTION: FAMILY MEMBERS */}
          {plan?.plan_type?.toLowerCase() === "family" && (
            <section id="section-family" className="app-section-card">

              <div className="app-section-header">
                <div>
                  <h2 className="app-section-title">Family Members</h2>
                  <p className="app-section-subtitle">
                    Add the family members who will be covered under this policy.
                  </p>
                </div>
              </div>

              {familyMembers.map((member, index) => (
                <div key={index} className="app-child-panel">

                  <div className="app-section-header">
                    <h3>Family Member {index + 1}</h3>

                    <button
                      type="button"
                      onClick={() => removeFamilyMember(index)}
                    >
                      Remove
                    </button>
                  </div>

                  <div className="app-field">
                    <label className="app-label">Full Name</label>
                    <input
                      type="text"
                      className="app-input"
                      value={member.full_name}
                      onChange={(e) =>
                        handleFamilyMemberChange(index, "full_name", e.target.value)
                      }
                      placeholder="Enter full name"
                    />
                  </div>

                  <div className="app-field">
                    <label className="app-label">Date of Birth</label>
                    <input
                      type="date"
                      className="app-input"
                      value={member.date_of_birth}
                      onChange={(e) =>
                        handleFamilyMemberChange(index, "date_of_birth", e.target.value)
                      }
                    />
                  </div>

                  <div className="app-field">
                    <label className="app-label">Gender</label>
                    <select
                      className="app-input"
                      value={member.gender}
                      onChange={(e) =>
                        handleFamilyMemberChange(index, "gender", e.target.value)
                      }
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div className="app-field">
                    <label className="app-label">Relationship with Applicant</label>
                    <select
                      className="app-input"
                      value={member.relationship_type}
                      onChange={(e) =>
                        handleFamilyMemberChange(
                          index,
                          "relationship_type",
                          e.target.value
                        )
                      }
                    >
                      <option value="">Select Relationship</option>

                      {FAMILY_RELATIONSHIP_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Family Member Medical Declaration */}
                  <div className="app-field">
                    <label className="app-label">
                      Medical History / Declared Diseases
                    </label>

                    <p className="app-section-subtitle">
                      Select the diseases applicable to this family member.
                    </p>

                    {diseases.map((disease) => (
                      <label
                        key={disease.id}
                        className="app-checkbox-label"
                      >
                        <input
                          type="checkbox"
                          checked={member.disease_ids.includes(disease.id)}
                          onChange={(e) => {
                            const updatedDiseaseIds = e.target.checked
                              ? [...member.disease_ids, disease.id]
                              : member.disease_ids.filter(
                                (id) => id !== disease.id
                              );

                            handleFamilyMemberChange(
                              index,
                              "disease_ids",
                              updatedDiseaseIds
                            );
                          }}
                        />
                        {disease.name}
                      </label>
                    ))}

                    <label className="app-checkbox-label">
                      <input
                        type="checkbox"
                        checked={member.other_disease_description !== null}
                        onChange={(e) =>
                          handleFamilyMemberChange(
                            index,
                            "other_disease_description",
                            e.target.checked ? "" : null
                          )
                        }
                      />
                      Other Disease
                    </label>
                    {member.other_disease_description !== null && (
                      <textarea
                        className="app-input"
                        value={member.other_disease_description}
                        onChange={(e) =>
                          handleFamilyMemberChange(
                            index,
                            "other_disease_description",
                            e.target.value
                          )
                        }
                        placeholder="Describe the other disease"
                        maxLength={500}
                      />
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addFamilyMember}
              >
                + Add Family Member
              </button>

            </section>
          )}

          {/* SECTION 3: NOMINEE INFORMATION */}
          <section id="section-nominee" className="app-section-card">
            <div className="app-section-header">
              <div className="app-section-title-group">
                <div className="app-section-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </div>
                <div>
                  <h2 className="app-section-title">Nominee Information</h2>
                  <p className="app-section-subtitle">
                    Designate a beneficiary who will receive policy benefits if needed.
                  </p>
                </div>
              </div>
            </div>

            <div className="app-form-grid-2">
              <div className="app-field">
                <label htmlFor="nominee-name" className="app-label">
                  <span>
                    Nominee Full Name<span className="app-req-mark">*</span>
                  </span>
                </label>
                <input
                  id="nominee-name"
                  type="text"
                  name="nominee_name"
                  className="app-input"
                  value={formData.nominee_name}
                  onChange={handleChange}
                  placeholder="Full name of beneficiary"
                  required
                />
              </div>

              <div className="app-field">
                <label htmlFor="nominee-rel" className="app-label">
                  <span>
                    Relationship<span className="app-req-mark">*</span>
                  </span>
                </label>
                <input
                  id="nominee-rel"
                  type="text"
                  name="nominee_relationship"
                  className="app-input"
                  value={formData.nominee_relationship}
                  onChange={handleChange}
                  placeholder="e.g. Spouse, Parent, Child"
                  required
                />
                <div className="app-quick-chips">
                  {RELATIONSHIP_QUICK_PICKS.map((rel) => {
                    const isPicked =
                      formData.nominee_relationship.trim().toLowerCase() ===
                      rel.toLowerCase();
                    return (
                      <button
                        key={rel}
                        type="button"
                        className={`app-quick-chip ${isPicked ? "active" : ""}`}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            nominee_relationship: rel,
                          }))
                        }
                      >
                        {rel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="app-form-grid-2">
              <div className="app-field">
                <label htmlFor="nominee-dob" className="app-label">
                  <span>Nominee Date of Birth</span>
                  <span className="app-label-hint">Optional</span>
                </label>
                <input
                  id="nominee-dob"
                  type="date"
                  name="nominee_dob"
                  className="app-input"
                  value={formData.nominee_dob || ""}
                  onChange={handleChange}
                />
              </div>

              <div className="app-field">
                <label htmlFor="nominee-phone" className="app-label">
                  <span>Nominee Phone Number</span>
                  <span className="app-label-hint">Optional</span>
                </label>
                <input
                  id="nominee-phone"
                  type="tel"
                  name="nominee_phone"
                  className="app-input"
                  value={formData.nominee_phone || ""}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                />
              </div>
            </div>
          </section>

          {/* SECTION 4: MEDICAL DECLARATION */}
          <section id="section-medical" className="app-section-card">
            <div className="app-section-header">
              <div className="app-section-title-group">
                <div className="app-section-icon" aria-hidden="true">
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M12 18v-6" />
                    <path d="M9 15h6" />
                  </svg>
                </div>
                <div>
                  <h2 className="app-section-title">
                    Medical Declaration
                    <span className="app-optional-badge">Optional</span>
                  </h2>
                  <p className="app-section-subtitle">
                    Honest disclosure helps avoid delays during claim processing.
                  </p>
                </div>
              </div>
            </div>

            <div className="app-field">
              <div className="app-label">
                <label htmlFor="medical-history">
                  Medical History / Pre-existing Conditions
                </label>
                <button
                  type="button"
                  className={`app-quick-chip ${formData.medical_history?.trim().toLowerCase() === "none"
                    ? "active"
                    : ""
                    }`}
                  onClick={() => {
                    setFormData((prev) => ({
                      ...prev,
                      medical_history: "None",
                    }));
                    setSelectedDiseaseIds([]);
                    setOtherDiseaseSelected(false);
                    setOtherDiseaseDescription("");
                  }}
                >
                  No pre-existing conditions
                </button>
              </div>
              <textarea
                id="medical-history"
                name="medical_history"
                className="app-textarea"
                value={formData.medical_history || ""}
                onChange={handleChange}
                rows={4}
                placeholder="Mention any existing medical conditions, regular medications, or past surgeries. If none, type 'None'."
              />
            </div>

            {/* Disease Declaration */}
            <div className="app-field" style={{ marginTop: "1.5rem" }}>
              <div className="app-label">
                <label>
                  Do you have any pre-existing medical conditions?
                </label>
                <span className="app-label-hint">
                  Select all that apply. Each disease adds 2% to your premium.Declared Conditions
                </span>
              </div>

              {loadingDiseases ? (
                <div style={{ padding: "1rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  Loading available conditions...
                </div>
              ) : diseases.length === 0 ? (
                <div style={{ padding: "1rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  No pre-existing conditions are currently available for selection.
                </div>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: "10px",
                  marginTop: "10px"
                }}>
                  {diseases.map((disease) => (
                    <label
                      key={disease.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "10px 12px",
                        border: "1px solid var(--border-light)",
                        borderRadius: "8px",
                        cursor: "pointer",
                        background: selectedDiseaseIds.includes(disease.id)
                          ? "var(--primary-50, #f0f9ff)"
                          : "#ffffff",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedDiseaseIds.includes(disease.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDiseaseIds([...selectedDiseaseIds, disease.id]);
                          } else {
                            setSelectedDiseaseIds(selectedDiseaseIds.filter(id => id !== disease.id));
                          }
                        }}
                        style={{ width: "16px", height: "16px" }}
                      />
                      <span style={{ fontSize: "0.9rem", color: "var(--text-main)" }}>
                        {disease.name}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {/* Other Disease Option */}
              <div style={{ marginTop: "12px" }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 12px",
                    border: "1px solid var(--border-light)",
                    borderRadius: "8px",
                    cursor: "pointer",
                    background: otherDiseaseSelected
                      ? "var(--primary-50, #f0f9ff)"
                      : "#ffffff",
                    transition: "all 0.2s ease",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={otherDiseaseSelected}
                    onChange={(e) => {
                      setOtherDiseaseSelected(e.target.checked);
                      if (!e.target.checked) {
                        setOtherDiseaseDescription("");
                      }
                    }}
                    style={{ width: "16px", height: "16px" }}
                  />
                  <span style={{ fontSize: "0.9rem", color: "var(--text-main)" }}>
                    Other disease (not listed above)
                  </span>
                </label>

                {otherDiseaseSelected && (
                  <div style={{ marginTop: "8px" }}>
                    <textarea
                      value={otherDiseaseDescription}
                      onChange={(e) => setOtherDiseaseDescription(e.target.value)}
                      placeholder="Please describe your medical condition (max 500 characters)"
                      rows={3}
                      maxLength={500}
                      className="app-textarea"
                      style={{ width: "100%" }}
                    />
                    <div style={{
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      marginTop: "4px",
                      textAlign: "right"
                    }}>
                      {otherDiseaseDescription.length}/500 characters
                    </div>
                  </div>
                )}
              </div>

              {(selectedDiseaseIds.length > 0 || otherDiseaseSelected) && (
                <div style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  background: "var(--bg-subtle)",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  color: "var(--text-muted)"
                }}>
                  {selectedDiseaseIds.length + (otherDiseaseSelected ? 1 : 0)} condition{(selectedDiseaseIds.length + (otherDiseaseSelected ? 1 : 0)) > 1 ? "s" : ""} selected
                  {selectedDiseaseIds.length > 0 && (
                    <span style={{ marginLeft: "8px", color: "var(--accent-amber)" }}>
                      (+{selectedDiseaseIds.length * 2}% premium added)
                    </span>
                  )}
                </div>
              )}

              {/* Conflict Warning */}
              {formData.medical_history?.trim().toLowerCase() === "none" && (selectedDiseaseIds.length > 0 || otherDiseaseSelected) && (
                <div style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  color: "#b91c1c"
                }}>
                  ⚠ You have selected specific conditions but also marked "No pre-existing conditions" in medical history. Please resolve this before submitting.
                </div>
              )}
            </div>
          </section>

          {/* INLINE ERROR & SUBMIT FOOTER */}
          {error && (
            <div className="toast-banner error" role="alert" style={{ marginBottom: 0 }}>
              <span>⚠ {error}</span>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "inherit",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>
          )}

          <div className="app-submit-card">
            <p className="app-submit-note">
              By submitting, you confirm that the applicant and nominee information provided is accurate.
            </p>
            <div className="app-submit-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => navigate("/customer/dashboard")}
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="primary-btn app-submit-btn"
                disabled={submitting}
              >
                {submitting ? "Submitting Application..." : "Submit Application →"}
              </button>
            </div>
          </div>
        </form>

        {/* STICKY RIGHT SIDEBAR: LIVE PLAN SUMMARY */}
        <aside className="app-summary-sidebar" aria-label="Selected plan summary">
          <div className="app-summary-banner">
            <span className="app-summary-type-pill">
              {plan.plan_type || "Health Plan"}
            </span>
            <h2 className="app-summary-plan-name">{plan.name}</h2>
            <p className="app-summary-age-range">
              Entry Age: {plan.min_entry_age} – {plan.max_entry_age} years
            </p>
          </div>

          <div className="app-summary-body">
            <div className="app-summary-price-box">
              <span className="app-summary-price-label">
                {formData.premium_frequency === "monthly"
                  ? "Estimated Monthly Premium"
                  : "Estimated Annual Premium"}
              </span>
              <div className="app-summary-price-value">
                {matchingPricingRule ? (
                  <>
                    ₹{Number(matchingPricingRule.premium_amount).toLocaleString("en-IN")}
                    <span className="app-summary-price-unit">
                      {" "}
                      / {formData.premium_frequency === "monthly" ? "month" : "year"}
                    </span>
                  </>
                ) : (
                  <span style={{ fontSize: "1.05rem", color: "var(--text-muted)" }}>
                    {customerAge !== null ? "Unavailable for age" : "Enter DOB to calculate"}
                  </span>
                )}
              </div>
            </div>

            <div className="app-summary-rows">
              <div className="app-summary-row">
                <span className="app-summary-row-label">Coverage Limit</span>
                <span className="app-summary-row-val" style={{ color: "var(--accent-emerald)" }}>
                  {matchingPricingRule
                    ? `₹${Number(matchingPricingRule.coverage_amount).toLocaleString("en-IN")}`
                    : customerAge !== null
                      ? "Unavailable"
                      : "Pending DOB"}
                </span>
              </div>

              <div className="app-summary-row">
                <span className="app-summary-row-label">Policy Duration</span>
                <span className="app-summary-row-val">
                  {matchingPricingRule
                    ? matchingPricingRule.duration_months
                    : plan.duration_months}{" "}
                  months
                </span>
              </div>

              <div className="app-summary-row">
                <span className="app-summary-row-label">Billing Cycle</span>
                <span className="app-summary-row-val" style={{ textTransform: "capitalize" }}>
                  {formData.premium_frequency}
                </span>
              </div>

              <div className="app-summary-row">
                <span className="app-summary-row-label">Applicant Age</span>
                <span className="app-summary-row-val">
                  {customerAge !== null ? `${customerAge} years` : "Not entered"}
                </span>
              </div>

              <div className="app-summary-row">
                <span className="app-summary-row-label">Child Dependent</span>
                <span className="app-summary-row-val">
                  {!includeChild
                    ? "Not added"
                    : childInclusionCategory === "initially_included"
                      ? "Initially Included (0–5 yrs)"
                      : childInclusionCategory === "separately_added"
                        ? "Separately Added (6–10 yrs)"
                        : "Pending child DOB"}
                </span>
              </div>
            </div>

            {includedBenefits.length > 0 && (
              <div className="app-summary-benefits">
                <div className="app-summary-benefits-title">Key Plan Benefits</div>
                <ul className="app-summary-benefits-list">
                  {includedBenefits.map((benefit, index) => (
                    <li key={benefit.id || `${benefit.benefit_name}-${index}`}>
                      <span className="check">✓</span>
                      <span>{benefit.benefit_name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="app-summary-trust">
              <span style={{ "fontStyle": "italic", "fontWeight": "800" }}>
                Your application is reviewed by our insurance team before policy issuance.
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* POP-UP SUCCESS MODAL */}
      {showSuccessModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: "480px" }}>
            <div
              className="modal-header-banner"
              style={{
                textAlign: "center",
                padding: "2rem 1.5rem 1.75rem",
                background: "linear-gradient(135deg, #065f46 0%, #059669 100%)",
              }}
            >
              <div
                style={{
                  width: "60px",
                  height: "60px",
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 14px",
                  fontSize: "30px",
                  color: "#ffffff",
                }}
              >
                ✓
              </div>
              <h2 className="modal-title" style={{ fontSize: "1.4rem" }}>
                Application Submitted Successfully!
              </h2>
              <p className="modal-subtitle" style={{ color: "#d1fae5" }}>
                Your health insurance request is now being processed
              </p>
            </div>

            <div
              style={{
                padding: "1.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "1.25rem",
              }}
            >
              <div
                style={{
                  background: "var(--bg-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "1.2rem",
                  fontSize: "0.88rem",
                  border: "1px solid var(--border-light)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>Plan Applied:</span>
                  <strong style={{ color: "var(--text-main)" }}>
                    {submittedApplication?.plan_name || plan?.name}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    Payment Frequency:
                  </span>
                  <strong
                    style={{
                      color: "var(--text-main)",
                      textTransform: "capitalize",
                    }}
                  >
                    {submittedApplication?.premium_frequency ||
                      formData.premium_frequency}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    {(submittedApplication?.premium_frequency ||
                      formData.premium_frequency) === "annual"
                      ? "Annual Premium:"
                      : "Monthly Premium:"}
                  </span>
                  <strong style={{ color: "var(--primary-700)" }}>
                    ₹
                    {Number(
                      submittedApplication?.premium_amount ??
                      matchingPricingRule?.premium_amount ??
                      0
                    ).toLocaleString("en-IN")}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    Coverage Limit:
                  </span>
                  <strong style={{ color: "var(--accent-emerald)" }}>
                    ₹
                    {Number(
                      submittedApplication?.coverage_amount ??
                      matchingPricingRule?.coverage_amount ??
                      0
                    ).toLocaleString("en-IN")}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    Policy Duration:
                  </span>
                  <strong style={{ color: "var(--text-main)" }}>
                    {submittedApplication?.duration_months ??
                      matchingPricingRule?.duration_months ??
                      plan?.duration_months}{" "}
                    months
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: "10px",
                    paddingTop: "10px",
                    borderTop: "1px dashed var(--border-light)",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    Current Status:
                  </span>
                  <span
                    style={{
                      background: "#fef3c7",
                      color: "#92400e",
                      padding: "3px 10px",
                      borderRadius: "12px",
                      fontWeight: 700,
                      fontSize: "0.78rem",
                    }}
                  >
                    ● Pending Review
                  </span>
                </div>
              </div>

              <p
                style={{
                  fontSize: "0.85rem",
                  color: "var(--text-muted)",
                  lineHeight: 1.5,
                  margin: 0,
                }}
              >
                Thank you! Your application has been registered. An insurance
                administrator will review your medical declaration and issue your
                policy shortly.
              </p>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <button
                  type="button"
                  className="primary-btn"
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    padding: "11px",
                  }}
                  onClick={() => navigate("/customer/dashboard")}
                >
                  View My Dashboard →
                </button>
                <Link
                  to="/plans"
                  className="secondary-btn"
                  style={{
                    width: "100%",
                    justifyContent: "center",
                    padding: "10px",
                    textDecoration: "none",
                  }}
                >
                  Browse Other Plans
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
