import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatCurrency, getAvailablePlans, type Plan } from "../../services/plans";
import { PlansExplorer } from "../../components/PlansExplorer";
import { useAuth } from "../../context/AuthContext";

export const ExplorePlansPage: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { isAuthenticated, isCustomer } = useAuth();

  const loadPlans = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAvailablePlans();
      setPlans(data);
    } catch (err) {
      console.error("Failed to load plans:", err);
      setError(
        err instanceof Error ? err.message : "Unable to load insurance plans."
      );
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAvailablePlans()
      .then((data) => {
        if (!cancelled) {
          setPlans(data);
          setError("");
        }
      })
      .catch((err) => {
        console.error("Failed to load plans:", err);
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load insurance plans."
          );
          setPlans([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const activeMonthlyAmounts: number[] = [];
    const coverageAmounts: number[] = [];

    plans.forEach((p) => {
      (p.pricing_rules ?? [])
        .filter((r) => r.is_active)
        .forEach((r) => {
          coverageAmounts.push(Number(r.coverage_amount) || 0);
          if (r.premium_frequency === "monthly") {
            activeMonthlyAmounts.push(Number(r.premium_amount) || 0);
          }
        });
    });

    const minMonthly =
      activeMonthlyAmounts.length > 0 ? Math.min(...activeMonthlyAmounts) : null;
    const maxCoverage =
      coverageAmounts.length > 0 ? Math.max(...coverageAmounts) : null;

    return {
      totalPlans: plans.length,
      minMonthly,
      maxCoverage,
    };
  }, [plans]);

  return (
    <div className="main-content explore-plans-page">
      {/* Focused Explore Plans Banner */}
      <section className="explore-hero-banner">
        <div className="explore-hero-copy">
          <span className="plans-banner-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            Health Insurance Plans
          </span>

          <h1 className="explore-hero-title">Explore Health Plans</h1>
          <p className="explore-hero-desc">
            Compare individual, family floater, and senior citizen health policies with transparent premiums, cashless hospitalization, and instant online enrollment.
          </p>

          <div className="explore-hero-actions">
            {isCustomer ? (
              <Link to="/customer/dashboard" className="explore-banner-link">
                ← Back to My Dashboard
              </Link>
            ) : !isAuthenticated ? (
              <Link to="/register" className="explore-banner-link">
                Create free account →
              </Link>
            ) : null}
          </div>
        </div>

        <div className="explore-hero-stats">
          <div className="explore-hero-stat">
            <span className="explore-hero-stat-label">Active Plans</span>
            <strong className="explore-hero-stat-val">
              {loading ? "—" : stats.totalPlans}
            </strong>
          </div>
          <div className="explore-hero-stat">
            <span className="explore-hero-stat-label">Starting From</span>
            <strong className="explore-hero-stat-val">
              {loading ? "—" : stats.minMonthly ? `${formatCurrency(stats.minMonthly)}/mo` : "Flexible"}
            </strong>
          </div>
          <div className="explore-hero-stat">
            <span className="explore-hero-stat-label">Max Sum Insured</span>
            <strong className="explore-hero-stat-val">
              {loading ? "—" : stats.maxCoverage ? formatCurrency(stats.maxCoverage) : "—"}
            </strong>
          </div>
        </div>
      </section>

      {error && (
        <div className="toast-banner error" role="alert">
          <span>⚠ {error}</span>
          <button type="button" className="secondary-btn" onClick={loadPlans}>
            Retry
          </button>
        </div>
      )}

      <PlansExplorer
        plans={plans}
        loading={loading}
        error={error}
        onRetry={loadPlans}
        title="Available Coverage Options"
        subtitle="Filter by plan type, search benefits, check age eligibility, or compare up to 3 plans side by side."
      />
    </div>
  );
};
