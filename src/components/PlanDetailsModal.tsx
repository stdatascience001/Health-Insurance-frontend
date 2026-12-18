import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { formatCurrency, type Plan } from "../services/plans";
import { useAuth } from "../context/AuthContext";

interface PlanDetailsModalProps {
  plan: Plan | null;
  onClose: () => void;
}

export const PlanDetailsModal: React.FC<PlanDetailsModalProps> = ({
  plan,
  onClose,
}) => {
  const { isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!plan) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [plan, onClose]);

  if (!plan) return null;

  const activePricingRules = (plan.pricing_rules ?? []).filter(
    (rule) => rule.is_active
  );

  const monthlyRule = [...activePricingRules]
    .filter((rule) => rule.premium_frequency === "monthly")
    .sort((a, b) => Number(a.premium_amount) - Number(b.premium_amount))[0];

  const annualRule = [...activePricingRules]
    .filter((rule) => rule.premium_frequency === "annual")
    .sort((a, b) => Number(a.premium_amount) - Number(b.premium_amount))[0];

  const highestCoverageRule = [...activePricingRules].sort(
    (a, b) => Number(b.coverage_amount) - Number(a.coverage_amount)
  )[0];

  const coverageAmount = highestCoverageRule?.coverage_amount ?? 0;
  const monthlyPremium = monthlyRule?.premium_amount;
  const annualPremium = annualRule?.premium_amount;

  const planTypeLabel = plan.plan_type?.replace(/_/g, " ") || "Individual";
  const isFamilyPlan = plan.plan_type === "family";

  const handleSelectPlan = () => {
    onClose();

    if (isAdmin) {
      navigate("/admin/dashboard");
    } else if (isAuthenticated) {
      navigate(`/customer/apply?planId=${plan.id}`);
    } else {
      navigate(`/login?planId=${plan.id}`);
    }
  };

  const includedBenefits = (plan.benefits ?? [])
    .filter((b) => b.is_included)
    .map((b) => ({
      title: b.benefit_name,
      tag: "Included",
      description: b.description || "Benefit included in this plan",
    }));

  const excludedBenefits = (plan.benefits ?? [])
    .filter((b) => !b.is_included)
    .map((b) => ({
      title: b.benefit_name,
      tag: "Optional",
      description: b.description || "Available as optional add-on",
    }));

  const conditions = (plan.conditions ?? []).map((c) => ({
    title: c.condition_type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    tag: c.condition_type,
    description: c.description || c.condition_value,
  }));

  const coveredIllnesses = (plan.illness_coverages ?? []).filter((i) => i.is_covered);
  const excludedIllnesses = (plan.illness_coverages ?? []).filter((i) => !i.is_covered);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card plan-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-banner plan-modal-header">
          <div className="modal-header-top">
            <span className="modal-badge">{planTypeLabel} Health Plan</span>

            <button
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>

          <h2 className="modal-title" id="plan-modal-title">
            {plan.name}
          </h2>

          <p className="modal-subtitle">
            Healthcare coverage designed for {planTypeLabel.toLowerCase()} policyholders
          </p>
        </div>

        <div className="plan-modal-body">
          {plan.description && (
            <div className="plan-modal-about-box">
              <span className="plan-modal-heading">About this plan</span>
              <p className="plan-modal-text">{plan.description}</p>
            </div>
          )}

          <div className="plan-modal-stats">
            <div className="plan-modal-stat">
              <div className="plan-modal-stat-header">
                <span className="plan-modal-stat-label">
                  Monthly Premium
                </span>

                <span className="plan-modal-stat-icon-wrap premium">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="12" y1="1" x2="12" y2="23" />
                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                  </svg>
                </span>
              </div>

              <strong className="plan-modal-stat-value premium">
                {monthlyPremium !== undefined
                  ? formatCurrency(monthlyPremium)
                  : "Not configured"}
              </strong>

              <span className="plan-modal-stat-note">
                {monthlyPremium !== undefined
                  ? isFamilyPlan
                    ? "starting per month (per member)"
                    : "starting per month"
                  : "Monthly pricing unavailable"}
              </span>
            </div>

            <div className="plan-modal-stat">
              <div className="plan-modal-stat-header">
                <span className="plan-modal-stat-label">
                  {isFamilyPlan ? "Sum Insured (Per Member)" : "Sum Insured"}
                </span>

                <span className="plan-modal-stat-icon-wrap coverage">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </span>
              </div>

              <strong className="plan-modal-stat-value coverage">
                {formatCurrency(coverageAmount)}
              </strong>

              <span className="plan-modal-stat-note">
                dedicated annual coverage
              </span>
            </div>

            <div className="plan-modal-stat">
              <div className="plan-modal-stat-header">
                <span className="plan-modal-stat-label">Policy Term</span>

                <span className="plan-modal-stat-icon-wrap neutral">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </span>
              </div>

              <strong
                className="plan-modal-stat-value"
                style={{
                  fontSize: "1.25rem",
                  color: "var(--text-main)",
                }}
              >
                {plan.duration_months} Months
              </strong>

              <span className="plan-modal-stat-note">
                policy duration
              </span>
            </div>

            <div className="plan-modal-stat">
              <div className="plan-modal-stat-header">
                <span className="plan-modal-stat-label">
                  Hospital Network
                </span>

                <span className="plan-modal-stat-icon-wrap emerald">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 9h6M12 6v6" />
                  </svg>
                </span>
              </div>

              <strong
                className="plan-modal-stat-value"
                style={{
                  fontSize: "1.25rem",
                  color: "var(--accent-emerald)",
                }}
              >
                500+ Network
              </strong>

              <span className="plan-modal-stat-note">
                100% cashless access
              </span>
            </div>
          </div>

          {annualPremium !== undefined && (
            <div className="plan-modal-about-box">
              <span className="plan-modal-heading">
                Annual Premium
              </span>

              <p className="plan-modal-text">
                Starting from {formatCurrency(annualPremium)} per year
              </p>
            </div>
          )}

          {activePricingRules.length > 1 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  Age-Band Pricing Schedule
                </h3>
                <span className="plan-modal-badge-pill">
                  {activePricingRules.length} tiers
                </span>
              </div>

              <div className="plan-modal-pricing-table-wrap">
                <table className="plan-modal-pricing-table">
                  <thead>
                    <tr>
                      <th>Age Band</th>
                      <th>Frequency</th>
                      <th>Sum Insured</th>
                      <th>Premium</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePricingRules.map((rule, idx) => (
                      <tr key={rule.id || idx}>
                        <td>{rule.min_age}–{rule.max_age} yrs</td>
                        <td style={{ textTransform: "capitalize" }}>{rule.premium_frequency}</td>
                        <td>{formatCurrency(rule.coverage_amount)}</td>
                        <td style={{ fontWeight: 700, color: "var(--primary-700)" }}>
                          {formatCurrency(rule.premium_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {isFamilyPlan && plan.family_config && (
            <div className="plan-modal-about-box">
              <span className="plan-modal-heading">
                Family Configuration
              </span>
              <div className="plan-modal-text" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Family Size:</span>
                  <strong>{plan.family_config.min_members}–{plan.family_config.max_members} members</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Coverage Type:</span>
                  <strong>{plan.family_config.coverage_type.replace(/_/g, " ")}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--text-muted)" }}>Status:</span>
                  <strong style={{ color: plan.family_config.is_active ? "var(--accent-emerald)" : "var(--text-muted)" }}>
                    {plan.family_config.is_active ? "Active" : "Inactive"}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {isFamilyPlan && plan.eligible_relationships && plan.eligible_relationships.length > 0 && (
            <div className="plan-modal-about-box">
              <span className="plan-modal-heading">
                Eligible Relationships
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {plan.eligible_relationships.map((rel, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: "8px 12px",
                      background: rel.is_active ? "var(--primary-50)" : "var(--bg-subtle)",
                      borderRadius: "8px",
                      border: rel.is_active ? "1px solid var(--primary-200)" : "1px solid var(--border-light)",
                      minWidth: "140px",
                      opacity: rel.is_active ? 1 : 0.6,
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-main)" }}>
                      {rel.relationship_type}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px" }}>
                      Age: {rel.min_age}–{rel.max_age} yrs
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {includedBenefits.length > 0 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  What is covered under this plan
                </h3>

                <span className="plan-modal-badge-pill">
                  {planTypeLabel}
                </span>
              </div>

              <ul className="plan-modal-bullet-list">
                {includedBenefits.map((item) => (
                  <li
                    key={item.title}
                    className="plan-modal-bullet-item"
                  >
                    <span
                      className="plan-modal-bullet-icon"
                      aria-hidden="true"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </span>

                    <div className="plan-modal-bullet-text">
                      <div className="plan-modal-bullet-line">
                        <strong>{item.title}</strong>
                        <span className="plan-modal-bullet-tag">
                          {item.tag}
                        </span>
                      </div>

                      <p className="plan-modal-bullet-desc">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {excludedBenefits.length > 0 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  Optional Benefits
                </h3>

                <span className="plan-modal-badge-pill">
                  Add-ons
                </span>
              </div>

              <ul className="plan-modal-bullet-list">
                {excludedBenefits.map((item) => (
                  <li
                    key={item.title}
                    className="plan-modal-bullet-item"
                  >
                    <span
                      className="plan-modal-bullet-icon"
                      aria-hidden="true"
                      style={{ color: "var(--accent-amber)" }}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="16" />
                        <line x1="8" y1="12" x2="16" y2="12" />
                      </svg>
                    </span>

                    <div className="plan-modal-bullet-text">
                      <div className="plan-modal-bullet-line">
                        <strong>{item.title}</strong>
                        <span className="plan-modal-bullet-tag">
                          {item.tag}
                        </span>
                      </div>

                      <p className="plan-modal-bullet-desc">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {conditions.length > 0 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  Conditions & Exclusions
                </h3>

                <span className="plan-modal-badge-pill exclusion">
                  Important
                </span>
              </div>

              <ul className="plan-modal-bullet-list">
                {conditions.map((item) => (
                  <li
                    key={item.title}
                    className="plan-modal-bullet-item exclusion-item"
                  >
                    <span
                      className="plan-modal-bullet-icon exclusion-icon"
                      aria-hidden="true"
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </span>

                    <div className="plan-modal-bullet-text">
                      <div className="plan-modal-bullet-line">
                        <strong>{item.title}</strong>

                        <span className="plan-modal-bullet-tag exclusion">
                          {item.tag}
                        </span>
                      </div>

                      <p className="plan-modal-bullet-desc">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {coveredIllnesses.length > 0 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  Illnesses Covered
                </h3>

                <span className="plan-modal-badge-pill">
                  {coveredIllnesses.length} covered
                </span>
              </div>

              <ul className="plan-modal-bullet-list">
                {coveredIllnesses.map((ill, idx) => (
                  <li
                    key={ill.id ?? `${ill.illness_name}-${idx}`}
                    className="plan-modal-bullet-item"
                  >
                    <span
                      className="plan-modal-bullet-icon"
                      aria-hidden="true"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </span>

                    <div className="plan-modal-bullet-text" style={{ width: "100%" }}>
                      <div className="plan-modal-bullet-line">
                        <strong>{ill.illness_name}</strong>
                        <span className="plan-modal-bullet-tag" style={{ textTransform: "capitalize" }}>
                          {ill.category.replace(/_/g, " ")}
                        </span>
                      </div>

                      <p className="plan-modal-bullet-desc">
                        Limit: {ill.coverage_limit ? formatCurrency(ill.coverage_limit) : "Full cover"}
                        {" · "}
                        Waiting period: {ill.waiting_period_months ? `${ill.waiting_period_months} months` : "None"}
                        {ill.notes ? ` · ${ill.notes}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {excludedIllnesses.length > 0 && (
            <div className="plan-modal-section">
              <div className="plan-modal-section-header">
                <h3 className="plan-modal-section-title">
                  Illnesses Not Covered
                </h3>

                <span className="plan-modal-badge-pill exclusion">
                  Excluded
                </span>
              </div>

              <ul className="plan-modal-bullet-list">
                {excludedIllnesses.map((ill, idx) => (
                  <li
                    key={ill.id ?? `${ill.illness_name}-excl-${idx}`}
                    className="plan-modal-bullet-item exclusion-item"
                  >
                    <span
                      className="plan-modal-bullet-icon exclusion-icon"
                      aria-hidden="true"
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </span>

                    <div className="plan-modal-bullet-text" style={{ width: "100%" }}>
                      <div className="plan-modal-bullet-line">
                        <strong>{ill.illness_name}</strong>
                        <span className="plan-modal-bullet-tag exclusion" style={{ textTransform: "capitalize" }}>
                          {ill.category.replace(/_/g, " ")}
                        </span>
                      </div>

                      {ill.notes && (
                        <p className="plan-modal-bullet-desc">
                          {ill.notes}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="plan-modal-footer">
          <button
            type="button"
            className="secondary-btn"
            onClick={onClose}
          >
            Close
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={handleSelectPlan}
            disabled={!plan.is_active}
          >
            {plan.is_active
              ? "Get started with this plan →"
              : "Plan unavailable"}
          </button>
        </div>
      </div>
    </div>
  );
};