import React, { useEffect, useMemo, useState } from "react";
import {
  createPlan,
  formatCurrency,
  getPlanById,
  updatePlan,
  type Plan,
  type PlanCreate,
  type PlanIllnessCoverage,
} from "../services/plans";

interface AdminPlanModalProps {
  editingPlan: Plan | null;
  token: string | null;
  onClose: () => void;
  onSaved: (plan: Plan, mode: "create" | "edit") => void;
}

interface PricingRuleForm {
  min_age: string;
  max_age: string;
  coverage_amount: string;
  duration_months: string;
  premium_frequency: "annual" | "monthly";
  premium_amount: string;
  is_active: boolean;
}

interface BenefitForm {
  benefit_name: string;
  description: string;
  is_included: boolean;
}

interface FamilyRelationshipForm {
  id?: string;
  relationship_type: string;
  min_age: string;
  max_age: string;
  is_active: boolean;
}

interface ConditionForm {
  condition_type: string;
  condition_value: string;
  description: string;
}

interface IllnessCoverageForm {
  id?: string;
  illness_name: string;
  category: string;
  is_covered: boolean;
  coverage_limit: string;
  waiting_period_months: string;
  notes: string;
}

type ModalStep = "basics" | "pricing" | "benefits" | "illness" | "family";

const PLAN_TYPE_OPTIONS = [
  {
    value: "individual",
    label: "Individual",
    hint: "Single policyholder cover",
  },
  {
    value: "family",
    label: "Family Floater",
    hint: "Multi-member family cover",
  },
  {
    value: "senior",
    label: "Senior Citizen",
    hint: "Tailored for older adults",
  },
  {
    value: "critical_illness",
    label: "Critical Illness",
    hint: "Serious condition cover",
  },
  {
    value: "comprehensive",
    label: "Comprehensive",
    hint: "All-round health protection",
  },
];

const COVERAGE_PRESETS = [
  { label: "₹5L", value: 500000 },
  { label: "₹10L", value: 1000000 },
  { label: "₹20L", value: 2000000 },
  { label: "₹50L", value: 5000000 },
  { label: "₹1Cr", value: 10000000 },
];

const DURATION_PRESETS = [
  { label: "12 Months", value: 12 },
  { label: "24 Months", value: 24 },
  { label: "36 Months", value: 36 },
];

const BENEFIT_TEMPLATES: BenefitForm[] = [
  {
    benefit_name: "Cashless Hospitalization",
    description: "Direct bill settlement across 500+ network hospitals.",
    is_included: true,
  },
  {
    benefit_name: "Pre & Post Hospitalization",
    description: "Covers 30 days pre and 60 days post hospitalization expenses.",
    is_included: true,
  },
  {
    benefit_name: "Daycare Procedures",
    description: "Coverage for medical procedures requiring less than 24h stay.",
    is_included: true,
  },
  {
    benefit_name: "Ambulance Cover",
    description: "Emergency road ambulance expenses up to policy limit.",
    is_included: true,
  },
  {
    benefit_name: "Annual Preventive Health Checkup",
    description: "Complimentary yearly diagnostic screening.",
    is_included: true,
  },
  {
    benefit_name: "Maternity & Newborn Cover",
    description: "Optional add-on coverage for delivery and newborn care.",
    is_included: false,
  },
];

const CONDITION_TEMPLATES: ConditionForm[] = [
  {
    condition_type: "waiting_period",
    condition_value: "30 days",
    description: "Initial waiting period from policy start date (except accidents).",
  },
  {
    condition_type: "waiting_period",
    condition_value: "24 months",
    description: "Pre-existing disease waiting period before full coverage.",
  },
  {
    condition_type: "copay",
    condition_value: "10%",
    description: "Policyholder co-payment share on eligible hospital claims.",
  },
  {
    condition_type: "room_rent",
    condition_value: "Single Private Room",
    description: "Eligible hospital room category without proportionate deduction.",
  },
];

const RELATIONSHIP_PRESETS: Array<{
  relationship_type: string;
  min_age: string;
  max_age: string;
}> = [
  { relationship_type: "Spouse", min_age: "18", max_age: "75" },
  { relationship_type: "Son", min_age: "0", max_age: "25" },
  { relationship_type: "Daughter", min_age: "0", max_age: "25" },
  { relationship_type: "Father", min_age: "35", max_age: "85" },
  { relationship_type: "Mother", min_age: "35", max_age: "85" },
];

function formatLakhsWords(amount: number | string) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value >= 10000000) {
    const cr = value / 10000000;
    return `${cr % 1 === 0 ? cr : cr.toFixed(2)} Crore${cr > 1 ? "s" : ""}`;
  }
  if (value >= 100000) {
    const lk = value / 100000;
    return `${lk % 1 === 0 ? lk : lk.toFixed(1)} Lakh${lk > 1 ? "s" : ""}`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${k % 1 === 0 ? k : k.toFixed(1)}k`;
  }
  return "";
}

const makePricingRule = (
  minAge = "18",
  maxAge = "65",
  duration = "12",
  frequency: "annual" | "monthly" = "monthly"
): PricingRuleForm => ({
  min_age: minAge,
  max_age: maxAge,
  coverage_amount: "1000000",
  duration_months: duration,
  premium_frequency: frequency,
  premium_amount: "",
  is_active: true,
});

const emptyBenefit = (): BenefitForm => ({
  benefit_name: "",
  description: "",
  is_included: true,
});

const emptyCondition = (): ConditionForm => ({
  condition_type: "waiting_period",
  condition_value: "",
  description: "",
});

const emptyFamilyRelationship = (): FamilyRelationshipForm => ({
  relationship_type: "",
  min_age: "0",
  max_age: "100",
  is_active: true,
});

export const AdminPlanModal: React.FC<AdminPlanModalProps> = ({
  editingPlan,
  token,
  onClose,
  onSaved,
}) => {
  const [activeStep, setActiveStep] = useState<ModalStep>("basics");
  const [loadingDetails, setLoadingDetails] = useState(
    Boolean(editingPlan && token)
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Basic info
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [planType, setPlanType] = useState("individual");
  const [minEntryAge, setMinEntryAge] = useState("18");
  const [maxEntryAge, setMaxEntryAge] = useState("65");
  const [durationMonths, setDurationMonths] = useState("12");

  // Dynamic sections
  const [pricingRules, setPricingRules] = useState<PricingRuleForm[]>([
    makePricingRule("18", "65", "12", "monthly"),
  ]);
  const [benefits, setBenefits] = useState<BenefitForm[]>(() =>
    editingPlan ? [] : [{ ...BENEFIT_TEMPLATES[0] }, { ...BENEFIT_TEMPLATES[1] }]
  );
  const [conditions, setConditions] = useState<ConditionForm[]>([]);
  const [illnessCoverages, setIllnessCoverages] = useState<IllnessCoverageForm[]>([]);

  // Family config
  const [minMembers, setMinMembers] = useState("2");
  const [maxMembers, setMaxMembers] = useState("6");
  const [familyConfigActive, setFamilyConfigActive] = useState(true);
  const [eligibleRelationships, setEligibleRelationships] = useState<
    FamilyRelationshipForm[]
  >([]);

  const steps = useMemo(() => {
    const base: Array<{ id: ModalStep; label: string; short: string }> = [
      { id: "basics", label: "Basics & Eligibility", short: "Basics" },
      { id: "pricing", label: "Pricing & Coverage", short: "Pricing" },
      { id: "benefits", label: "Benefits & Rules", short: "Benefits" },
      { id: "illness", label: "Illness Coverage", short: "Illness" },
    ];
    if (planType === "family") {
      base.push({ id: "family", label: "Family Setup", short: "Family" });
    }
    return base;
  }, [planType]);

  // Load plan details when editing an existing plan
  useEffect(() => {
    if (!editingPlan || !token) return;

    let cancelled = false;

    getPlanById(token, editingPlan.id)
      .then((existingPlan) => {
        if (cancelled) return;

        setName(existingPlan.name);
        setDescription(existingPlan.description ?? "");
        setPlanType(existingPlan.plan_type);
        setMinEntryAge(String(existingPlan.min_entry_age));
        setMaxEntryAge(String(existingPlan.max_entry_age));
        setDurationMonths(String(existingPlan.duration_months));

        const mappedRules = (existingPlan.pricing_rules ?? []).map((rule) => ({
          min_age: String(rule.min_age),
          max_age: String(rule.max_age),
          coverage_amount: String(rule.coverage_amount),
          duration_months: String(rule.duration_months),
          premium_frequency: rule.premium_frequency.trim() as "annual" | "monthly",
          premium_amount: String(rule.premium_amount),
          is_active: rule.is_active,
        }));
        setPricingRules(
          mappedRules.length > 0
            ? mappedRules
            : [
                makePricingRule(
                  String(existingPlan.min_entry_age),
                  String(existingPlan.max_entry_age),
                  String(existingPlan.duration_months),
                  "monthly"
                ),
              ]
        );

        setBenefits(
          (existingPlan.benefits ?? []).map((benefit) => ({
            benefit_name: benefit.benefit_name,
            description: benefit.description ?? "",
            is_included: benefit.is_included,
          }))
        );

        setConditions(
          (existingPlan.conditions ?? []).map((condition) => ({
            condition_type: condition.condition_type,
            condition_value: condition.condition_value,
            description: condition.description ?? "",
          }))
        );

        setIllnessCoverages(
          (existingPlan.illness_coverages ?? []).map((illness) => ({
            id: illness.id,
            illness_name: illness.illness_name,
            category: illness.category,
            is_covered: illness.is_covered,
            coverage_limit: illness.coverage_limit?.toString() || "",
            waiting_period_months: illness.waiting_period_months?.toString() || "",
            notes: illness.notes ?? "",
          }))
        );

        if (existingPlan.family_config) {
          setMinMembers(String(existingPlan.family_config.min_members));
          setMaxMembers(String(existingPlan.family_config.max_members));
          setFamilyConfigActive(existingPlan.family_config.is_active);
        } else {
          setMinMembers("2");
          setMaxMembers("6");
          setFamilyConfigActive(true);
        }

        setEligibleRelationships(
          (existingPlan.eligible_relationships ?? []).map((rel) => ({
            id: rel.id,
            relationship_type: rel.relationship_type,
            min_age: String(rel.min_age),
            max_age: String(rel.max_age),
            is_active: rel.is_active,
          }))
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setFormError(
            err instanceof Error ? err.message : "Failed to load plan details."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editingPlan, token]);

  // Escape key + scroll lock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [saving, onClose]);

  const handlePlanTypeChange = (nextType: string) => {
    setPlanType(nextType);
    if (nextType === "senior" && minEntryAge === "18") {
      setMinEntryAge("60");
      setMaxEntryAge("85");
    } else if (nextType === "family" && eligibleRelationships.length === 0) {
      setEligibleRelationships([
        { relationship_type: "Spouse", min_age: "18", max_age: "75", is_active: true },
        { relationship_type: "Son", min_age: "0", max_age: "25", is_active: true },
        { relationship_type: "Daughter", min_age: "0", max_age: "25", is_active: true },
      ]);
    }
    if (nextType !== "family" && activeStep === "family") {
      setActiveStep("basics");
    }
  };

  const updatePricingRule = (
    index: number,
    field: keyof PricingRuleForm,
    value: string | boolean
  ) => {
    setPricingRules((prev) =>
      prev.map((rule, i) => (i === index ? { ...rule, [field]: value } : rule))
    );
  };

  const duplicatePricingRule = (index: number) => {
    setPricingRules((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const clone: PricingRuleForm = {
        ...source,
        premium_frequency:
          source.premium_frequency === "monthly" ? "annual" : "monthly",
        premium_amount: "",
      };
      const next = [...prev];
      next.splice(index + 1, 0, clone);
      return next;
    });
  };

  const updateBenefit = (
    index: number,
    field: keyof BenefitForm,
    value: string | boolean
  ) => {
    setBenefits((prev) =>
      prev.map((b, i) => (i === index ? { ...b, [field]: value } : b))
    );
  };

  const addBenefitTemplate = (tpl: BenefitForm) => {
    const exists = benefits.some(
      (b) => b.benefit_name.trim().toLowerCase() === tpl.benefit_name.toLowerCase()
    );
    if (exists) return;
    setBenefits((prev) => [...prev, { ...tpl }]);
  };

  const updateCondition = (
    index: number,
    field: keyof ConditionForm,
    value: string
  ) => {
    setConditions((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: value } : c))
    );
  };

  const addConditionTemplate = (tpl: ConditionForm) => {
    const exists = conditions.some(
      (c) =>
        c.condition_type === tpl.condition_type &&
        c.condition_value.trim().toLowerCase() === tpl.condition_value.toLowerCase()
    );
    if (exists) return;
    setConditions((prev) => [...prev, { ...tpl }]);
  };

  const updateRelationship = (
    index: number,
    field: keyof FamilyRelationshipForm,
    value: string | boolean
  ) => {
    setEligibleRelationships((prev) =>
      prev.map((rel, i) => (i === index ? { ...rel, [field]: value } : rel))
    );
  };

  const addRelationshipPreset = (preset: {
    relationship_type: string;
    min_age: string;
    max_age: string;
  }) => {
    const exists = eligibleRelationships.some(
      (r) =>
        r.relationship_type.trim().toLowerCase() ===
        preset.relationship_type.toLowerCase()
    );
    if (exists) return;
    setEligibleRelationships((prev) => [
      ...prev,
      { ...preset, is_active: true },
    ]);
  };

  const updateIllnessCoverage = (
    index: number,
    field: keyof IllnessCoverageForm,
    value: string | boolean
  ) => {
    setIllnessCoverages((prev) =>
      prev.map((ill, i) => (i === index ? { ...ill, [field]: value } : ill))
    );
  };

  const addIllnessCoverage = () => {
    setIllnessCoverages((prev) => [
      ...prev,
      {
        illness_name: "",
        category: "general",
        is_covered: true,
        coverage_limit: "",
        waiting_period_months: "",
        notes: "",
      },
    ]);
  };

  const removeIllnessCoverage = (index: number) => {
    setIllnessCoverages((prev) => prev.filter((_, i) => i !== index));
  };

  // Live preview metrics
  const previewStats = useMemo(() => {
    const activeRules = pricingRules.filter((r) => r.is_active);
    const monthlyAmounts = activeRules
      .filter((r) => r.premium_frequency === "monthly" && Number(r.premium_amount) > 0)
      .map((r) => Number(r.premium_amount));
    const annualAmounts = activeRules
      .filter((r) => r.premium_frequency === "annual" && Number(r.premium_amount) > 0)
      .map((r) => Number(r.premium_amount));
    const coverages = activeRules
      .map((r) => Number(r.coverage_amount))
      .filter((n) => Number.isFinite(n) && n > 0);

    const minMonthly = monthlyAmounts.length ? Math.min(...monthlyAmounts) : null;
    const minAnnual = annualAmounts.length ? Math.min(...annualAmounts) : null;
    const maxCoverage = coverages.length ? Math.max(...coverages) : null;

    const validBenefitsCount = benefits.filter(
      (b) => b.benefit_name.trim().length >= 2
    ).length;
    const validConditionsCount = conditions.filter(
      (c) => c.condition_type.trim() && c.condition_value.trim()
    ).length;

    const basicsReady =
      name.trim().length >= 3 &&
      Number.isInteger(Number(minEntryAge)) &&
      Number.isInteger(Number(maxEntryAge)) &&
      Number(maxEntryAge) >= Number(minEntryAge) &&
      Number(durationMonths) > 0;

    const pricingReady =
      pricingRules.length > 0 &&
      pricingRules.every(
        (r) =>
          Number(r.coverage_amount) > 0 &&
          Number(r.premium_amount) > 0 &&
          Number(r.duration_months) > 0 &&
          Number(r.max_age) >= Number(r.min_age)
      );

    const familyReady =
      planType !== "family" ||
      (Number(minMembers) >= 2 &&
        Number(maxMembers) >= Number(minMembers) &&
        eligibleRelationships.length > 0 &&
        eligibleRelationships.every((r) => r.relationship_type.trim().length >= 2));

    return {
      minMonthly,
      minAnnual,
      maxCoverage,
      validBenefitsCount,
      validConditionsCount,
      basicsReady,
      pricingReady,
      familyReady,
    };
  }, [
    name,
    minEntryAge,
    maxEntryAge,
    durationMonths,
    pricingRules,
    benefits,
    conditions,
    planType,
    minMembers,
    maxMembers,
    eligibleRelationships,
  ]);

  const validateAndSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || saving) return;

    setFormError("");
    const minAge = Number(minEntryAge);
    const maxAge = Number(maxEntryAge);
    const duration = Number(durationMonths);

    if (!name.trim() || name.trim().length < 3) {
      setActiveStep("basics");
      setFormError("Plan name must contain at least 3 characters.");
      return;
    }

    if (
      !Number.isInteger(minAge) ||
      !Number.isInteger(maxAge) ||
      minAge < 0 ||
      maxAge < minAge
    ) {
      setActiveStep("basics");
      setFormError("Enter a valid entry age range (minimum age ≥ 0 and ≤ maximum age).");
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setActiveStep("basics");
      setFormError("Policy duration must be at least 1 month.");
      return;
    }

    if (pricingRules.length === 0) {
      setActiveStep("pricing");
      setFormError("Add at least one pricing rule.");
      return;
    }

    for (let i = 0; i < pricingRules.length; i++) {
      const rule = pricingRules[i];
      const rMin = Number(rule.min_age);
      const rMax = Number(rule.max_age);
      const cov = Number(rule.coverage_amount);
      const prem = Number(rule.premium_amount);
      const rDur = Number(rule.duration_months);

      if (
        !Number.isInteger(rMin) ||
        !Number.isInteger(rMax) ||
        rMin < minAge ||
        rMax > maxAge ||
        rMax < rMin
      ) {
        setActiveStep("pricing");
        setFormError(
          `Pricing Rule ${i + 1}: Age range (${rule.min_age}–${rule.max_age}) must sit within the plan's entry age (${minAge}–${maxAge}).`
        );
        return;
      }

      if (!Number.isFinite(cov) || cov <= 0) {
        setActiveStep("pricing");
        setFormError(`Pricing Rule ${i + 1}: Coverage amount must be greater than 0.`);
        return;
      }

      if (!Number.isFinite(prem) || prem <= 0) {
        setActiveStep("pricing");
        setFormError(`Pricing Rule ${i + 1}: Enter a valid premium amount greater than 0.`);
        return;
      }

      if (!Number.isInteger(rDur) || rDur <= 0) {
        setActiveStep("pricing");
        setFormError(`Pricing Rule ${i + 1}: Policy duration must be at least 1 month.`);
        return;
      }
    }

    const validBenefits = benefits.filter((b) => b.benefit_name.trim());
    for (let i = 0; i < validBenefits.length; i++) {
      if (validBenefits[i].benefit_name.trim().length < 2) {
        setActiveStep("benefits");
        setFormError(`Benefit ${i + 1}: Benefit name must be at least 2 characters.`);
        return;
      }
    }

    const validConditions = conditions.filter(
      (c) => c.condition_type.trim() && c.condition_value.trim()
    );

    if (planType === "family") {
      const minMem = Number(minMembers);
      const maxMem = Number(maxMembers);

      if (!Number.isInteger(minMem) || minMem < 2) {
        setActiveStep("family");
        setFormError("Family plans require at least 2 minimum members.");
        return;
      }
      if (!Number.isInteger(maxMem) || maxMem < minMem) {
        setActiveStep("family");
        setFormError("Maximum members must be greater than or equal to minimum members.");
        return;
      }
      if (eligibleRelationships.length === 0) {
        setActiveStep("family");
        setFormError("Family plans require at least one eligible relationship.");
        return;
      }
      for (let i = 0; i < eligibleRelationships.length; i++) {
        const rel = eligibleRelationships[i];
        if (!rel.relationship_type.trim() || rel.relationship_type.trim().length < 2) {
          setActiveStep("family");
          setFormError(`Relationship ${i + 1}: Please choose a relationship type.`);
          return;
        }
        const relMin = Number(rel.min_age);
        const relMax = Number(rel.max_age);
        if (!Number.isInteger(relMin) || !Number.isInteger(relMax) || relMin < 0 || relMax < relMin) {
          setActiveStep("family");
          setFormError(`Relationship ${i + 1}: Invalid age range.`);
          return;
        }
      }
    }

    const payload: PlanCreate = {
      name: name.trim(),
      description: description.trim() || null,
      plan_type: planType,
      min_entry_age: minAge,
      max_entry_age: maxAge,
      duration_months: duration,
      pricing_rules: pricingRules.map((rule) => ({
        min_age: Number(rule.min_age),
        max_age: Number(rule.max_age),
        coverage_amount: Number(rule.coverage_amount),
        duration_months: Number(rule.duration_months),
        premium_frequency: rule.premium_frequency,
        premium_amount: Number(rule.premium_amount),
        is_active: rule.is_active,
      })),
      benefits: validBenefits.map((b) => ({
        benefit_name: b.benefit_name.trim(),
        description: b.description.trim() || null,
        is_included: b.is_included,
      })),
      conditions: validConditions.map((c) => ({
        condition_type: c.condition_type,
        condition_value: c.condition_value.trim(),
        description: c.description.trim() || null,
      })),
      family_config:
        planType === "family"
          ? {
              min_members: Number(minMembers),
              max_members: Number(maxMembers),
              coverage_type: "individual_per_member",
              is_active: familyConfigActive,
            }
          : null,
      eligible_relationships:
        planType === "family"
          ? eligibleRelationships.map((rel) => ({
              id: rel.id,
              relationship_type: rel.relationship_type.trim(),
              min_age: Number(rel.min_age),
              max_age: Number(rel.max_age),
              is_active: rel.is_active,
            }))
          : [],
      illness_coverages: illnessCoverages
        .filter((ill) => ill.illness_name.trim())
        .map((ill) => ({
          id: ill.id,
          illness_name: ill.illness_name.trim(),
          category: ill.category,
          is_covered: ill.is_covered,
          coverage_limit: ill.coverage_limit ? Number(ill.coverage_limit) : null,
          waiting_period_months: ill.waiting_period_months ? Number(ill.waiting_period_months) : null,
          notes: ill.notes.trim() || null,
        })),
    };

    try {
      setSaving(true);
      if (editingPlan) {
        const res = await updatePlan(token, editingPlan.id, payload);
        onSaved(res.plan, "edit");
      } else {
        const res = await createPlan(token, payload);
        onSaved(res.plan, "create");
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save insurance plan."
      );
    } finally {
      setSaving(false);
    }
  };

  const currentStepIndex = steps.findIndex((s) => s.id === activeStep);
  const canGoPrev = currentStepIndex > 0;
  const canGoNext = currentStepIndex < steps.length - 1;

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose()}>
      <div
        className="modal-card admin-plan-builder-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-builder-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Interactive Stepper */}
        <div className="plan-builder-header">
          <div className="plan-builder-header-top">
            <div>
              <span className="modal-badge">
                {editingPlan ? "Edit Catalog Plan" : "New Plan Builder"}
              </span>
              <h2 className="plan-builder-title" id="plan-builder-title">
                {editingPlan ? `Edit "${editingPlan.name}"` : "Create Insurance Plan"}
              </h2>
            </div>

            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              disabled={saving}
              aria-label="Close modal"
            >
              ✕
            </button>
          </div>

          <nav className="plan-builder-stepper" aria-label="Plan configuration steps">
            {steps.map((step, idx) => {
              const isActive = step.id === activeStep;
              const isDone =
                (step.id === "basics" && previewStats.basicsReady) ||
                (step.id === "pricing" && previewStats.pricingReady) ||
                (step.id === "benefits" && previewStats.validBenefitsCount > 0) ||
                (step.id === "family" && previewStats.familyReady);

              return (
                <button
                  key={step.id}
                  type="button"
                  className={`builder-step-tab ${isActive ? "active" : ""} ${
                    isDone ? "ready" : ""
                  }`}
                  onClick={() => setActiveStep(step.id)}
                >
                  <span className="builder-step-num">
                    {isDone && !isActive ? "✓" : idx + 1}
                  </span>
                  <span className="builder-step-label">{step.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <form onSubmit={validateAndSubmit} className="plan-builder-form" noValidate>
          <div className="plan-builder-workspace">
            {/* LEFT: Active Step Form */}
            <div className="plan-builder-main">
              {loadingDetails ? (
                <div className="builder-loading-box">
                  Loading plan configuration...
                </div>
              ) : (
                <>
                  {formError && (
                    <div className="toast-banner error" role="alert">
                      <span>⚠ {formError}</span>
                      <button
                        type="button"
                        onClick={() => setFormError("")}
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

                  {/* STEP 1: BASICS & ELIGIBILITY */}
                  {activeStep === "basics" && (
                    <div className="builder-section-stack">
                      <div className="builder-card-block">
                        <div className="builder-block-head">
                          <h3>Plan Identity</h3>
                          <p>Give this plan a clear name and customer-facing summary.</p>
                        </div>

                        <div className="builder-field">
                          <label className="builder-label" htmlFor="builder-plan-name">
                            Plan Name <span className="admin-req-star">*</span>
                          </label>
                          <input
                            id="builder-plan-name"
                            type="text"
                            className="builder-input"
                            placeholder="e.g. Emerald Family Shield"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={100}
                            autoFocus
                          />
                        </div>

                        <div className="builder-field">
                          <label className="builder-label" htmlFor="builder-plan-desc">
                            Description
                          </label>
                          <textarea
                            id="builder-plan-desc"
                            className="builder-textarea"
                            rows={3}
                            placeholder="Briefly explain who this plan is built for and its standout highlights..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="builder-card-block">
                        <div className="builder-block-head">
                          <h3>Coverage Category</h3>
                          <p>Select the plan structure. Family Floater unlocks member &amp; relationship rules.</p>
                        </div>

                        <div className="builder-type-grid">
                          {PLAN_TYPE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`builder-type-card ${
                                planType === opt.value ? "active" : ""
                              }`}
                              onClick={() => handlePlanTypeChange(opt.value)}
                            >
                              <strong>{opt.label}</strong>
                              <span>{opt.hint}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="builder-card-block">
                        <div className="builder-block-head">
                          <h3>Entry Age &amp; Policy Duration</h3>
                          <p>All pricing rules must fit within the plan&apos;s entry age window.</p>
                        </div>

                        <div className="builder-grid-3">
                          <div className="builder-field">
                            <label className="builder-label" htmlFor="builder-min-age">
                              Min Entry Age (yrs)
                            </label>
                            <input
                              id="builder-min-age"
                              type="number"
                              min={0}
                              max={100}
                              className="builder-input"
                              value={minEntryAge}
                              onChange={(e) => setMinEntryAge(e.target.value)}
                            />
                          </div>

                          <div className="builder-field">
                            <label className="builder-label" htmlFor="builder-max-age">
                              Max Entry Age (yrs)
                            </label>
                            <input
                              id="builder-max-age"
                              type="number"
                              min={0}
                              max={100}
                              className="builder-input"
                              value={maxEntryAge}
                              onChange={(e) => setMaxEntryAge(e.target.value)}
                            />
                          </div>

                          <div className="builder-field">
                            <label className="builder-label" htmlFor="builder-duration">
                              Duration (Months)
                            </label>
                            <input
                              id="builder-duration"
                              type="number"
                              min={1}
                              className="builder-input"
                              value={durationMonths}
                              onChange={(e) => setDurationMonths(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="builder-chip-row">
                          <span className="builder-chip-label">Quick durations:</span>
                          {DURATION_PRESETS.map((item) => (
                            <button
                              key={item.value}
                              type="button"
                              className={`builder-chip ${
                                durationMonths === String(item.value) ? "active" : ""
                              }`}
                              onClick={() => setDurationMonths(String(item.value))}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: PRICING & COVERAGE */}
                  {activeStep === "pricing" && (
                    <div className="builder-section-stack">
                      <div className="builder-section-top">
                        <div>
                          <h3>Age-Band &amp; Billing Pricing Rules</h3>
                          <p>
                            Add monthly and/or annual tiers for age bands within{" "}
                            <strong>{minEntryAge}–{maxEntryAge} yrs</strong>.
                          </p>
                        </div>

                        <button
                          type="button"
                          className="primary-btn"
                          style={{ padding: "8px 14px", fontSize: "0.82rem" }}
                          onClick={() =>
                            setPricingRules((prev) => [
                              ...prev,
                              makePricingRule(minEntryAge, maxEntryAge, durationMonths, "annual"),
                            ])
                          }
                        >
                          + Add Tier
                        </button>
                      </div>

                      {pricingRules.map((rule, index) => {
                        const covWords = formatLakhsWords(rule.coverage_amount);
                        return (
                          <div key={index} className="builder-rule-card">
                            <div className="builder-rule-head">
                              <div className="builder-rule-title-wrap">
                                <span className="builder-rule-badge">
                                  Tier {index + 1}
                                </span>
                                <span className="builder-rule-meta">
                                  {rule.premium_frequency === "monthly" ? "Monthly" : "Annual"}
                                  {covWords ? ` · ${covWords} cover` : ""}
                                </span>
                              </div>

                              <div className="builder-rule-actions">
                                <button
                                  type="button"
                                  className="builder-mini-btn"
                                  onClick={() => duplicatePricingRule(index)}
                                  title="Duplicate tier and flip billing frequency"
                                >
                                  Duplicate ({rule.premium_frequency === "monthly" ? "Annual" : "Monthly"})
                                </button>

                                {pricingRules.length > 1 && (
                                  <button
                                    type="button"
                                    className="builder-remove-btn"
                                    onClick={() =>
                                      setPricingRules((prev) =>
                                        prev.filter((_, i) => i !== index)
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="builder-grid-3">
                              <div className="builder-field">
                                <label className="builder-label">Min Age</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  className="builder-input"
                                  value={rule.min_age}
                                  onChange={(e) =>
                                    updatePricingRule(index, "min_age", e.target.value)
                                  }
                                />
                              </div>

                              <div className="builder-field">
                                <label className="builder-label">Max Age</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  className="builder-input"
                                  value={rule.max_age}
                                  onChange={(e) =>
                                    updatePricingRule(index, "max_age", e.target.value)
                                  }
                                />
                              </div>

                              <div className="builder-field">
                                <label className="builder-label">Duration (Months)</label>
                                <input
                                  type="number"
                                  min={1}
                                  className="builder-input"
                                  value={rule.duration_months}
                                  onChange={(e) =>
                                    updatePricingRule(
                                      index,
                                      "duration_months",
                                      e.target.value
                                    )
                                  }
                                />
                              </div>
                            </div>

                            <div className="builder-grid-3">
                              <div className="builder-field">
                                <div className="admin-label-row">
                                  <label className="builder-label">
                                    Sum Insured (₹)
                                  </label>
                                  {covWords && (
                                    <span className="formatted-preview-pill">
                                      {covWords}
                                    </span>
                                  )}
                                </div>
                                <input
                                  type="number"
                                  min={1}
                                  className="builder-input"
                                  placeholder="1000000"
                                  value={rule.coverage_amount}
                                  onChange={(e) =>
                                    updatePricingRule(
                                      index,
                                      "coverage_amount",
                                      e.target.value
                                    )
                                  }
                                />
                              </div>

                              <div className="builder-field">
                                <label className="builder-label">Billing Frequency</label>
                                <div className="builder-freq-toggle">
                                  <button
                                    type="button"
                                    className={
                                      rule.premium_frequency === "monthly" ? "active" : ""
                                    }
                                    onClick={() =>
                                      updatePricingRule(
                                        index,
                                        "premium_frequency",
                                        "monthly"
                                      )
                                    }
                                  >
                                    Monthly
                                  </button>
                                  <button
                                    type="button"
                                    className={
                                      rule.premium_frequency === "annual" ? "active" : ""
                                    }
                                    onClick={() =>
                                      updatePricingRule(
                                        index,
                                        "premium_frequency",
                                        "annual"
                                      )
                                    }
                                  >
                                    Annual
                                  </button>
                                </div>
                              </div>

                              <div className="builder-field">
                                <label className="builder-label">
                                  {rule.premium_frequency === "monthly"
                                    ? "Monthly Premium (₹)"
                                    : "Annual Premium (₹)"}
                                </label>
                                <input
                                  type="number"
                                  min={0.01}
                                  step="0.01"
                                  className="builder-input"
                                  placeholder={
                                    rule.premium_frequency === "monthly"
                                      ? "e.g. 999"
                                      : "e.g. 10999"
                                  }
                                  value={rule.premium_amount}
                                  onChange={(e) =>
                                    updatePricingRule(
                                      index,
                                      "premium_amount",
                                      e.target.value
                                    )
                                  }
                                />
                              </div>
                            </div>

                            <div className="builder-rule-footer">
                              <div className="builder-chip-row">
                                <span className="builder-chip-label">Coverage:</span>
                                {COVERAGE_PRESETS.map((preset) => (
                                  <button
                                    key={preset.value}
                                    type="button"
                                    className={`builder-chip ${
                                      rule.coverage_amount === String(preset.value)
                                        ? "active"
                                        : ""
                                    }`}
                                    onClick={() =>
                                      updatePricingRule(
                                        index,
                                        "coverage_amount",
                                        String(preset.value)
                                      )
                                    }
                                  >
                                    {preset.label}
                                  </button>
                                ))}
                              </div>

                              <label className="builder-checkbox">
                                <input
                                  type="checkbox"
                                  checked={rule.is_active}
                                  onChange={(e) =>
                                    updatePricingRule(
                                      index,
                                      "is_active",
                                      e.target.checked
                                    )
                                  }
                                />
                                <span>Active tier</span>
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* STEP 3: BENEFITS & CONDITIONS */}
                  {activeStep === "benefits" && (
                    <div className="builder-section-stack">
                      {/* Benefits */}
                      <div className="builder-card-block">
                        <div className="builder-section-top">
                          <div>
                            <h3>Plan Benefits</h3>
                            <p>Add included perks or optional add-ons shown on Explore Plans.</p>
                          </div>

                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                            onClick={() =>
                              setBenefits((prev) => [...prev, emptyBenefit()])
                            }
                          >
                            + Custom Benefit
                          </button>
                        </div>

                        <div className="builder-chip-row">
                          <span className="builder-chip-label">Quick add:</span>
                          {BENEFIT_TEMPLATES.map((tpl) => {
                            const added = benefits.some(
                              (b) =>
                                b.benefit_name.trim().toLowerCase() ===
                                tpl.benefit_name.toLowerCase()
                            );
                            return (
                              <button
                                key={tpl.benefit_name}
                                type="button"
                                className={`builder-chip ${added ? "active" : ""}`}
                                onClick={() => addBenefitTemplate(tpl)}
                              >
                                {added ? "✓ " : "+ "}
                                {tpl.benefit_name}
                              </button>
                            );
                          })}
                        </div>

                        {benefits.length === 0 ? (
                          <div className="builder-empty-hint">
                            No benefits added yet. Click any quick-add chip above or add a custom benefit.
                          </div>
                        ) : (
                          benefits.map((benefit, index) => (
                            <div key={index} className="builder-item-card">
                              <div className="builder-rule-head">
                                <span className="builder-rule-badge">
                                  Benefit {index + 1}
                                </span>

                                <div className="builder-rule-actions">
                                  <div className="builder-freq-toggle compact">
                                    <button
                                      type="button"
                                      className={benefit.is_included ? "active" : ""}
                                      onClick={() =>
                                        updateBenefit(index, "is_included", true)
                                      }
                                    >
                                      Included
                                    </button>
                                    <button
                                      type="button"
                                      className={!benefit.is_included ? "active" : ""}
                                      onClick={() =>
                                        updateBenefit(index, "is_included", false)
                                      }
                                    >
                                      Optional Add-on
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    className="builder-remove-btn"
                                    onClick={() =>
                                      setBenefits((prev) =>
                                        prev.filter((_, i) => i !== index)
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>

                              <div className="builder-grid-2">
                                <div className="builder-field">
                                  <label className="builder-label">Benefit Name</label>
                                  <input
                                    type="text"
                                    className="builder-input"
                                    placeholder="e.g. Cashless Hospitalization"
                                    value={benefit.benefit_name}
                                    onChange={(e) =>
                                      updateBenefit(
                                        index,
                                        "benefit_name",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Description</label>
                                  <input
                                    type="text"
                                    className="builder-input"
                                    placeholder="Short explanation for customers..."
                                    value={benefit.description}
                                    onChange={(e) =>
                                      updateBenefit(
                                        index,
                                        "description",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Conditions & Exclusions */}
                      <div className="builder-card-block">
                        <div className="builder-section-top">
                          <div>
                            <h3>Conditions &amp; Exclusions</h3>
                            <p>Specify waiting periods, copay percentages, room limits, or exclusions.</p>
                          </div>

                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                            onClick={() =>
                              setConditions((prev) => [...prev, emptyCondition()])
                            }
                          >
                            + Custom Condition
                          </button>
                        </div>

                        <div className="builder-chip-row">
                          <span className="builder-chip-label">Common rules:</span>
                          {CONDITION_TEMPLATES.map((tpl, idx) => (
                            <button
                              key={idx}
                              type="button"
                              className="builder-chip"
                              onClick={() => addConditionTemplate(tpl)}
                            >
                              + {tpl.condition_type.replace(/_/g, " ")}: {tpl.condition_value}
                            </button>
                          ))}
                        </div>

                        {conditions.length === 0 ? (
                          <div className="builder-empty-hint">
                            No conditions added yet. Add waiting periods, copay, or exclusions if applicable.
                          </div>
                        ) : (
                          conditions.map((condition, index) => (
                            <div key={index} className="builder-item-card">
                              <div className="builder-rule-head">
                                <span className="builder-rule-badge">
                                  Condition {index + 1}
                                </span>
                                <button
                                  type="button"
                                  className="builder-remove-btn"
                                  onClick={() =>
                                    setConditions((prev) =>
                                      prev.filter((_, i) => i !== index)
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              </div>

                              <div className="builder-grid-2">
                                <div className="builder-field">
                                  <label className="builder-label">Condition Type</label>
                                  <select
                                    className="builder-select"
                                    value={condition.condition_type}
                                    onChange={(e) =>
                                      updateCondition(
                                        index,
                                        "condition_type",
                                        e.target.value
                                      )
                                    }
                                  >
                                    <option value="waiting_period">Waiting Period</option>
                                    <option value="exclusion">Exclusion</option>
                                    <option value="copay">Copay</option>
                                    <option value="room_rent">Room Rent Limit</option>
                                    <option value="deductible">Deductible</option>
                                    <option value="sub_limit">Sub-limit</option>
                                    <option value="other">Other</option>
                                  </select>
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Value</label>
                                  <input
                                    type="text"
                                    className="builder-input"
                                    placeholder="e.g. 30 days, 10%, Single Room"
                                    value={condition.condition_value}
                                    onChange={(e) =>
                                      updateCondition(
                                        index,
                                        "condition_value",
                                        e.target.value
                                      )
                                    }
                                  />
                                </div>
                              </div>

                              <div className="builder-field">
                                <label className="builder-label">Details</label>
                                <input
                                  type="text"
                                  className="builder-input"
                                  placeholder="Explain how this rule applies..."
                                  value={condition.description}
                                  onChange={(e) =>
                                    updateCondition(
                                      index,
                                      "description",
                                      e.target.value
                                    )
                                  }
                                />
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 4: ILLNESS COVERAGE */}
                  {activeStep === "illness" && (
                    <div className="builder-section-stack">
                      <div className="builder-card-block">
                        <div className="builder-section-top">
                          <div>
                            <h3>Illness & Disease Coverage</h3>
                            <p>Configure which illnesses and diseases are covered or excluded under this plan.</p>
                          </div>

                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                            onClick={addIllnessCoverage}
                          >
                            + Add Illness
                          </button>
                        </div>

                        {illnessCoverages.length === 0 ? (
                          <div className="builder-empty-hint">
                            No illness coverage configured yet. Add diseases to specify coverage status.
                          </div>
                        ) : (
                          illnessCoverages.map((illness, index) => (
                            <div key={index} className="builder-item-card">
                              <div className="builder-rule-head">
                                <span className="builder-rule-badge">
                                  Illness {index + 1}
                                </span>

                                <div className="builder-rule-actions">
                                  <label className="builder-checkbox compact">
                                    <input
                                      type="checkbox"
                                      checked={illness.is_covered}
                                      onChange={(e) =>
                                        updateIllnessCoverage(index, "is_covered", e.target.checked)
                                      }
                                    />
                                    <span>Covered</span>
                                  </label>

                                  <button
                                    type="button"
                                    className="builder-remove-btn"
                                    onClick={() => removeIllnessCoverage(index)}
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>

                              <div className="builder-grid-3">
                                <div className="builder-field">
                                  <label className="builder-label">Illness/Disease Name</label>
                                  <input
                                    type="text"
                                    className="builder-input"
                                    placeholder="e.g. Diabetes, Cancer, Heart Disease"
                                    value={illness.illness_name}
                                    onChange={(e) =>
                                      updateIllnessCoverage(index, "illness_name", e.target.value)
                                    }
                                  />
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Category</label>
                                  <select
                                    className="builder-select"
                                    value={illness.category}
                                    onChange={(e) =>
                                      updateIllnessCoverage(index, "category", e.target.value)
                                    }
                                  >
                                    <option value="general">General</option>
                                    <option value="critical">Critical Illness</option>
                                    <option value="chronic">Chronic Condition</option>
                                    <option value="infectious">Infectious Disease</option>
                                    <option value="congenital">Congenital</option>
                                    <option value="pre_existing">Pre-existing</option>
                                    <option value="other">Other</option>
                                  </select>
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Coverage Limit (₹)</label>
                                  <input
                                    type="number"
                                    min={0}
                                    className="builder-input"
                                    placeholder="Leave empty for full coverage"
                                    value={illness.coverage_limit}
                                    onChange={(e) =>
                                      updateIllnessCoverage(index, "coverage_limit", e.target.value)
                                    }
                                  />
                                </div>
                              </div>

                              <div className="builder-grid-2">
                                <div className="builder-field">
                                  <label className="builder-label">Waiting Period (Months)</label>
                                  <input
                                    type="number"
                                    min={0}
                                    className="builder-input"
                                    placeholder="e.g. 12, 24, 36"
                                    value={illness.waiting_period_months}
                                    onChange={(e) =>
                                      updateIllnessCoverage(index, "waiting_period_months", e.target.value)
                                    }
                                  />
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Notes</label>
                                  <input
                                    type="text"
                                    className="builder-input"
                                    placeholder="Additional terms or conditions..."
                                    value={illness.notes}
                                    onChange={(e) =>
                                      updateIllnessCoverage(index, "notes", e.target.value)
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* STEP 5: FAMILY CONFIGURATION */}
                  {activeStep === "family" && planType === "family" && (
                    <div className="builder-section-stack">
                      <div className="builder-card-block">
                        <div className="builder-block-head">
                          <h3>Family Member Limits</h3>
                          <p>Set minimum and maximum covered members for this family plan.</p>
                        </div>

                        <div className="builder-grid-3">
                          <div className="builder-field">
                            <label className="builder-label">Minimum Members</label>
                            <input
                              type="number"
                              min={2}
                              className="builder-input"
                              value={minMembers}
                              onChange={(e) => setMinMembers(e.target.value)}
                            />
                          </div>

                          <div className="builder-field">
                            <label className="builder-label">Maximum Members</label>
                            <input
                              type="number"
                              min={2}
                              className="builder-input"
                              value={maxMembers}
                              onChange={(e) => setMaxMembers(e.target.value)}
                            />
                          </div>

                          <div className="builder-field">
                            <label className="builder-label">Family Config Status</label>
                            <select
                              className="builder-select"
                              value={familyConfigActive ? "true" : "false"}
                              onChange={(e) =>
                                setFamilyConfigActive(e.target.value === "true")
                              }
                            >
                              <option value="true">Enabled</option>
                              <option value="false">Disabled</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="builder-card-block">
                        <div className="builder-section-top">
                          <div>
                            <h3>Eligible Relationships</h3>
                            <p>Define which family members can be added and their allowed age ranges.</p>
                          </div>

                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                            onClick={() =>
                              setEligibleRelationships((prev) => [
                                ...prev,
                                emptyFamilyRelationship(),
                              ])
                            }
                          >
                            + Custom Relationship
                          </button>
                        </div>

                        <div className="builder-chip-row">
                          <span className="builder-chip-label">Quick add:</span>
                          {RELATIONSHIP_PRESETS.map((preset) => {
                            const exists = eligibleRelationships.some(
                              (r) =>
                                r.relationship_type.trim().toLowerCase() ===
                                preset.relationship_type.toLowerCase()
                            );
                            return (
                              <button
                                key={preset.relationship_type}
                                type="button"
                                className={`builder-chip ${exists ? "active" : ""}`}
                                onClick={() => addRelationshipPreset(preset)}
                              >
                                {exists ? "✓ " : "+ "}
                                {preset.relationship_type}
                              </button>
                            );
                          })}
                        </div>

                        {eligibleRelationships.length === 0 ? (
                          <div className="builder-empty-hint">
                            Add at least one eligible relationship using the presets above.
                          </div>
                        ) : (
                          eligibleRelationships.map((rel, index) => (
                            <div key={rel.id || index} className="builder-item-card">
                              <div className="builder-rule-head">
                                <span className="builder-rule-badge">
                                  Relationship {index + 1}
                                </span>

                                <div className="builder-rule-actions">
                                  <label className="builder-checkbox">
                                    <input
                                      type="checkbox"
                                      checked={rel.is_active}
                                      onChange={(e) =>
                                        updateRelationship(
                                          index,
                                          "is_active",
                                          e.target.checked
                                        )
                                      }
                                    />
                                    <span>Active</span>
                                  </label>

                                  <button
                                    type="button"
                                    className="builder-remove-btn"
                                    onClick={() =>
                                      setEligibleRelationships((prev) =>
                                        prev.filter((_, i) => i !== index)
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>

                              <div className="builder-grid-3">
                                <div className="builder-field">
                                  <label className="builder-label">Relationship</label>
                                  <select
                                    className="builder-select"
                                    value={rel.relationship_type}
                                    onChange={(e) =>
                                      updateRelationship(
                                        index,
                                        "relationship_type",
                                        e.target.value
                                      )
                                    }
                                  >
                                    <option value="">Select relationship...</option>
                                    <option value="Father">Father</option>
                                    <option value="Mother">Mother</option>
                                    <option value="Spouse">Spouse</option>
                                    <option value="Son">Son</option>
                                    <option value="Daughter">Daughter</option>
                                    <option value="Brother">Brother</option>
                                    <option value="Sister">Sister</option>
                                    <option value="Grandfather">Grandfather</option>
                                    <option value="Grandmother">Grandmother</option>
                                    <option value="Other">Other</option>
                                  </select>
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Min Age</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="builder-input"
                                    value={rel.min_age}
                                    onChange={(e) =>
                                      updateRelationship(index, "min_age", e.target.value)
                                    }
                                  />
                                </div>

                                <div className="builder-field">
                                  <label className="builder-label">Max Age</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="builder-input"
                                    value={rel.max_age}
                                    onChange={(e) =>
                                      updateRelationship(index, "max_age", e.target.value)
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* RIGHT: Live Summary Sidebar */}
            <aside className="plan-builder-sidebar" aria-label="Live plan preview">
              <div className="builder-preview-card">
                <div className="builder-preview-kicker">Live Catalog Preview</div>
                <span className="builder-preview-type">
                  {PLAN_TYPE_OPTIONS.find((o) => o.value === planType)?.label ||
                    planType}
                </span>
                <h4 className="builder-preview-name">
                  {name.trim() || "Untitled Insurance Plan"}
                </h4>
                <p className="builder-preview-desc">
                  {description.trim() ||
                    "Your plan summary will appear here as you type."}
                </p>

                <div className="builder-preview-metrics">
                  <div>
                    <span>Starting Monthly</span>
                    <strong>
                      {previewStats.minMonthly
                        ? formatCurrency(previewStats.minMonthly)
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Starting Annual</span>
                    <strong>
                      {previewStats.minAnnual
                        ? formatCurrency(previewStats.minAnnual)
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Max Sum Insured</span>
                    <strong style={{ color: "var(--accent-emerald)" }}>
                      {previewStats.maxCoverage
                        ? formatCurrency(previewStats.maxCoverage)
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Entry Age</span>
                    <strong>
                      {minEntryAge || "0"}–{maxEntryAge || "0"} yrs
                    </strong>
                  </div>
                </div>

                <div className="builder-checklist">
                  <div className="builder-checklist-title">Publish Readiness</div>
                  <button
                    type="button"
                    className={`builder-check-item ${
                      previewStats.basicsReady ? "done" : ""
                    }`}
                    onClick={() => setActiveStep("basics")}
                  >
                    <span>{previewStats.basicsReady ? "✓" : "○"}</span>
                    <span>Plan name, age &amp; duration</span>
                  </button>

                  <button
                    type="button"
                    className={`builder-check-item ${
                      previewStats.pricingReady ? "done" : ""
                    }`}
                    onClick={() => setActiveStep("pricing")}
                  >
                    <span>{previewStats.pricingReady ? "✓" : "○"}</span>
                    <span>{pricingRules.length} pricing tier(s)</span>
                  </button>

                  <button
                    type="button"
                    className={`builder-check-item ${
                      previewStats.validBenefitsCount > 0 ? "done" : ""
                    }`}
                    onClick={() => setActiveStep("benefits")}
                  >
                    <span>{previewStats.validBenefitsCount > 0 ? "✓" : "○"}</span>
                    <span>
                      {previewStats.validBenefitsCount} benefit(s),{" "}
                      {previewStats.validConditionsCount} rule(s)
                    </span>
                  </button>

                  {planType === "family" && (
                    <button
                      type="button"
                      className={`builder-check-item ${
                        previewStats.familyReady ? "done" : ""
                      }`}
                      onClick={() => setActiveStep("family")}
                    >
                      <span>{previewStats.familyReady ? "✓" : "○"}</span>
                      <span>
                        Family ({minMembers}–{maxMembers} members,{" "}
                        {eligibleRelationships.length} rel)
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* Sticky Footer */}
          <div className="plan-builder-footer">
            <div className="builder-footer-nav">
              <button
                type="button"
                className="secondary-btn"
                onClick={onClose}
                disabled={saving}
              >
                Cancel
              </button>

              {canGoPrev && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setActiveStep(steps[currentStepIndex - 1].id)}
                  disabled={saving}
                >
                  ← Back
                </button>
              )}
            </div>

            <div className="builder-footer-submit">
              {canGoNext && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setActiveStep(steps[currentStepIndex + 1].id)}
                  disabled={saving}
                >
                  Next: {steps[currentStepIndex + 1].short} →
                </button>
              )}

              <button
                type="submit"
                className="primary-btn"
                disabled={saving || loadingDetails}
              >
                {saving
                  ? editingPlan
                    ? "Updating Plan..."
                    : "Publishing Plan..."
                  : editingPlan
                    ? "Save Changes"
                    : "Publish Plan to Catalog"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
