export type AuditStage =
  | "Signup"
  | "Onboarding"
  | "Activation"
  | "Pricing"
  | "Checkout"
  | "Lifecycle";

export type Priority = "Critical" | "High" | "Medium" | "Low";

export type ProjectFile = {
  path: string;
  content: string;
  size: number;
};

export type ScreenMapItem = {
  path: string;
  stage: AuditStage;
  signals: string[];
  score: number;
};

export type StageMetric = {
  stage: AuditStage;
  dropoff: number;
  benchmark: number;
  confidence: number;
  reasons: string[];
};

export type AuditFinding = {
  id: string;
  title: string;
  stage: AuditStage;
  priority: Priority;
  impact: number;
  effort: "S" | "M" | "L";
  evidence: string;
  recommendation: string;
  expectedLift: string;
};

export type CategoryScore = {
  label: string;
  score: number;
  note: string;
};

export type PricingSimplifier = {
  currentPattern: string;
  recommendedPattern: string;
  changes: string[];
};

export type ConversionBrief = {
  bottleneck: AuditStage;
  oneSentenceDiagnosis: string;
  fastestExperiment: string;
  nextExperiment: string;
};

export type AuditReport = {
  projectName: string;
  source: string;
  generatedAt: string;
  score: number;
  confidence: number;
  filesScanned: number;
  filesMatched: number;
  screens: ScreenMapItem[];
  stages: StageMetric[];
  categories: CategoryScore[];
  findings: AuditFinding[];
  pricing: PricingSimplifier;
  brief: ConversionBrief;
  summary: string;
};
