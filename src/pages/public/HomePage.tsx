import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatCurrency, getAvailablePlans, type Plan } from "../../services/plans";
import { PlansExplorer } from "../../components/PlansExplorer";
import { ContactUs } from "./ContactUs";
import { useAuth } from "../../context/AuthContext";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1000&auto=format&fit=crop&q=80";

/* ---------- Small inline icons ---------- */
const Icon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/* ---------- Phone notifications (hero) ---------- */
type NotifKind = "success" | "claim";

const NOTIF_ICONS: Record<NotifKind, React.ReactNode> = {
  success: (
    <path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4" />
  ),
  claim: (
    <path d="M12 21s-7-4.4-9-9.2C1.6 8 4 5 7 5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3 0 5.4 3 4 6.8C19 16.6 12 21 12 21Z" />
  ),
};

type NotifItem = {
  kind: NotifKind;
  title: string;
  text: string;
};

/* ---------- Features ---------- */
const FEATURES = [
  {
    title: "Cashless hospitalization",
    text: "Get treated at network hospitals without paying upfront.",
    icon: (
      <Icon>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
        <path d="M12 11v5M9.5 13.5h5" />
      </Icon>
    ),
  },
  {
    title: "Clear, upfront pricing",
    text: "Compare monthly and annual premiums by age before you enroll.",
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 8h6M9 12h6M10 8c3 0 4 1.5 4 2.5S12.5 13 10 13l4 4" />
      </Icon>
    ),
  },
  {
    title: "Fully digital enrollment",
    text: "Apply online in minutes. No branch visits, no paper forms.",
    icon: (
      <Icon>
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path d="M11 18.5h2" />
      </Icon>
    ),
  },
  {
    title: "Individual & family cover",
    text: "Flexible plans for solo policyholders, families, and seniors.",
    icon: (
      <Icon>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c0-3.6 3-6 7-6s7 2.4 7 6" />
      </Icon>
    ),
  },
];

/* ---------- Steps ---------- */
const STEPS = [
  {
    title: "Pick a plan",
    text: "Filter by type or age, compare benefits side by side, and inspect full coverage.",
  },
  {
    title: "Create your account",
    text: "Register with your details and submit your application online.",
  },
  {
    title: "Get covered",
    text: "Once approved, your policy is active and ready to use.",
  },
];

export const HomePage: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const plansSectionRef = useRef<HTMLElement>(null);

  const staticNotifs: NotifItem[] = [
    {
      kind: "success",
      title: "Policy activated",
      text: "You are covered. Welcome aboard.",
    },
    {
      kind: "claim",
      title: "Cashless claim",
      text: "The hospital bill was settled directly.",
    },
    {
      kind: "success",
      title: "Application",
      text: "Insurance application is under review.",
    },
  ];

  const scrollToSection = useCallback((sectionId: string) => {
    if (sectionId === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(sectionId);
    target?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  useEffect(() => {
    const hash = location.hash.replace("#", "");
    if (!hash) return;

    const timer = window.setTimeout(() => {
      scrollToSection(hash);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [location.hash, scrollToSection]);

  const planStats = useMemo(() => {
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

    return {
      totalPlans: plans.length,
      minMonthly:
        activeMonthlyAmounts.length > 0 ? Math.min(...activeMonthlyAmounts) : null,
      maxCoverage:
        coverageAmounts.length > 0 ? Math.max(...coverageAmounts) : null,
    };
  }, [plans]);

  const loadPlans = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAvailablePlans();
      setPlans(data);
    } catch (err) {
      console.error("Failed to load plans:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load insurance plans."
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
            err instanceof Error
              ? err.message
              : "Unable to load insurance plans."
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

  return (
    <div className="main-content home-page">
      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-copy">
          <span className="hero-badge">
            Individual &amp; family health insurance
          </span>

          <h1 className="hero-title">
            Health cover that is simple, clear and yours.
          </h1>

          <p className="hero-desc">
            Choose a plan built for you or your family. Compare premiums and
            coverage upfront, then enroll online with cashless hospitalization
            included.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="hero-btn-light"
              onClick={() => scrollToSection("plans")}
            >
              Explore plans
            </button>

            <button
              type="button"
              className="hero-btn-ghost"
              onClick={() => scrollToSection("contact")}
            >
              Contact us
            </button>

            {!isAuthenticated && (
              <Link to="/register" className="hero-btn-ghost">
                Create account
              </Link>
            )}
          </div>

          <ul className="hero-points">
            <li>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Cashless claims
            </li>

            <li>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
              100% online enrollment
            </li>

            <li>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Transparent pricing
            </li>
          </ul>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <img src={HERO_IMAGE} alt="" className="hero-img" />

          <div className="hero-notifs">
            {staticNotifs.map((item, slot) => (
              <div
                key={item.title}
                className={`notif ${
                  slot % 2 === 0 ? "notif-left" : "notif-right"
                } slot-${slot}`}
              >
                <span className={`notif-icon ${item.kind}`}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {NOTIF_ICONS[item.kind]}
                  </svg>
                </span>

                <div className="notif-body">
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>

                <em className="notif-time">now</em>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="feature-row" aria-label="Why choose us">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature-item">
            <span className="feature-icon">{f.icon}</span>

            <div>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-text">{f.text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* ERROR BANNER */}
      {error && (
        <div className="toast-banner error" role="alert">
          <span>⚠ {error}</span>

          <button className="secondary-btn" onClick={loadPlans}>
            Retry
          </button>
        </div>
      )}

      {/* PLANS */}
      <section ref={plansSectionRef} className="plans-section" id="plans">
        <div className="spa-plans-summary-strip" aria-label="Plans overview">
          <div className="spa-plans-summary-copy">
            <span className="plans-banner-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              Explore Plans
            </span>
            <p className="spa-plans-summary-text">
              Compare individual, family floater, and senior citizen health policies with upfront pricing and cashless hospitalization.
            </p>
          </div>

          <div className="spa-plans-summary-stats">
            <div className="spa-summary-stat">
              <span>Active Plans</span>
              <strong>{loading ? "—" : planStats.totalPlans}</strong>
            </div>
            <div className="spa-summary-stat">
              <span>Starting From</span>
              <strong>
                {loading
                  ? "—"
                  : planStats.minMonthly
                    ? `${formatCurrency(planStats.minMonthly)}/mo`
                    : "Flexible"}
              </strong>
            </div>
            <div className="spa-summary-stat">
              <span>Max Sum Insured</span>
              <strong>
                {loading
                  ? "—"
                  : planStats.maxCoverage
                    ? formatCurrency(planStats.maxCoverage)
                    : "—"}
              </strong>
            </div>
          </div>
        </div>

        <PlansExplorer
          plans={plans}
          loading={loading}
          error={error}
          onRetry={loadPlans}
          title="Choose your insurance plan"
          subtitle="Filter by plan type, billing frequency, or age, and inspect coverage options side by side."
        />
      </section>

      {/* HOW IT WORKS */}
      <section className="steps-section" aria-label="How it works">
        <h2 className="section-title">Get covered in three steps</h2>

        <ol className="steps-list">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step-item">
              <span className="step-number">{i + 1}</span>
              <h3 className="step-title">{s.title}</h3>
              <p className="step-text">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CONTACT US SECTION */}
      <ContactUs
        embedded
        onExplorePlans={() => scrollToSection("plans")}
      />

      {/* FINAL CTA */}
      {!isAuthenticated && (
        <section className="cta-band">
          <div>
            <h2 className="cta-title">Ready to protect your health?</h2>

            <p className="cta-text">
              Create a free account and apply for a plan in minutes.
            </p>
          </div>

          <div className="cta-band-actions">
            <button
              type="button"
              className="hero-btn-ghost"
              onClick={() => scrollToSection("plans")}
            >
              Browse plans
            </button>
            <Link to="/register" className="hero-btn-light">
              Create account
            </Link>
          </div>
        </section>
      )}

      {/* PUBLIC SPA FOOTER */}
      <footer className="spa-public-footer">
        <div className="spa-footer-brand">
          <strong>Health Care</strong>
          <span>Individual &amp; Family Health Insurance</span>
        </div>

        <nav className="spa-footer-links" aria-label="Public page sections">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
          >
            Home
          </a>
          <a
            href="#plans"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("plans");
            }}
          >
            Explore Plans
          </a>
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("contact");
            }}
          >
            Contact Us
          </a>
          {!isAuthenticated && (
            <>
              <Link to="/login">Sign In</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </footer>
    </div>
  );
};
