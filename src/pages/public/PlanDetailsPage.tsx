import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { formatCurrency, getAvailablePlans, type Plan } from "../../services/plans";
import { useAuth } from "../../context/AuthContext";

const humanize = (str: string): string => {
  return str.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

export const PlanDetailsPage: React.FC = () => {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();

  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!planId) return;
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError("");
        const plans = await getAvailablePlans();
        if (cancelled) return;
        const found = plans.find((p) => p.id === planId);
        if (found) setPlan(found);
        else setError("We couldn't find this plan. It may have been removed.");
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to load plan:", err);
        setError(err instanceof Error ? err.message : "Failed to load plan details.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [planId]);

  const pricingRows = useMemo(() => {
    const rows = new Map<
      string,
      {
        minAge: number;
        maxAge: number;
        coverage: number;
        monthly?: number;
        annual?: number;
      }
    >();

    (plan?.pricing_rules ?? [])
      .filter((r) => r.is_active)
      .forEach((r) => {
        const key = `${r.min_age}-${r.max_age}-${r.coverage_amount}`;
        const row = rows.get(key) ?? {
          minAge: r.min_age,
          maxAge: r.max_age,
          coverage: Number(r.coverage_amount),
        };
        if (r.premium_frequency === "monthly") row.monthly = Number(r.premium_amount);
        if (r.premium_frequency === "annual") row.annual = Number(r.premium_amount);
        rows.set(key, row);
      });

    return [...rows.values()].sort((a, b) => a.minAge - b.minAge || a.coverage - b.coverage);
  }, [plan]);

  if (loading) {
    return (
      <div className="main-content plan-details-page">
        <div className="pdp-state-card">
          <div className="pdp-spinner" aria-hidden="true" />
          <p className="pdp-state-text">Loading plan details...</p>
        </div>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="main-content plan-details-page">
        <div className="pdp-state-card">
          <div className="pdp-state-icon error" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h2 className="pdp-state-title">Unable to load plan</h2>
          <p className="pdp-state-text">{error || "Plan not found."}</p>
          <Link
            to={isAuthenticated ? "/plans" : "/#plans"}
            className="primary-btn"
          >
            ← Back to Explore Plans
          </Link>
        </div>
      </div>
    );
  }

  const monthly = pricingRows.map((r) => r.monthly).filter((v): v is number => v != null);
  const annual = pricingRows.map((r) => r.annual).filter((v): v is number => v != null);
  const minMonthly = monthly.length ? Math.min(...monthly) : undefined;
  const minAnnual = annual.length ? Math.min(...annual) : undefined;
  const maxCoverage = pricingRows.length ? Math.max(...pricingRows.map((r) => r.coverage)) : undefined;

  const benefits = plan.benefits ?? [];
  const includedBenefits = benefits.filter((b) => b.is_included);
  const excludedBenefits = benefits.filter((b) => !b.is_included);
  const illnesses = plan.illness_coverages ?? [];
  const coveredIllnesses = illnesses.filter((i) => i.is_covered);
  const excludedIllnesses = illnesses.filter((i) => !i.is_covered);
  const conditions = plan.conditions ?? [];
  const relationships = plan.eligible_relationships ?? [];

  const handleApply = () => {
    if (isAdmin) {
      navigate("/admin/dashboard");
    } else if (isAuthenticated) {
      navigate(`/customer/apply?planId=${plan.id}`);
    } else {
      navigate(`/login?planId=${plan.id}`);
    }
  };

  return (
    <div className="main-content plan-details-page">
      {/* HERO BANNER */}
      <section className="pdp-hero">
        <div className="pdp-hero-top">
          <Link
            to={isAuthenticated ? "/plans" : "/#plans"}
            className="pdp-back-link"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Back to All Plans
          </Link>

          <div className="pdp-hero-badges">
            <span className="pdp-type-pill">{humanize(plan.plan_type)} Plan</span>
            <span className={`pdp-status-pill ${plan.is_active ? "active" : "inactive"}`}>
              <span className="pdp-status-dot" aria-hidden="true" />
              {plan.is_active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        <div className="pdp-hero-content">
          <h1 className="pdp-title">{plan.name}</h1>
          <p className="pdp-subtitle">
            {plan.description ||
              "Comprehensive health insurance coverage tailored to protect you and your loved ones."}
          </p>
        </div>

        <div className="pdp-kpi-grid">
          <div className="pdp-kpi-card">
            <div className="pdp-kpi-head">
              <span className="pdp-kpi-label">Starting Monthly</span>
              <span className="pdp-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
            </div>
            <strong className="pdp-kpi-value">
              {minMonthly != null ? formatCurrency(minMonthly) : "—"}
              {minMonthly != null && <span className="pdp-kpi-unit">/mo</span>}
            </strong>
          </div>

          <div className="pdp-kpi-card">
            <div className="pdp-kpi-head">
              <span className="pdp-kpi-label">Annual From</span>
              <span className="pdp-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </span>
            </div>
            <strong className="pdp-kpi-value">
              {minAnnual != null ? formatCurrency(minAnnual) : "—"}
              {minAnnual != null && <span className="pdp-kpi-unit">/yr</span>}
            </strong>
          </div>

          <div className="pdp-kpi-card">
            <div className="pdp-kpi-head">
              <span className="pdp-kpi-label">Max Sum Insured</span>
              <span className="pdp-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
            </div>
            <strong className="pdp-kpi-value">
              {maxCoverage != null ? formatCurrency(maxCoverage) : "—"}
            </strong>
          </div>

          <div className="pdp-kpi-card">
            <div className="pdp-kpi-head">
              <span className="pdp-kpi-label">Policy Term</span>
              <span className="pdp-kpi-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
            </div>
            <strong className="pdp-kpi-value">
              {plan.duration_months} <span className="pdp-kpi-unit">months</span>
            </strong>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT GRID */}
      <div className="pdp-layout">
        <div className="pdp-main-col">
          {/* PRICING */}
          <section className="pdp-card">
            <div className="pdp-card-header">
              <div>
                <h2 className="pdp-card-title">Premium &amp; Pricing Tiers</h2>
                <p className="pdp-card-sub">
                  Premiums vary by insured age band and chosen sum insured.
                </p>
              </div>
              {pricingRows.length > 0 && (
                <span className="pdp-count-badge">{pricingRows.length} tiers</span>
              )}
            </div>

            {pricingRows.length === 0 ? (
              <div className="pdp-empty-box">No pricing is available for this plan yet.</div>
            ) : (
              <div className="pdp-table-wrap">
                <table className="pdp-table">
                  <thead>
                    <tr>
                      <th>Age Band</th>
                      <th className="num">Sum Insured</th>
                      <th className="num">Monthly</th>
                      <th className="num">Annual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pricingRows.map((r) => (
                      <tr key={`${r.minAge}-${r.maxAge}-${r.coverage}`}>
                        <td>
                          <span className="pdp-age-chip">
                            {r.minAge}–{r.maxAge} yrs
                          </span>
                        </td>
                        <td className="num strong">{formatCurrency(r.coverage)}</td>
                        <td className={`num ${r.monthly == null ? "muted" : "accent"}`}>
                          {r.monthly != null ? formatCurrency(r.monthly) : "—"}
                        </td>
                        <td className={`num ${r.annual == null ? "muted" : "strong"}`}>
                          {r.annual != null ? formatCurrency(r.annual) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* BENEFITS */}
          <section className="pdp-card">
            <div className="pdp-card-header">
              <div>
                <h2 className="pdp-card-title">What&apos;s Included</h2>
                <p className="pdp-card-sub">
                  Core coverage benefits and optional add-ons available with this policy.
                </p>
              </div>
              {benefits.length > 0 && (
                <span className="pdp-count-badge">{includedBenefits.length} included</span>
              )}
            </div>

            {benefits.length === 0 ? (
              <div className="pdp-empty-box">No benefits have been added to this plan yet.</div>
            ) : (
              <>
                {includedBenefits.length > 0 && (
                  <ul className="pdp-list">
                    {includedBenefits.map((b, idx) => (
                      <li key={b.id ?? idx} className="pdp-list-item included">
                        <span className="pdp-list-icon included" aria-hidden="true">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        </span>
                        <div className="pdp-list-body">
                          <div className="pdp-list-title-row">
                            <strong>{b.benefit_name}</strong>
                            <span className="pdp-mini-tag included">Included</span>
                          </div>
                          {b.description && <p className="pdp-list-desc">{b.description}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {excludedBenefits.length > 0 && (
                  <div className="pdp-subsection">
                    <h3 className="pdp-subsection-title excluded">Not Included or Optional</h3>
                    <ul className="pdp-list">
                      {excludedBenefits.map((b, idx) => (
                        <li key={b.id ?? idx} className="pdp-list-item excluded">
                          <span className="pdp-list-icon excluded" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </span>
                          <div className="pdp-list-body">
                            <div className="pdp-list-title-row">
                              <strong>{b.benefit_name}</strong>
                              <span className="pdp-mini-tag excluded">Optional / Excluded</span>
                            </div>
                            {b.description && <p className="pdp-list-desc">{b.description}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>

          {/* ILLNESS COVERAGE */}
          <section className="pdp-card">
            <div className="pdp-card-header">
              <div>
                <h2 className="pdp-card-title">Illness &amp; Disease Coverage</h2>
                <p className="pdp-card-sub">
                  Waiting period indicates when claims for that specific condition become eligible.
                </p>
              </div>
              {coveredIllnesses.length > 0 && (
                <span className="pdp-count-badge">{coveredIllnesses.length} covered</span>
              )}
            </div>

            {illnesses.length === 0 ? (
              <div className="pdp-empty-box">No illness coverage has been added to this plan yet.</div>
            ) : (
              <>
                {coveredIllnesses.length > 0 && (
                  <div className="pdp-table-wrap">
                    <table className="pdp-table">
                      <thead>
                        <tr>
                          <th>Illness / Condition</th>
                          <th>Category</th>
                          <th className="num">Limit</th>
                          <th className="num">Waiting Period</th>
                        </tr>
                      </thead>
                      <tbody>
                        {coveredIllnesses.map((ill, i) => (
                          <tr key={ill.id ?? `${ill.illness_name}-${i}`}>
                            <td>
                              <strong className="pdp-illness-name">{ill.illness_name}</strong>
                              {ill.notes && <div className="pdp-illness-note">{ill.notes}</div>}
                            </td>
                            <td>
                              <span className="pdp-category-pill">
                                {ill.category.replace(/_/g, " ")}
                              </span>
                            </td>
                            <td className="num strong">
                              {ill.coverage_limit ? formatCurrency(ill.coverage_limit) : "Full cover"}
                            </td>
                            <td className={`num ${ill.waiting_period_months ? "" : "muted"}`}>
                              {ill.waiting_period_months
                                ? `${ill.waiting_period_months} months`
                                : "None"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {excludedIllnesses.length > 0 && (
                  <div className="pdp-subsection">
                    <h3 className="pdp-subsection-title excluded">Not Covered</h3>
                    <ul className="pdp-list">
                      {excludedIllnesses.map((ill, idx) => (
                        <li key={ill.id ?? idx} className="pdp-list-item excluded">
                          <span className="pdp-list-icon excluded" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </span>
                          <div className="pdp-list-body">
                            <div className="pdp-list-title-row">
                              <strong>{ill.illness_name}</strong>
                              <span className="pdp-category-pill">
                                {ill.category.replace(/_/g, " ")}
                              </span>
                            </div>
                            {ill.notes && <p className="pdp-list-desc">{ill.notes}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* STICKY SIDEBAR */}
        <aside className="pdp-sidebar">
          <div className="pdp-card pdp-cta-card">
            <h2 className="pdp-card-title">Plan Overview</h2>

            <div className="pdp-meta-list">
              <div className="pdp-meta-row">
                <span className="pdp-meta-label">Plan Type</span>
                <strong className="pdp-meta-value">{humanize(plan.plan_type)}</strong>
              </div>
              <div className="pdp-meta-row">
                <span className="pdp-meta-label">Entry Age</span>
                <strong className="pdp-meta-value">
                  {plan.min_entry_age}–{plan.max_entry_age} years
                </strong>
              </div>
              <div className="pdp-meta-row">
                <span className="pdp-meta-label">Policy Term</span>
                <strong className="pdp-meta-value">{plan.duration_months} months</strong>
              </div>
              <div className="pdp-meta-row">
                <span className="pdp-meta-label">Hospital Network</span>
                <strong className="pdp-meta-value accent">500+ Cashless</strong>
              </div>
            </div>

            <button
              type="button"
              className="primary-btn pdp-apply-btn"
              onClick={handleApply}
              disabled={!plan.is_active}
            >
              {plan.is_active ? "Apply for this plan →" : "Plan currently unavailable"}
            </button>

            {!isAuthenticated && plan.is_active && (
              <p className="pdp-auth-hint">
                New here?{" "}
                <Link to={`/register?planId=${plan.id}`} className="pdp-inline-link">
                  Create an account
                </Link>{" "}
                to get started.
              </p>
            )}
          </div>

          {plan.family_config && (
            <div className="pdp-card">
              <h2 className="pdp-card-title">Family Cover</h2>

              <div className="pdp-meta-list">
                <div className="pdp-meta-row">
                  <span className="pdp-meta-label">Members Covered</span>
                  <strong className="pdp-meta-value">
                    {plan.family_config.min_members}–{plan.family_config.max_members} members
                  </strong>
                </div>
                <div className="pdp-meta-row">
                  <span className="pdp-meta-label">Coverage Structure</span>
                  <strong className="pdp-meta-value">
                    {humanize(plan.family_config.coverage_type)}
                  </strong>
                </div>
              </div>

              {relationships.length > 0 && (
                <div className="pdp-subsection">
                  <h3 className="pdp-subsection-title">Eligible Relationships</h3>
                  <div className="pdp-chip-group">
                    {relationships.map((rel, i) => (
                      <span key={rel.id ?? `${rel.relationship_type}-${i}`} className="pdp-rel-chip">
                        {humanize(rel.relationship_type)} ({rel.min_age}–{rel.max_age} yrs)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {conditions.length > 0 && (
            <div className="pdp-card">
              <h2 className="pdp-card-title">Terms &amp; Conditions</h2>
              <div className="pdp-conditions-list">
                {conditions.map((c, i) => (
                  <div key={c.id ?? `${c.condition_type}-${i}`} className="pdp-condition-item">
                    <strong className="pdp-condition-title">{humanize(c.condition_type)}</strong>
                    <span className="pdp-condition-val">{c.condition_value}</span>
                    {c.description && <p className="pdp-condition-desc">{c.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
