// Fail-closed production configuration. In production (without the explicit
// ALLOW_LOCAL_MODE escape hatch for local testing) missing/weak config is a
// boot failure, never a silent fallback to memory/demo/default-secret.
export interface EnvReport {
  ok: boolean;
  problems: string[];
  mode: "development" | "production" | "local-production";
}

export function checkEnv(env: NodeJS.ProcessEnv = process.env): EnvReport {
  const problems: string[] = [];
  const isProd = env.NODE_ENV === "production";
  const localMode = env.ALLOW_LOCAL_MODE === "true";
  if (!isProd) return { ok: true, problems, mode: "development" };
  if (localMode) return { ok: true, problems, mode: "local-production" };

  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32 || env.SESSION_SECRET.includes("change-me")) {
    problems.push("SESSION_SECRET must be set to a random string of at least 32 characters");
  }
  if (!env.DATABASE_URL) problems.push("DATABASE_URL is required in production");
  if (!env.REDIS_URL) problems.push("REDIS_URL is required in production");
  if (env.ALLOW_DEMO_BILLING === "true") problems.push("ALLOW_DEMO_BILLING must not be true in production");
  if (!env.NEXT_PUBLIC_APP_URL?.startsWith("https://")) {
    problems.push("NEXT_PUBLIC_APP_URL must be the public https:// origin in production");
  }
  return { ok: problems.length === 0, problems, mode: "production" };
}

export function assertEnv(env: NodeJS.ProcessEnv = process.env): EnvReport {
  const report = checkEnv(env);
  if (!report.ok) {
    throw new Error(
      `[vibebridge] Refusing to boot with unsafe production config:\n- ${report.problems.join("\n- ")}\n` +
      "Set the variables, or ALLOW_LOCAL_MODE=true for local production-mode testing only."
    );
  }
  return report;
}
