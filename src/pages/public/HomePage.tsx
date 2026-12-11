import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getAvailablePlans, type Plan } from "../../services/plans";
import { PlansExplorer } from "../../components/PlansExplorer";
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

  const scrollToPlans = () => {
    plansSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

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
      <section className="hero">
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
              onClick={scrollToPlans}
            >
              Browse plans
            </button>

            <Link to="/plans" className="hero-btn-ghost">
              Explore &amp; compare all
            </Link>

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
        <PlansExplorer
          plans={plans}
          loading={loading}
          error={error}
          onRetry={loadPlans}
          title="Choose your insurance plan"
          subtitle="Filter by plan type, billing frequency, or age, and compare coverage options side by side."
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

      {/* FINAL CTA */}
      {!isAuthenticated && (
        <section className="cta-band">
          <div>
            <h2 className="cta-title">Ready to protect your health?</h2>

            <p className="cta-text">
              Create a free account and apply for a plan in minutes.
            </p>
          </div>

          <Link to="/register" className="hero-btn-light">
            Create account
          </Link>
        </section>
      )}
    </div>
  );
};
