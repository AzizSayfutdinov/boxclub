import { execSync } from "node:child_process";

/**
 * Build metadata, resolved once at build time (never in the browser).
 *
 * In CI, GitHub provides GITHUB_SHA. Locally we ask git directly and flag a
 * dirty working tree, so "the deployed build" and "what I have open" are
 * always distinguishable.
 */
function git(cmd: string): string | null {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function resolveSha(): string {
  const ci = process.env.GITHUB_SHA;
  if (ci) return ci.slice(0, 7);

  const sha = git("git rev-parse --short HEAD");
  if (!sha) return "unknown";

  const dirty = git("git status --porcelain");
  return dirty ? `${sha}-dirty` : sha;
}

export const build = {
  sha: resolveSha(),
  branch: process.env.GITHUB_REF_NAME ?? git("git rev-parse --abbrev-ref HEAD") ?? "unknown",
  time: new Date().toISOString(),
} as const;
