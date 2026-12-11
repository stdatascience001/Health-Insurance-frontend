import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { formatCurrency, type Plan, type PlanPricingRule } from "../services/plans";
import { PlanDetailsModal } from "./PlanDetailsModal";
import { useAuth } from "../context/AuthContext";

type BillingFrequency = "monthly" | "annual";
type SortOption = "recommended" | "price_asc" | "coverage_desc" | "duration_desc";

interface PlansExplorerProps {
  plans: Plan[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  title?: string;
  subtitle?: string;
  showHeader?: boolean;
}

function formatPlanTypeLabel(planType?: string) {
  const normalized = (planType || "individual").trim().toLowerCase();
  if (normalized === "family") return "Family Floater";
  if (normalized === "senior" || normalized === "senior_citizen") return "Senior Citizen";
  if (normalized === "individual") return "Individual";
  return normalized.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getPlanTypeTheme(planType?: string): "individual" | "family" | "senior" {
  const normalized = (planType || "individual").trim().toLowerCase();
  if (normalized === "family") return "family";
  if (normalized === "senior" || normalized === "senior_citizen") return "senior";
  return "individual";
}

function calculateAgeFromDob(dobString: string): number | null {
  const dob = new Date(dobString);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 && age <= 120 ? age : null;
}

function getLowestRuleForFrequency(
  rules: PlanPricingRule[],
  frequency: BillingFrequency,
  ageFilter: number | null
): PlanPricingRule | undefined {
  const ageMatched =
    ageFilter !== null
      ? rules.filter((r) => ageFilter >= r.min_age && ageFilter <= r.max_age)
      : rules;
  const pool = ageMatched.length > 0 ? ageMatched : rules;
  const freqMatches = pool.filter((r) => r.premium_frequency === frequency);
  if (freqMatches.length === 0) return undefined;
  return [...freqMatches].sort((a, b) => Number(a.premium_amount) - Number(b.premium_amount))[0];
}

function getHighestCoverage(rules: PlanPricingRule[], ageFilter: number | null): number {
  const ageMatched =
    ageFilter !== null
      ? rules.filter((r) => ageFilter >= r.min_age && ageFilter <= r.max_age)
      : rules;
  const pool = ageMatched.length > 0 ? ageMatched : rules;
  if (pool.length === 0) return 0;
  return Math.max(...pool.map((r) => Number(r.coverage_amount) || 0));
}

const PlanTypeIcon: React.FC<{ theme: "individual" | "family" | "senior" }> = ({ theme }) => {
  if (theme === "family") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (theme === "senior") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21s-7-4.4-9-9.2C1.6 8 4 5 7 5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3 0 5.4 3 4 6.8C19 16.6 12 21 12 21Z" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
};

export const PlansExplorer: React.FC<PlansExplorerProps> = ({
  plans,
  loading,
  error,
  onRetry,
  title = "Compare & choose your health plan",
  subtitle = "Filter by coverage type, billing frequency, or age to find the right protection.",
  showHeader = true,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const childDobParam = searchParams.get("childDob");
  const initialAgeFromDob = childDobParam ? calculateAgeFromDob(childDobParam) : null;

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [billingFreq, setBillingFreq] = useState<BillingFrequency>("monthly");
  const [sortBy, setSortBy] = useState<SortOption>("recommended");
  const [ageInput, setAgeInput] = useState<string>(
    initialAgeFromDob !== null ? String(initialAgeFromDob) : ""
  );
  const [inspectingPlan, setInspectingPlan] = useState<Plan | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();

  const parsedAge = useMemo(() => {
    if (!ageInput.trim()) return null;
    const num = Number(ageInput);
    if (!Number.isFinite(num) || num < 0 || num > 120) return null;
    return Math.floor(num);
  }, [ageInput]);

  // Available plan type counts
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: plans.length };
    plans.forEach((plan) => {
      const key = (plan.plan_type || "individual").trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [plans]);

  const availableTypes = useMemo(() => {
    const knownOrder = ["individual", "family", "senior", "senior_citizen"];
    const keys = Object.keys(typeCounts).filter((k) => k !== "all");
    keys.sort((a, b) => {
      const ia = knownOrder.indexOf(a);
      const ib = knownOrder.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return keys;
  }, [typeCounts]);

  // Highest coverage plan badge (when >= 2 plans)
  const highestCoveragePlanId = useMemo(() => {
    if (plans.length < 2) return null;
    let bestId: string | null = null;
    let bestCov = 0;
    plans.forEach((p) => {
      const activeRules = (p.pricing_rules ?? []).filter((r) => r.is_active);
      const cov = getHighestCoverage(activeRules, parsedAge);
      if (cov > bestCov) {
        bestCov = cov;
        bestId = p.id;
      }
    });
    return bestId;
  }, [plans, parsedAge]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = plans.filter((plan) => {
      const normalizedType = (plan.plan_type || "individual").trim().toLowerCase();
      if (selectedType !== "all" && normalizedType !== selectedType) {
        return false;
      }

      if (parsedAge !== null) {
        if (parsedAge < plan.min_entry_age || parsedAge > plan.max_entry_age) {
          return false;
        }
      }

      if (q) {
        const nameMatch = plan.name.toLowerCase().includes(q);
        const descMatch = (plan.description || "").toLowerCase().includes(q);
        const typeMatch = formatPlanTypeLabel(plan.plan_type).toLowerCase().includes(q);
        const benefitMatch = (plan.benefits ?? []).some(
          (b) =>
            b.benefit_name.toLowerCase().includes(q) ||
            (b.description || "").toLowerCase().includes(q)
        );
        if (!nameMatch && !descMatch && !typeMatch && !benefitMatch) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === "price_asc") {
      sorted.sort((a, b) => {
        const aRules = (a.pricing_rules ?? []).filter((r) => r.is_active);
        const bRules = (b.pricing_rules ?? []).filter((r) => r.is_active);
        const aRule =
          getLowestRuleForFrequency(aRules, billingFreq, parsedAge) ||
          getLowestRuleForFrequency(aRules, billingFreq === "monthly" ? "annual" : "monthly", parsedAge);
        const bRule =
          getLowestRuleForFrequency(bRules, billingFreq, parsedAge) ||
          getLowestRuleForFrequency(bRules, billingFreq === "monthly" ? "annual" : "monthly", parsedAge);
        const aVal = aRule ? Number(aRule.premium_amount) : Number.MAX_SAFE_INTEGER;
        const bVal = bRule ? Number(bRule.premium_amount) : Number.MAX_SAFE_INTEGER;
        return aVal - bVal;
      });
    } else if (sortBy === "coverage_desc") {
      sorted.sort((a, b) => {
        const aCov = getHighestCoverage((a.pricing_rules ?? []).filter((r) => r.is_active), parsedAge);
        const bCov = getHighestCoverage((b.pricing_rules ?? []).filter((r) => r.is_active), parsedAge);
        return bCov - aCov;
      });
    } else if (sortBy === "duration_desc") {
      sorted.sort((a, b) => b.duration_months - a.duration_months);
    }

    return sorted;
  }, [plans, selectedType, parsedAge, searchQuery, sortBy, billingFreq]);

  const comparePlans = useMemo(
    () => plans.filter((p) => compareIds.includes(p.id)),
    [plans, compareIds]
  );

  const hasActiveFilters =
    selectedType !== "all" || searchQuery.trim() !== "" || parsedAge !== null || sortBy !== "recommended";

  const resetFilters = () => {
    setSelectedType("all");
    setSearchQuery("");
    setAgeInput("");
    setSortBy("recommended");
    if (childDobParam) {
      const next = new URLSearchParams(searchParams);
      next.delete("childDob");
      setSearchParams(next, { replace: true });
    }
  };

  const toggleCompare = (planId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(planId)) {
        return prev.filter((id) => id !== planId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), planId];
      }
      return [...prev, planId];
    });
  };

  const handleBuy = (plan: Plan) => {
    if (isAdmin) {
      navigate("/admin/dashboard");
    } else if (isAuthenticated) {
      navigate(`/customer/apply?planId=${plan.id}`);
    } else {
      navigate(`/login?planId=${plan.id}`);
    }
  };

  return (
    <div className="plans-explorer">
      {/* Header Row */}
      {showHeader && (
        <div className="explorer-header">
          <div>
            <h2 className="section-title">{title}</h2>
            <p className="section-desc">{subtitle}</p>
          </div>

          <div className="explorer-header-actions">
            <div className="billing-segmented" role="group" aria-label="Billing frequency">
              <button
                type="button"
                className={`billing-seg-btn ${billingFreq === "monthly" ? "active" : ""}`}
                onClick={() => setBillingFreq("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`billing-seg-btn ${billingFreq === "annual" ? "active" : ""}`}
                onClick={() => setBillingFreq("annual")}
              >
                Annual
              </button>
            </div>

            <button
              type="button"
              className="secondary-btn explorer-refresh-btn"
              onClick={onRetry}
              disabled={loading}
              title="Refresh available plans"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
              <span>{loading ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Child DOB Context Notice */}
      {initialAgeFromDob !== null && parsedAge === initialAgeFromDob && (
        <div className="explorer-context-banner">
          <div className="explorer-context-copy">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>
              Showing plans eligible for <strong>age {parsedAge} yrs</strong> based on the dependent date of birth you entered.
            </span>
          </div>
          <button
            type="button"
            className="explorer-context-clear"
            onClick={resetFilters}
          >
            Show all ages
          </button>
        </div>
      )}

      {/* Controls Toolbar */}
      {!loading && plans.length > 0 && (
        <div className="explorer-toolbar">
          <div className="explorer-type-pills" role="tablist" aria-label="Filter by plan type">
            <button
              type="button"
              role="tab"
              aria-selected={selectedType === "all"}
              className={`explorer-type-pill ${selectedType === "all" ? "active" : ""}`}
              onClick={() => setSelectedType("all")}
            >
              <span>All Plans</span>
              <span className="explorer-pill-count">{typeCounts.all || 0}</span>
            </button>

            {availableTypes.map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                role="tab"
                aria-selected={selectedType === typeKey}
                className={`explorer-type-pill ${selectedType === typeKey ? "active" : ""}`}
                onClick={() => setSelectedType(typeKey)}
              >
                <PlanTypeIcon theme={getPlanTypeTheme(typeKey)} />
                <span>{formatPlanTypeLabel(typeKey)}</span>
                <span className="explorer-pill-count">{typeCounts[typeKey] || 0}</span>
              </button>
            ))}
          </div>

          <div className="explorer-filters-right">
            <div className="explorer-search-wrap">
              <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                className="explorer-search-input"
                placeholder="Search plans or benefits..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search insurance plans"
              />
            </div>

            <div className="explorer-age-wrap" title="Filter plans eligible for an applicant's age">
              <label htmlFor="explorer-age-filter" className="explorer-age-label">
                Age
              </label>
              <input
                id="explorer-age-filter"
                type="number"
                min={0}
                max={120}
                placeholder="Any"
                className="explorer-age-input"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
              />
            </div>

            <select
              className="explorer-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort plans"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="price_asc">Lowest Premium</option>
              <option value="coverage_desc">Highest Coverage</option>
              <option value="duration_desc">Longest Term</option>
            </select>
          </div>
        </div>
      )}

      {/* Results Meta Line */}
      {!loading && plans.length > 0 && (
        <div className="explorer-results-meta">
          <span>
            Showing <strong>{filteredPlans.length}</strong> of <strong>{plans.length}</strong>{" "}
            {plans.length === 1 ? "plan" : "plans"}
            {parsedAge !== null ? ` for age ${parsedAge} yrs` : ""}
          </span>

          <div className="explorer-meta-right">
            {hasActiveFilters && (
              <button type="button" className="explorer-reset-link" onClick={resetFilters}>
                Reset filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="explorer-grid" aria-busy="true" aria-label="Loading plans">
          {[0, 1, 2].map((i) => (
            <div key={i} className="explore-plan-card skeleton">
              <div className="explore-card-accent" />
              <div className="explore-card-body">
                <div className="skeleton-block skeleton-line w60" />
                <div className="skeleton-block skeleton-line w90" />
                <div className="skeleton-block skeleton-box" />
                <div className="skeleton-block skeleton-line w75" style={{ marginTop: "1rem" }} />
                <div className="skeleton-block skeleton-line w60" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty Backend State */}
      {!loading && !error && plans.length === 0 && (
        <div className="explorer-empty-card">
          <div className="empty-illustration">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h3>No plans available right now</h3>
          <p>
            New health insurance plans will appear here as soon as they are published.
          </p>
          <button type="button" className="secondary-btn" onClick={onRetry}>
            Check again
          </button>
        </div>
      )}

      {/* Empty Filter Match State */}
      {!loading && plans.length > 0 && filteredPlans.length === 0 && (
        <div className="explorer-empty-card">
          <div className="empty-illustration">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
          <h3>No plans match your current filters</h3>
          <p>
            Try adjusting your age filter, clearing the search query, or switching back to all plan types.
          </p>
          <button type="button" className="primary-btn" onClick={resetFilters}>
            Reset all filters
          </button>
        </div>
      )}

      {/* Plans Card Grid */}
      {!loading && filteredPlans.length > 0 && (
        <div className="explorer-grid">
          {filteredPlans.map((plan) => {
            const theme = getPlanTypeTheme(plan.plan_type);
            const planTypeLabel = formatPlanTypeLabel(plan.plan_type);
            const activeRules = (plan.pricing_rules ?? []).filter((r) => r.is_active);
            const primaryRule = getLowestRuleForFrequency(activeRules, billingFreq, parsedAge);
            const altFreq: BillingFrequency = billingFreq === "monthly" ? "annual" : "monthly";
            const fallbackRule = !primaryRule
              ? getLowestRuleForFrequency(activeRules, altFreq, parsedAge)
              : undefined;
            const shownRule = primaryRule || fallbackRule;
            const shownFreq = primaryRule ? billingFreq : altFreq;

            const hasMultipleTiers =
              activeRules.filter((r) => r.premium_frequency === shownFreq).length > 1;
            const maxCoverage = getHighestCoverage(activeRules, parsedAge);

            const includedBenefits = (plan.benefits ?? []).filter((b) => b.is_included);
            const activeRelationships = (plan.eligible_relationships ?? []).filter((r) => r.is_active);
            const isSelectedForCompare = compareIds.includes(plan.id);
            const isHighestCover = highestCoveragePlanId === plan.id;

            return (
              <article
                key={plan.id}
                className={`explore-plan-card theme-${theme} ${
                  isSelectedForCompare ? "is-comparing" : ""
                }`}
              >
                <div className={`explore-card-accent theme-${theme}`} />

                <div className="explore-card-body">
                  {/* Top Badges & Compare Toggle */}
                  <div className="explore-card-top">
                    <div className="explore-card-badges">
                      <span className={`explore-type-badge theme-${theme}`}>
                        <PlanTypeIcon theme={theme} />
                        <span>{planTypeLabel}</span>
                      </span>

                      {isHighestCover && (
                        <span className="explore-highlight-badge">
                          Highest Cover
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className={`explore-compare-toggle ${isSelectedForCompare ? "active" : ""}`}
                      onClick={() => toggleCompare(plan.id)}
                      aria-pressed={isSelectedForCompare}
                      title={
                        isSelectedForCompare
                          ? "Remove from comparison"
                          : "Add to side-by-side comparison (up to 3)"
                      }
                    >
                      <span className="compare-check-box" aria-hidden="true">
                        {isSelectedForCompare && (
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        )}
                      </span>
                      <span>{isSelectedForCompare ? "Comparing" : "Compare"}</span>
                    </button>
                  </div>

                  {/* Plan Title & Description */}
                  <div className="explore-card-heading">
                    <h3 className="explore-card-title">{plan.name}</h3>
                    <p className="explore-card-desc">
                      {plan.description ||
                        `Comprehensive healthcare protection tailored for ${planTypeLabel.toLowerCase()} coverage.`}
                    </p>
                  </div>

                  {/* Hero Price & Coverage Split Panel */}
                  <div className="explore-price-panel">
                    <div className="explore-price-col">
                      <span className="explore-price-kicker">
                        {shownRule
                          ? hasMultipleTiers && parsedAge === null
                            ? "Starting from"
                            : parsedAge !== null
                              ? `For age ${parsedAge} yrs`
                              : `${shownFreq === "monthly" ? "Monthly" : "Annual"} premium`
                          : "Pricing"}
                      </span>

                      <div className="explore-price-main">
                        <strong className="explore-price-amount">
                          {shownRule ? formatCurrency(shownRule.premium_amount) : "Custom"}
                        </strong>
                        {shownRule && (
                          <span className="explore-price-unit">
                            / {shownFreq === "monthly" ? "mo" : "yr"}
                          </span>
                        )}
                      </div>

                      {!primaryRule && fallbackRule && (
                        <span className="explore-price-fallback-note">
                          Billed {altFreq === "annual" ? "annually" : "monthly"} only
                        </span>
                      )}
                    </div>

                    <div className="explore-coverage-col">
                      <span className="explore-coverage-kicker">Sum Insured</span>
                      <strong className="explore-coverage-amount">
                        {maxCoverage > 0 ? formatCurrency(maxCoverage) : "—"}
                      </strong>
                      <span className="explore-coverage-sub">
                        {theme === "family" ? "per member" : "annual cover"}
                      </span>
                    </div>
                  </div>

                  {/* Uniform 3-stat Key Specs */}
                  <dl className="explore-specs-row">
                    <div className="explore-spec-cell">
                      <dt>Policy Term</dt>
                      <dd>{plan.duration_months} mos</dd>
                    </div>
                    <div className="explore-spec-cell">
                      <dt>Entry Age</dt>
                      <dd>
                        {plan.min_entry_age}–{plan.max_entry_age} yrs
                      </dd>
                    </div>
                    <div className="explore-spec-cell">
                      <dt>{theme === "family" ? "Members" : "Coverage"}</dt>
                      <dd>
                        {theme === "family" && plan.family_config
                          ? `${plan.family_config.min_members}–${plan.family_config.max_members} people`
                          : "1 person"}
                      </dd>
                    </div>
                  </dl>

                  {/* Eligible Family Relationships */}
                  {theme === "family" && activeRelationships.length > 0 && (
                    <div className="explore-relationships-box">
                      <span className="explore-rel-label">Covers:</span>
                      <div className="explore-rel-chips">
                        {activeRelationships.slice(0, 3).map((rel, idx) => (
                          <span key={rel.id || idx} className="explore-rel-chip">
                            {rel.relationship_type}
                          </span>
                        ))}
                        {activeRelationships.length > 3 && (
                          <span className="explore-rel-more">
                            +{activeRelationships.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Key Benefits Preview */}
                  <div className="explore-benefits-box">
                    <div className="explore-benefits-header">
                      <span>Included Benefits</span>
                      {includedBenefits.length > 0 && (
                        <span className="explore-benefits-count">
                          {includedBenefits.length} included
                        </span>
                      )}
                    </div>

                    {includedBenefits.length > 0 ? (
                      <ul className="explore-benefits-list">
                        {includedBenefits.slice(0, 3).map((benefit, idx) => (
                          <li key={benefit.id || idx}>
                            <span className="explore-benefit-check" aria-hidden="true">
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                <path d="M20 6 9 17l-5-5" />
                              </svg>
                            </span>
                            <span>{benefit.benefit_name}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="explore-benefits-empty">
                        Cashless hospitalization and standard medical protection included.
                      </p>
                    )}

                    {includedBenefits.length > 3 && (
                      <button
                        type="button"
                        className="explore-more-benefits-btn"
                        onClick={() => setInspectingPlan(plan)}
                      >
                        +{includedBenefits.length - 3} more benefits & exclusions →
                      </button>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="explore-card-actions">
                    <button
                      type="button"
                      className="secondary-btn explore-btn-details"
                      onClick={() => setInspectingPlan(plan)}
                    >
                      View details
                    </button>

                    <button
                      type="button"
                      className="primary-btn explore-btn-apply"
                      disabled={!plan.is_active}
                      onClick={() => handleBuy(plan)}
                    >
                      {plan.is_active ? "Apply now →" : "Unavailable"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Floating Comparison Bar */}
      {comparePlans.length > 0 && (
        <div className="compare-tray" role="region" aria-label="Selected plans for comparison">
          <div className="compare-tray-inner">
            <div className="compare-tray-left">
              <span className="compare-tray-title">
                Compare Plans ({comparePlans.length}/3)
              </span>
              <div className="compare-tray-chips">
                {comparePlans.map((p) => (
                  <span key={p.id} className="compare-tray-chip">
                    <span>{p.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p.id)}
                      aria-label={`Remove ${p.name} from comparison`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="compare-tray-actions">
              <button
                type="button"
                className="compare-clear-btn"
                onClick={() => setCompareIds([])}
              >
                Clear
              </button>
              <button
                type="button"
                className="primary-btn"
                disabled={comparePlans.length < 2}
                onClick={() => setShowCompareModal(true)}
                title={
                  comparePlans.length < 2
                    ? "Select at least 2 plans to compare side by side"
                    : "Open side-by-side plan comparison"
                }
              >
                {comparePlans.length < 2
                  ? "Select 1 more to compare"
                  : `Compare ${comparePlans.length} Plans`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plan Details Modal */}
      <PlanDetailsModal
        plan={inspectingPlan}
        onClose={() => setInspectingPlan(null)}
      />

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && comparePlans.length >= 2 && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCompareModal(false)}
        >
          <div
            className="modal-card compare-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="compare-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header-banner plan-modal-header">
              <div className="modal-header-top">
                <span className="modal-badge">Side-by-Side Comparison</span>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowCompareModal(false)}
                  aria-label="Close comparison modal"
                >
                  ✕
                </button>
              </div>
              <h2 className="modal-title" id="compare-modal-title">
                Compare Selected Insurance Plans
              </h2>
              <p className="modal-subtitle">
                Review premiums, sum insured, age eligibility, and included benefits side by side.
              </p>
            </div>

            <div className="compare-modal-body">
              <div className="compare-table-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Feature</th>
                      {comparePlans.map((p) => (
                        <th key={p.id}>
                          <div className="compare-th-plan">
                            <span className={`explore-type-badge theme-${getPlanTypeTheme(p.plan_type)}`}>
                              {formatPlanTypeLabel(p.plan_type)}
                            </span>
                            <strong>{p.name}</strong>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Monthly Premium</td>
                      {comparePlans.map((p) => {
                        const r = getLowestRuleForFrequency(
                          (p.pricing_rules ?? []).filter((x) => x.is_active),
                          "monthly",
                          parsedAge
                        );
                        return (
                          <td key={p.id} className="compare-val-strong">
                            {r ? `${formatCurrency(r.premium_amount)} / mo` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td>Annual Premium</td>
                      {comparePlans.map((p) => {
                        const r = getLowestRuleForFrequency(
                          (p.pricing_rules ?? []).filter((x) => x.is_active),
                          "annual",
                          parsedAge
                        );
                        return (
                          <td key={p.id} className="compare-val-strong">
                            {r ? `${formatCurrency(r.premium_amount)} / yr` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td>Max Sum Insured</td>
                      {comparePlans.map((p) => {
                        const cov = getHighestCoverage(
                          (p.pricing_rules ?? []).filter((x) => x.is_active),
                          parsedAge
                        );
                        return (
                          <td key={p.id} className="compare-val-emerald">
                            {cov > 0 ? formatCurrency(cov) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td>Policy Term</td>
                      {comparePlans.map((p) => (
                        <td key={p.id}>{p.duration_months} months</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Entry Age</td>
                      {comparePlans.map((p) => (
                        <td key={p.id}>
                          {p.min_entry_age} – {p.max_entry_age} years
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Members Covered</td>
                      {comparePlans.map((p) => (
                        <td key={p.id}>
                          {p.plan_type === "family" && p.family_config
                            ? `${p.family_config.min_members}–${p.family_config.max_members} members`
                            : "1 policyholder"}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Included Benefits</td>
                      {comparePlans.map((p) => {
                        const inc = (p.benefits ?? []).filter((b) => b.is_included);
                        return (
                          <td key={p.id}>
                            {inc.length > 0 ? (
                              <ul className="compare-benefit-list">
                                {inc.slice(0, 5).map((b, idx) => (
                                  <li key={b.id || idx}>✓ {b.benefit_name}</li>
                                ))}
                                {inc.length > 5 && (
                                  <li className="compare-benefit-more">
                                    +{inc.length - 5} more
                                  </li>
                                )}
                              </ul>
                            ) : (
                              "Standard coverage"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td>Exclusions / Conditions</td>
                      {comparePlans.map((p) => (
                        <td key={p.id}>
                          {(p.conditions ?? []).length > 0
                            ? `${p.conditions.length} listed`
                            : "None listed"}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td />
                      {comparePlans.map((p) => (
                        <td key={p.id}>
                          <button
                            type="button"
                            className="primary-btn"
                            style={{ width: "100%", justifyContent: "center" }}
                            onClick={() => {
                              setShowCompareModal(false);
                              handleBuy(p);
                            }}
                          >
                            Apply →
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
