import type { ProjectFile } from "./types";

const RELEVANT_EXTENSIONS = [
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
];

const RELEVANT_TERMS = [
  "onboard",
  "signup",
  "register",
  "pricing",
  "checkout",
  "billing",
  "activation",
  "welcome",
  "setup",
  "dashboard",
  "empty",
  "paywall",
  "subscription",
  "plan",
];

type GitHubTreeItem = {
  path: string;
  type: "blob" | "tree";
  size?: number;
};

type GitHubRepo = {
  name: string;
  full_name: string;
  default_branch: string;
};

type FetchGitHubProjectResult = {
  projectName: string;
  source: string;
  files: ProjectFile[];
};

export async function fetchGitHubProject(
  inputUrl: string,
  signal?: AbortSignal,
): Promise<FetchGitHubProjectResult> {
  const parsed = parseGitHubUrl(inputUrl);
  if (!parsed) {
    throw new Error("Enter a valid github.com repository URL.");
  }

  const repoResponse = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, {
    signal,
    headers: { Accept: "application/vnd.github+json" },
  });

  if (!repoResponse.ok) {
    throw new Error(`GitHub returned ${repoResponse.status}. Public repositories work best here.`);
  }

  const repo = (await repoResponse.json()) as GitHubRepo;
  const branch = parsed.branch || repo.default_branch;
  const treeResponse = await fetch(
    `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { signal, headers: { Accept: "application/vnd.github+json" } },
  );

  if (!treeResponse.ok) {
    throw new Error(`Could not read the repository tree for ${branch}.`);
  }

  const treeJson = (await treeResponse.json()) as { tree: GitHubTreeItem[] };
  const candidates = treeJson.tree
    .filter((item) => item.type === "blob")
    .filter((item) => isCandidatePath(item.path))
    .sort((a, b) => pathRank(b.path) - pathRank(a.path))
    .slice(0, 80);

  const files = await Promise.all(
    candidates.map(async (item) => {
      const rawUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${branch}/${item.path}`;
      const response = await fetch(rawUrl, { signal });
      if (!response.ok) {
        return null;
      }

      const content = await response.text();
      return {
        path: item.path,
        content: content.slice(0, 90000),
        size: item.size || content.length,
      };
    }),
  );

  return {
    projectName: repo.full_name,
    source: `GitHub: ${repo.full_name}`,
    files: files.filter((file): file is ProjectFile => Boolean(file)),
  };
}

function parseGitHubUrl(inputUrl: string): { owner: string; repo: string; branch?: string } | null {
  try {
    const url = new URL(inputUrl.trim());
    if (!url.hostname.includes("github.com")) {
      return null;
    }

    const [owner, repo, section, branch] = url.pathname
      .split("/")
      .filter(Boolean)
      .map((part) => part.replace(/\.git$/, ""));

    if (!owner || !repo) {
      return null;
    }

    return {
      owner,
      repo,
      branch: section === "tree" ? branch : undefined,
    };
  } catch {
    return null;
  }
}

function isCandidatePath(path: string): boolean {
  const lower = path.toLowerCase();

  if (
    lower.includes("node_modules/") ||
    lower.includes("dist/") ||
    lower.includes("build/") ||
    lower.includes("coverage/") ||
    lower.includes(".next/") ||
    lower.includes("package-lock.json") ||
    lower.includes("pnpm-lock.yaml") ||
    lower.includes("yarn.lock")
  ) {
    return false;
  }

  return RELEVANT_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

function pathRank(path: string): number {
  const lower = path.toLowerCase();
  const termScore = RELEVANT_TERMS.reduce(
    (score, term) => score + (lower.includes(term) ? 8 : 0),
    0,
  );
  const sourceScore =
    lower.includes("src/") || lower.includes("app/") || lower.includes("pages/") ? 4 : 0;
  return termScore + sourceScore - lower.length / 800;
}
