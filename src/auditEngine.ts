import type {
  AuditFinding,
  AuditReport,
  AuditStage,
  CategoryScore,
  PricingSimplifier,
  ProjectFile,
  ScreenMapItem,
  StageMetric,
} from "./types";

const STAGES: AuditStage[] = [
  "Signup",
  "Onboarding",
  "Activation",
  "Pricing",
  "Checkout",
  "Lifecycle",
];

const STAGE_BENCHMARKS: Record<AuditStage, number> = {
  Signup: 22,
  Onboarding: 31,
  Activation: 34,
  Pricing: 39,
  Checkout: 21,
  Lifecycle: 16,
};

const STAGE_TERMS: Record<AuditStage, string[]> = {
  Signup: [
    "signup",
    "sign-up",
    "register",
    "create account",
    "join",
    "login",
    "auth",
    "password",
  ],
  Onboarding: [
    "onboarding",
    "welcome",
    "wizard",
    "setup",
    "step",
    "profile",
    "workspace",
    "questionnaire",
  ],
  Activation: [
    "activation",
    "connect",
    "import",
    "template",
    "sample",
    "empty state",
    "dashboard",
    "first project",
  ],
  Pricing: [
    "pricing",
    "plans",
    "subscription",
    "billing",
    "upgrade",
    "trial",
    "starter",
    "pro",
    "enterprise",
  ],
  Checkout: [
    "checkout",
    "payment",
    "card",
    "stripe",
    "invoice",
    "confirm",
    "purchase",
    "subscribe",
  ],
  Lifecycle: [
    "invite",
    "referral",
    "email",
    "notification",
    "retention",
    "usage",
    "nudge",
    "renewal",
  ],
};

const TEXT_EXTENSIONS = new Set([
  ".tsx",
  ".jsx",
  ".ts",
  ".js",
  ".html",
  ".css",
  ".scss",
  ".md",
  ".mdx",
  ".json",
]);

type StageEvidence = {
  files: ProjectFile[];
  formFields: number;
  ctas: number;
  progressSignals: number;
  skipSignals: number;
  trustSignals: number;
  trialSignals: number;
  templateSignals: number;
  pricePoints: number;
  planWords: number;
  longCopyBlocks: number;
};

export async function readProjectFiles(fileList: FileList): Promise<ProjectFile[]> {
  const files = Array.from(fileList)
    .filter((file) => isReadableProjectPath(file.webkitRelativePath || file.name))
    .slice(0, 240);

  const reads = files.map(async (file) => ({
    path: file.webkitRelativePath || file.name,
    content: await file.text(),
    size: file.size,
  }));

  return Promise.all(reads);
}

export function createDemoFiles(): ProjectFile[] {
  return [
    {
      path: "src/pages/signup.tsx",
      size: 1932,
      content: `
        export function Signup() {
          return <form>
            <input name="firstName" />
            <input name="lastName" />
            <input name="company" />
            <input name="role" />
            <input name="phone" />
            <input name="password" />
            <button>Create account</button>
            <button>Book demo</button>
          </form>
        }
      `,
    },
    {
      path: "src/app/onboarding/Wizard.tsx",
      size: 3140,
      content: `
        export function OnboardingWizard() {
          return <>
            <h1>Tell us about your company</h1>
            <textarea />
            <textarea />
            <textarea />
            <button>Continue</button>
          </>
        }
      `,
    },
    {
      path: "src/app/pricing/PricingPage.tsx",
      size: 5140,
      content: `
        const plans = ["Free", "Starter", "Growth", "Pro", "Scale", "Enterprise"];
        export function Pricing() {
          return <section>
            <button>Start</button>
            <button>Contact sales</button>
            <button>Compare all features</button>
            <span>$19</span><span>$49</span><span>$99</span><span>$199</span>
          </section>
        }
      `,
    },
    {
      path: "src/app/dashboard/EmptyState.tsx",
      size: 1604,
      content: `
        export function EmptyState() {
          return <div>
            <h2>No data yet</h2>
            <button>Connect integration</button>
          </div>
        }
      `,
    },
    {
      path: "src/app/checkout/Checkout.tsx",
      size: 2212,
      content: `
        export function Checkout() {
          return <form>
            <input name="cardNumber" />
            <input name="expiry" />
            <input name="cvc" />
            <button>Subscribe</button>
          </form>
        }
      `,
    },
  ];
}

export function auditProject(
  files: ProjectFile[],
  projectName = "Untitled React app",
  source = "Local project",
): AuditReport {
  const readableFiles = files.filter((file) => isReadableProjectPath(file.path));
  const screens = mapScreens(readableFiles);
  const stageEvidence = buildStageEvidence(readableFiles, screens);
  const stages = STAGES.map((stage) => scoreStage(stage, stageEvidence[stage]));
  const categories = scoreCategories(stageEvidence, stages);
  const findings = buildFindings(stageEvidence, stages, screens);
  const averageCategory = average(categories.map((category) => category.score));
  const overallDrop = average(stages.map((stage) => stage.dropoff));
  const score = clamp(Math.round(averageCategory * 0.72 + (100 - overallDrop) * 0.28), 1, 99);
  const bottleneck = [...stages].sort((a, b) => b.dropoff - a.dropoff)[0];
  const pricing = buildPricingSimplifier(stageEvidence.Pricing);
  const confidence = clamp(
    Math.round(44 + screens.length * 6 + readableFiles.length * 0.35),
    48,
    94,
  );

  return {
    projectName,
    source,
    generatedAt: new Date().toISOString(),
    score,
    confidence,
    filesScanned: readableFiles.length,
    filesMatched: screens.length,
    screens,
    stages,
    categories,
    findings,
    pricing,
    brief: {
      bottleneck: bottleneck.stage,
      oneSentenceDiagnosis: `${bottleneck.stage} is carrying the heaviest projected drop-off at ${bottleneck.dropoff}%.`,
      fastestExperiment:
        findings[0]?.recommendation ||
        "Add one guided first action and remove one non-essential decision from the first session.",
      nextExperiment:
        findings[1]?.recommendation ||
        "Run an A/B test against a shorter onboarding path with clearer activation feedback.",
    },
    summary: buildSummary(score, bottleneck, findings),
  };
}

function mapScreens(files: ProjectFile[]): ScreenMapItem[] {
  return files
    .map((file) => {
      const detected = detectStage(file);
      if (!detected.stage) {
        return null;
      }

      return {
        path: file.path,
        stage: detected.stage,
        signals: detected.signals.slice(0, 4),
        score: detected.score,
      };
    })
    .filter((item): item is ScreenMapItem => Boolean(item))
    .sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage) || b.score - a.score)
    .slice(0, 36);
}

function detectStage(file: ProjectFile): {
  stage: AuditStage | null;
  score: number;
  signals: string[];
} {
  const haystack = `${file.path}\n${file.content}`.toLowerCase();
  const scores = new Map<AuditStage, { score: number; signals: string[] }>();

  STAGES.forEach((stage) => {
    const terms = STAGE_TERMS[stage];
    let score = 0;
    const signals: string[] = [];

    terms.forEach((term) => {
      const pathHit = file.path.toLowerCase().includes(term.replace(" ", ""));
      const contentHits = countTerm(haystack, term);
      if (pathHit || contentHits > 0) {
        score += (pathHit ? 5 : 0) + Math.min(contentHits, 4);
        signals.push(term);
      }
    });

    if (score > 0) {
      scores.set(stage, { score, signals });
    }
  });

  const best = [...scores.entries()].sort((a, b) => b[1].score - a[1].score)[0];
  if (!best || best[1].score < 2) {
    return { stage: null, score: 0, signals: [] };
  }

  return { stage: best[0], score: best[1].score, signals: best[1].signals };
}

function buildStageEvidence(
  files: ProjectFile[],
  screens: ScreenMapItem[],
): Record<AuditStage, StageEvidence> {
  const evidence = STAGES.reduce(
    (accumulator, stage) => {
      accumulator[stage] = {
        files: [],
        formFields: 0,
        ctas: 0,
        progressSignals: 0,
        skipSignals: 0,
        trustSignals: 0,
        trialSignals: 0,
        templateSignals: 0,
        pricePoints: 0,
        planWords: 0,
        longCopyBlocks: 0,
      };
      return accumulator;
    },
    {} as Record<AuditStage, StageEvidence>,
  );

  const screenByPath = new Map(screens.map((screen) => [screen.path, screen.stage]));

  files.forEach((file) => {
    const stage = screenByPath.get(file.path);
    if (!stage) {
      return;
    }

    const bucket = evidence[stage];
    const text = file.content.toLowerCase();

    bucket.files.push(file);
    bucket.formFields += countRegex(text, /<(input|select|textarea)\b|textfield|formfield/g);
    bucket.ctas += countRegex(text, /<button\b|<Button\b|buttonText|cta|href=/g);
    bucket.progressSignals += countRegex(text, /progress|stepper|step \d|completed|wizard/g);
    bucket.skipSignals += countRegex(text, /skip|later|not now|back|save and exit/g);
    bucket.trustSignals += countRegex(
      text,
      /testimonial|review|logo|trusted|customer|security|privacy|soc 2|gdpr|guarantee|refund|case study/g,
    );
    bucket.trialSignals += countRegex(text, /trial|free|demo|no credit card|money back|cancel anytime/g);
    bucket.templateSignals += countRegex(text, /sample|template|import|connect|example|starter|demo data/g);
    bucket.pricePoints += countRegex(text, /\$\s?\d+|\d+\s?\/\s?(mo|month|yr|year)/g);
    bucket.planWords += countRegex(text, /free|starter|basic|growth|pro|team|business|scale|enterprise/g);
    bucket.longCopyBlocks += countRegex(file.content, /[A-Z][^.!?]{180,}[.!?]/g);
  });

  return evidence;
}

function scoreStage(stage: AuditStage, evidence: StageEvidence): StageMetric {
  const reasons: string[] = [];
  let dropoff = STAGE_BENCHMARKS[stage];

  if (evidence.files.length === 0) {
    dropoff += 9;
    reasons.push("No clear source screen detected");
  }

  if (stage === "Signup") {
    if (evidence.formFields > 4) {
      dropoff += Math.min(12, (evidence.formFields - 4) * 2);
      reasons.push(`${evidence.formFields} signup fields`);
    }
    if (evidence.trustSignals === 0) {
      dropoff += 5;
      reasons.push("No trust cue near account creation");
    }
    if (evidence.ctas > 2) {
      dropoff += 4;
      reasons.push("Multiple competing signup actions");
    }
  }

  if (stage === "Onboarding") {
    if (evidence.progressSignals === 0) {
      dropoff += 8;
      reasons.push("No progress indicator detected");
    }
    if (evidence.skipSignals === 0) {
      dropoff += 5;
      reasons.push("No defer or skip path");
    }
    if (evidence.formFields > 3) {
      dropoff += Math.min(10, evidence.formFields * 1.5);
      reasons.push("Heavy first-session data collection");
    }
  }

  if (stage === "Activation") {
    if (evidence.templateSignals === 0) {
      dropoff += 10;
      reasons.push("No sample, template, or import accelerator");
    }
    if (evidence.files.length === 0) {
      reasons.push("Activation moment is not explicit");
    }
  }

  if (stage === "Pricing") {
    if (evidence.planWords > 4) {
      dropoff += Math.min(14, (evidence.planWords - 4) * 1.8);
      reasons.push("Plan comparison looks busy");
    }
    if (evidence.pricePoints > 3) {
      dropoff += Math.min(10, (evidence.pricePoints - 3) * 2);
      reasons.push(`${evidence.pricePoints} price points detected`);
    }
    if (evidence.trialSignals === 0) {
      dropoff += 5;
      reasons.push("No risk reversal on pricing");
    }
  }

  if (stage === "Checkout") {
    if (evidence.trustSignals === 0) {
      dropoff += 6;
      reasons.push("Checkout lacks reassurance copy");
    }
    if (evidence.formFields > 3) {
      dropoff += Math.min(8, evidence.formFields);
      reasons.push("Manual payment friction");
    }
  }

  if (evidence.longCopyBlocks > 0) {
    dropoff += Math.min(7, evidence.longCopyBlocks * 1.2);
    reasons.push("Dense explanatory copy");
  }

  if (reasons.length === 0) {
    reasons.push("No major friction pattern found");
    dropoff -= 4;
  }

  return {
    stage,
    dropoff: clamp(Math.round(dropoff), 8, 72),
    benchmark: STAGE_BENCHMARKS[stage],
    confidence: clamp(50 + evidence.files.length * 10, 45, 92),
    reasons,
  };
}

function scoreCategories(
  evidence: Record<AuditStage, StageEvidence>,
  stages: StageMetric[],
): CategoryScore[] {
  const signup = evidence.Signup;
  const onboarding = evidence.Onboarding;
  const activation = evidence.Activation;
  const pricing = evidence.Pricing;
  const checkout = evidence.Checkout;

  return [
    {
      label: "Message clarity",
      score: clamp(86 - onboarding.longCopyBlocks * 5 - pricing.longCopyBlocks * 4, 36, 95),
      note:
        onboarding.longCopyBlocks + pricing.longCopyBlocks > 0
          ? "Several screens appear copy-heavy."
          : "Primary flows stay reasonably scannable.",
    },
    {
      label: "Friction control",
      score: clamp(90 - signup.formFields * 4 - onboarding.formFields * 3, 28, 94),
      note:
        signup.formFields + onboarding.formFields > 6
          ? "The first session asks for too much before value is visible."
          : "Form load is within a healthy range.",
    },
    {
      label: "Activation path",
      score: clamp(activation.templateSignals > 0 ? 82 : 54, 35, 94),
      note:
        activation.templateSignals > 0
          ? "Users get a shortcut to a first meaningful result."
          : "Add a sample, import, or template path to shorten time to value.",
    },
    {
      label: "Pricing simplicity",
      score: clamp(92 - pricing.planWords * 5 - pricing.pricePoints * 4, 24, 94),
      note:
        pricing.planWords > 4 || pricing.pricePoints > 3
          ? "Pricing has too many visible choices."
          : "Pricing decision load looks manageable.",
    },
    {
      label: "Trust and risk",
      score: clamp(
        88 - (signup.trustSignals ? 0 : 10) - (pricing.trustSignals ? 0 : 12) - (checkout.trustSignals ? 0 : 10),
        30,
        96,
      ),
      note:
        signup.trustSignals + pricing.trustSignals + checkout.trustSignals > 2
          ? "Trust signals are present in the conversion path."
          : "Conversion screens need proof, privacy, and cancellation reassurance.",
    },
    {
      label: "Funnel health",
      score: clamp(100 - average(stages.map((stage) => stage.dropoff)) * 1.7, 30, 94),
      note: "Projected from detected source patterns and SaaS funnel benchmarks.",
    },
  ];
}

function buildFindings(
  evidence: Record<AuditStage, StageEvidence>,
  stages: StageMetric[],
  screens: ScreenMapItem[],
): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const push = (finding: Omit<AuditFinding, "id">) => {
    findings.push({ id: `finding-${findings.length + 1}`, ...finding });
  };

  if (evidence.Signup.formFields > 4) {
    push({
      title: "Shorten account creation to email, password, and one intent signal",
      stage: "Signup",
      priority: "Critical",
      impact: 9,
      effort: "M",
      evidence: `${evidence.Signup.formFields} signup fields were detected across ${evidence.Signup.files.length} file(s).`,
      recommendation:
        "Move role, company size, and phone capture into progressive profiling after the first successful action.",
      expectedLift: "8-14% more completed signups",
    });
  }

  if (evidence.Onboarding.progressSignals === 0 && evidence.Onboarding.files.length > 0) {
    push({
      title: "Add a visible onboarding progress model",
      stage: "Onboarding",
      priority: "High",
      impact: 8,
      effort: "S",
      evidence: "Onboarding files were found, but no progress, stepper, or completion signal was detected.",
      recommendation:
        "Show 3 or fewer named steps, persist completion, and let users return to skipped steps from the dashboard.",
      expectedLift: "5-10% fewer first-session exits",
    });
  }

  if (evidence.Onboarding.skipSignals === 0 && evidence.Onboarding.files.length > 0) {
    push({
      title: "Add a defer path for setup questions",
      stage: "Onboarding",
      priority: "Medium",
      impact: 6,
      effort: "S",
      evidence: "No skip, later, or save-and-exit language was detected in onboarding screens.",
      recommendation:
        "Let users skip optional company details and continue with defaults until the missing data is required.",
      expectedLift: "3-7% more users reach the product",
    });
  }

  if (evidence.Activation.templateSignals === 0) {
    push({
      title: "Create an instant activation path",
      stage: "Activation",
      priority: "Critical",
      impact: 10,
      effort: "M",
      evidence: "No sample, template, import, or demo-data accelerator was detected.",
      recommendation:
        "Offer a one-click sample workspace and one import path so users see a valuable result before configuring everything.",
      expectedLift: "10-18% more users reach aha moment",
    });
  }

  if (evidence.Pricing.planWords > 4 || evidence.Pricing.pricePoints > 3) {
    push({
      title: "Collapse pricing to three buyer choices",
      stage: "Pricing",
      priority: "Critical",
      impact: 9,
      effort: "M",
      evidence: `${evidence.Pricing.planWords} plan labels and ${evidence.Pricing.pricePoints} price points were detected.`,
      recommendation:
        "Use Starter, Pro, and Scale only; highlight Pro as the default, then move edge-case comparisons behind a secondary details view.",
      expectedLift: "6-12% more pricing-to-trial clicks",
    });
  }

  if (evidence.Pricing.trialSignals === 0 && evidence.Pricing.files.length > 0) {
    push({
      title: "Add risk reversal next to the pricing CTA",
      stage: "Pricing",
      priority: "High",
      impact: 7,
      effort: "S",
      evidence: "Pricing screens do not mention trial, cancellation, demo, or money-back language.",
      recommendation:
        "Place no-credit-card trial, cancel-anytime, or setup-guarantee copy within the same visual group as the primary CTA.",
      expectedLift: "4-8% more trial starts",
    });
  }

  if (evidence.Signup.trustSignals + evidence.Pricing.trustSignals + evidence.Checkout.trustSignals < 2) {
    push({
      title: "Put proof beside conversion decisions",
      stage: "Checkout",
      priority: "High",
      impact: 8,
      effort: "M",
      evidence: "Few trust signals were detected around signup, pricing, and checkout.",
      recommendation:
        "Add a compact proof strip with customer logos, privacy posture, and one outcome-based testimonial near each final action.",
      expectedLift: "5-11% more completed conversions",
    });
  }

  if (screens.length === 0) {
    push({
      title: "Make onboarding routes explicit",
      stage: "Onboarding",
      priority: "High",
      impact: 7,
      effort: "M",
      evidence: "The scanner could not map any file to a clear onboarding, pricing, or conversion stage.",
      recommendation:
        "Name routes and components around user jobs such as Signup, Onboarding, Activation, Pricing, and Checkout.",
      expectedLift: "Improves auditability and product team alignment",
    });
  }

  const sorted = findings.sort(
    (a, b) =>
      priorityWeight(b.priority) - priorityWeight(a.priority) ||
      b.impact - a.impact ||
      stageIndex(a.stage) - stageIndex(b.stage),
  );

  const stageBackfill = stages
    .filter((stage) => stage.dropoff > stage.benchmark + 9)
    .filter((stage) => !sorted.some((finding) => finding.stage === stage.stage))
    .map<AuditFinding>((stage, index) => ({
      id: `finding-backfill-${index + 1}`,
      title: `Reduce ${stage.stage.toLowerCase()} decision load`,
      stage: stage.stage,
      priority: "Medium",
      impact: 5,
      effort: "S",
      evidence: stage.reasons.join("; "),
      recommendation: "Remove one non-essential decision and make the next action visually dominant.",
      expectedLift: "2-5% improvement in stage completion",
    }));

  return [...sorted, ...stageBackfill].slice(0, 8);
}

function buildPricingSimplifier(evidence: StageEvidence): PricingSimplifier {
  const hasPricing = evidence.files.length > 0;
  const tooManyChoices = evidence.planWords > 4 || evidence.pricePoints > 3;

  return {
    currentPattern: hasPricing
      ? `${Math.max(evidence.planWords, 1)} plan labels, ${evidence.pricePoints} price points, ${evidence.ctas} actions detected`
      : "No dedicated pricing surface detected",
    recommendedPattern: tooManyChoices
      ? "Three-plan grid with Pro as the default path"
      : "Keep the main page focused on one default buyer path",
    changes: [
      "Lead with a recommended plan and one primary CTA.",
      "Move full feature comparisons behind a secondary details control.",
      "Keep enterprise as a sales-assisted branch, not an equal visual choice.",
      "Place trial, cancellation, security, and implementation proof beside the CTA.",
    ],
  };
}

function buildSummary(score: number, bottleneck: StageMetric, findings: AuditFinding[]): string {
  const tone =
    score >= 80
      ? "The funnel has a solid base, with a few high-leverage cleanup opportunities."
      : score >= 62
        ? "The funnel is workable, but users are being asked to decide before they feel enough value."
        : "The funnel likely leaks early because setup, activation, and pricing are carrying too much cognitive load.";

  const topFix = findings[0]?.title.toLowerCase() || "clarify the first meaningful product action";
  return `${tone} The top move is to ${topFix}. ${bottleneck.stage} should be tested first because it has the highest projected drop-off.`;
}

export function reportToMarkdown(report: AuditReport): string {
  const findings = report.findings
    .map(
      (finding, index) =>
        `${index + 1}. ${finding.title}\n   - Stage: ${finding.stage}\n   - Priority: ${finding.priority}\n   - Recommendation: ${finding.recommendation}\n   - Expected lift: ${finding.expectedLift}`,
    )
    .join("\n\n");

  const stages = report.stages
    .map(
      (stage) =>
        `- ${stage.stage}: ${stage.dropoff}% projected drop-off (${stage.reasons.join(", ")})`,
    )
    .join("\n");

  return `# ${report.projectName} Onboarding Audit

Generated: ${new Date(report.generatedAt).toLocaleString()}
Source: ${report.source}
Score: ${report.score}/100
Confidence: ${report.confidence}%

## Summary
${report.summary}

## Funnel
${stages}

## Findings
${findings}

## Pricing Simplifier
Current: ${report.pricing.currentPattern}
Recommended: ${report.pricing.recommendedPattern}

${report.pricing.changes.map((change) => `- ${change}`).join("\n")}
`;
}

function isReadableProjectPath(path: string): boolean {
  const normalized = path.replaceAll("\\", "/").toLowerCase();
  if (
    normalized.includes("node_modules/") ||
    normalized.includes("dist/") ||
    normalized.includes("build/") ||
    normalized.includes(".git/") ||
    normalized.includes("coverage/")
  ) {
    return false;
  }

  const extension = normalized.match(/\.[a-z0-9]+$/)?.[0] || "";
  return TEXT_EXTENSIONS.has(extension);
}

function countTerm(haystack: string, term: string): number {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return countRegex(haystack, new RegExp(escaped, "g"));
}

function countRegex(value: string, regex: RegExp): number {
  return value.match(regex)?.length || 0;
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function priorityWeight(priority: AuditFinding["priority"]): number {
  return { Critical: 4, High: 3, Medium: 2, Low: 1 }[priority];
}

function stageIndex(stage: AuditStage): number {
  return STAGES.indexOf(stage);
}
