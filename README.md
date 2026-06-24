# OnboardAI Audit

OnboardAI Audit is a React SaaS prototype for auditing onboarding, pricing, and conversion flows. It accepts either a local React project folder or a public GitHub repository URL, scans source files for funnel signals, and returns a prioritized optimization report.

## What It Audits

- Signup friction: form load, competing CTAs, missing trust cues
- Onboarding completion: progress indicators, optional setup paths, skip/defer support
- Activation: templates, imports, samples, demo data, first meaningful action
- Pricing: plan count, price-point complexity, CTA clarity, risk reversal
- Checkout: payment friction, reassurance, privacy/security cues

## Run Locally

```bash
npm install
npm run dev
```

Open the printed local URL and run the sample audit, paste a public GitHub repository, or choose a local project folder.

## Build

```bash
npm run build
```

## Architecture

- `src/App.tsx`: SaaS dashboard, source intake, report rendering, markdown export
- `src/auditEngine.ts`: funnel classifier, heuristics, scoring, recommendations
- `src/github.ts`: public GitHub repository importer using GitHub REST and raw file URLs
- `src/styles.css`: responsive dashboard styling

The current audit engine is deterministic and safe to run entirely in the browser. A production version can move the scan to a server endpoint and add an LLM review layer for richer copy, screenshot, and route-flow analysis without exposing API keys to the client.

## Repository Notes

This folder is ready to be used as a public GitHub repository. The app does not require secrets for the current scanner.
