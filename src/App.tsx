import { useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactElement } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Download,
  FileCode2,
  FolderOpen,
  Gauge,
  Github,
  Layers3,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
  Zap,
} from "lucide-react";
import {
  auditProject,
  createDemoFiles,
  readProjectFiles,
  reportToMarkdown,
} from "./auditEngine";
import { fetchGitHubProject } from "./github";
import type { AuditReport, AuditStage, CategoryScore } from "./types";

const stageIcons: Record<AuditStage, ReactElement> = {
  Signup: <ClipboardCheck aria-hidden="true" />,
  Onboarding: <Layers3 aria-hidden="true" />,
  Activation: <Zap aria-hidden="true" />,
  Pricing: <CircleDollarSign aria-hidden="true" />,
  Checkout: <ShieldCheck aria-hidden="true" />,
  Lifecycle: <RefreshCw aria-hidden="true" />,
};

const categoryIcons: Record<string, ReactElement> = {
  "Message clarity": <Sparkles aria-hidden="true" />,
  "Friction control": <Gauge aria-hidden="true" />,
  "Activation path": <Zap aria-hidden="true" />,
  "Pricing simplicity": <CircleDollarSign aria-hidden="true" />,
  "Trust and risk": <ShieldCheck aria-hidden="true" />,
  "Funnel health": <ClipboardCheck aria-hidden="true" />,
};

function App() {
  const demoReport = useMemo(
    () => auditProject(createDemoFiles(), "Demo SaaS onboarding flow", "Built-in sample"),
    [],
  );
  const [report, setReport] = useState<AuditReport>(demoReport);
  const [githubUrl, setGithubUrl] = useState("");
  const [status, setStatus] = useState<"ready" | "scanning" | "error">("ready");
  const [error, setError] = useState("");
  const [activeSource, setActiveSource] = useState<"github" | "folder">("github");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const runDemo = () => {
    abortRef.current?.abort();
    setError("");
    setStatus("ready");
    setReport(auditProject(createDemoFiles(), "Demo SaaS onboarding flow", "Built-in sample"));
  };

  const runGitHubAudit = async () => {
    if (!githubUrl.trim()) {
      setError("Paste a public GitHub repository URL first.");
      setStatus("error");
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setStatus("scanning");
    setError("");

    try {
      const result = await fetchGitHubProject(githubUrl, abortRef.current.signal);
      if (result.files.length === 0) {
        throw new Error("No readable React or web source files were found in that repository.");
      }

      setReport(auditProject(result.files, result.projectName, result.source));
      setStatus("ready");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        return;
      }

      setError(caught instanceof Error ? caught.message : "GitHub scan failed.");
      setStatus("error");
    }
  };

  const handleFolderSelected = async (files: FileList | null) => {
    if (!files?.length) {
      return;
    }

    setStatus("scanning");
    setError("");

    try {
      const projectFiles = await readProjectFiles(files);
      const firstPath = projectFiles[0]?.path || "Local project";
      const projectName = firstPath.split("/")[0] || "Local React project";
      setReport(auditProject(projectFiles, projectName, "Local folder"));
      setStatus("ready");
    } catch (caught) {
      setStatus("error");
      setError(caught instanceof Error ? caught.message : "Folder scan failed.");
    }
  };

  const exportMarkdown = () => {
    const blob = new Blob([reportToMarkdown(report)], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugify(report.projectName)}-onboarding-audit.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const sourceStatus =
    status === "scanning"
      ? "Scanning source"
      : status === "error"
        ? "Needs attention"
        : `${report.filesScanned} files scanned`;

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Audit workspace">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Gauge aria-hidden="true" />
          </div>
          <div>
            <strong>OnboardAI</strong>
            <span>Audit Ops</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Audit sections">
          <a href="#source" className="active">
            <FileCode2 aria-hidden="true" />
            Source
          </a>
          <a href="#funnel">
            <Gauge aria-hidden="true" />
            Funnel
          </a>
          <a href="#pricing">
            <CircleDollarSign aria-hidden="true" />
            Pricing
          </a>
          <a href="#fixes">
            <Wand2 aria-hidden="true" />
            Fixes
          </a>
        </nav>

        <div className={`scan-state ${status}`}>
          {status === "scanning" ? (
            <Loader2 aria-hidden="true" className="spin" />
          ) : status === "error" ? (
            <AlertTriangle aria-hidden="true" />
          ) : (
            <CheckCircle2 aria-hidden="true" />
          )}
          <span>{sourceStatus}</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Onboarding conversion audit</p>
            <h1>{report.projectName}</h1>
          </div>
          <div className="topbar-actions">
            <button type="button" className="icon-button" onClick={runDemo} title="Run sample audit">
              <Play aria-hidden="true" />
              <span>Sample</span>
            </button>
            <button
              type="button"
              className="icon-button primary"
              onClick={exportMarkdown}
              title="Export markdown report"
            >
              <Download aria-hidden="true" />
              <span>Export</span>
            </button>
          </div>
        </header>

        <section className="workspace-grid" id="source">
          <section className="source-panel" aria-label="Audit source">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Source intake</p>
                <h2>React project audit</h2>
              </div>
              <span className="pill">{report.filesMatched} matched screens</span>
            </div>

            <div className="segmented-control" aria-label="Source type">
              <button
                type="button"
                className={activeSource === "github" ? "selected" : ""}
                onClick={() => setActiveSource("github")}
              >
                <Github aria-hidden="true" />
                GitHub
              </button>
              <button
                type="button"
                className={activeSource === "folder" ? "selected" : ""}
                onClick={() => setActiveSource("folder")}
              >
                <FolderOpen aria-hidden="true" />
                Folder
              </button>
            </div>

            {activeSource === "github" ? (
              <div className="input-row">
                <label htmlFor="github-url">Public repository</label>
                <div className="url-control">
                  <Github aria-hidden="true" />
                  <input
                    id="github-url"
                    value={githubUrl}
                    onChange={(event) => setGithubUrl(event.target.value)}
                    placeholder="https://github.com/acme/app"
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        void runGitHubAudit();
                      }
                    }}
                  />
                  <button type="button" onClick={runGitHubAudit} disabled={status === "scanning"}>
                    {status === "scanning" ? <Loader2 className="spin" aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
                    Scan
                  </button>
                </div>
              </div>
            ) : (
              <div className="folder-zone">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  directory=""
                  webkitdirectory=""
                  onChange={(event) => void handleFolderSelected(event.target.files)}
                />
                <button
                  type="button"
                  className="folder-button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud aria-hidden="true" />
                  Choose project folder
                </button>
              </div>
            )}

            {error ? <p className="error-message">{error}</p> : null}

            <div className="source-stats">
              <Metric label="Files" value={report.filesScanned.toString()} />
              <Metric label="Confidence" value={`${report.confidence}%`} />
              <Metric label="Source" value={report.source.replace("GitHub: ", "")} />
            </div>
          </section>

          <section className="score-panel" aria-label="Audit score">
            <div className="score-ring" style={{ "--score": report.score } as CSSProperties}>
              <span>{report.score}</span>
              <small>/100</small>
            </div>
            <div>
              <p className="eyebrow">Overall read</p>
              <h2>{scoreLabel(report.score)}</h2>
              <p>{report.summary}</p>
            </div>
          </section>
        </section>

        <section className="category-grid" aria-label="Audit categories">
          {report.categories.map((category) => (
            <CategoryTile key={category.label} category={category} />
          ))}
        </section>

        <section className="two-column">
          <section className="report-section" id="funnel" aria-label="Funnel drop-off">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Projected funnel</p>
                <h2>Drop-off map</h2>
              </div>
              <span className="pill">{report.brief.bottleneck} bottleneck</span>
            </div>

            <div className="funnel-list">
              {report.stages.map((stage) => (
                <article key={stage.stage} className="funnel-row">
                  <div className="stage-icon">{stageIcons[stage.stage]}</div>
                  <div className="funnel-copy">
                    <div className="row-title">
                      <strong>{stage.stage}</strong>
                      <span>{stage.dropoff}% drop</span>
                    </div>
                    <div className="bar-track" aria-hidden="true">
                      <span style={{ width: `${stage.dropoff}%` }} />
                    </div>
                    <p>{stage.reasons.slice(0, 2).join(" · ")}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="report-section" aria-label="Detected screens">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Screen map</p>
                <h2>Detected surfaces</h2>
              </div>
            </div>
            <div className="screen-list">
              {report.screens.length ? (
                report.screens.slice(0, 10).map((screen) => (
                  <article key={screen.path} className="screen-row">
                    <span>{screen.stage}</span>
                    <strong>{shortPath(screen.path)}</strong>
                    <small>{screen.signals.join(", ")}</small>
                  </article>
                ))
              ) : (
                <div className="empty-state">No mapped screens yet.</div>
              )}
            </div>
          </section>
        </section>

        <section className="two-column">
          <section className="report-section" id="pricing" aria-label="Pricing simplifier">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Pricing page</p>
                <h2>{report.pricing.recommendedPattern}</h2>
              </div>
              <CircleDollarSign aria-hidden="true" className="section-icon" />
            </div>
            <p className="muted">{report.pricing.currentPattern}</p>
            <div className="pricing-plan">
              <div>
                <span>Starter</span>
                <strong>$19</strong>
                <small>Fast setup</small>
              </div>
              <div className="recommended">
                <span>Pro</span>
                <strong>$49</strong>
                <small>Default path</small>
              </div>
              <div>
                <span>Scale</span>
                <strong>Talk to us</strong>
                <small>Sales assisted</small>
              </div>
            </div>
            <ul className="change-list">
              {report.pricing.changes.map((change) => (
                <li key={change}>
                  <CheckCircle2 aria-hidden="true" />
                  {change}
                </li>
              ))}
            </ul>
          </section>

          <section className="report-section" aria-label="Conversion brief">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Experiment brief</p>
                <h2>Next conversion test</h2>
              </div>
              <Wand2 aria-hidden="true" className="section-icon" />
            </div>
            <div className="brief-stack">
              <div>
                <span>Diagnosis</span>
                <p>{report.brief.oneSentenceDiagnosis}</p>
              </div>
              <div>
                <span>First test</span>
                <p>{report.brief.fastestExperiment}</p>
              </div>
              <div>
                <span>Follow-up</span>
                <p>{report.brief.nextExperiment}</p>
              </div>
            </div>
          </section>
        </section>

        <section className="report-section full-width" id="fixes" aria-label="Optimization findings">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Prioritized fixes</p>
              <h2>Optimization backlog</h2>
            </div>
            <span className="pill">{report.findings.length} recommendations</span>
          </div>

          <div className="findings-grid">
            {report.findings.map((finding) => (
              <article key={finding.id} className="finding-card">
                <div className="finding-topline">
                  <span className={`priority ${finding.priority.toLowerCase()}`}>
                    {finding.priority}
                  </span>
                  <span>{finding.stage}</span>
                </div>
                <h3>{finding.title}</h3>
                <p>{finding.recommendation}</p>
                <div className="evidence">
                  <strong>Evidence</strong>
                  <span>{finding.evidence}</span>
                </div>
                <div className="finding-footer">
                  <span>Impact {finding.impact}/10</span>
                  <span>Effort {finding.effort}</span>
                  <span>{finding.expectedLift}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function CategoryTile({ category }: { category: CategoryScore }) {
  return (
    <article className="category-tile">
      <div className="category-topline">
        {categoryIcons[category.label] || <Gauge aria-hidden="true" />}
        <span>{category.score}</span>
      </div>
      <strong>{category.label}</strong>
      <p>{category.note}</p>
    </article>
  );
}

function scoreLabel(score: number): string {
  if (score >= 82) {
    return "Healthy with clear lift pockets";
  }
  if (score >= 66) {
    return "Promising but leaky";
  }
  if (score >= 48) {
    return "Needs a shorter path to value";
  }
  return "High-friction onboarding";
}

function shortPath(path: string): string {
  const parts = path.split("/");
  if (parts.length <= 3) {
    return path;
  }
  return `${parts[0]}/.../${parts.at(-1)}`;
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default App;
