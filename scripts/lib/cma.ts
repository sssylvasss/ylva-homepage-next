// Shared setup for the shop scripts: env files and the Contentful Management client.
// Secrets are read from .env.local and .env and never printed.
import path from "node:path";
import { createClient, type PlainClientAPI } from "contentful-management";

export const ROOT = path.resolve(import.meta.dirname, "../..");

// .env.local first: loadEnvFile never overrides a variable that is already set,
// so .env.local wins over .env, and real environment variables win over both.
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(path.join(ROOT, file));
  } catch {
    // Missing file is fine
  }
}

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Missing ${name}. Add it to .env.local.`);
    process.exit(1);
  }
  return value;
}

export const SPACE_ID = requireEnv("CONTENTFUL_SPACE_ID");
export const ENVIRONMENT_ID =
  process.env.CONTENTFUL_ENVIRONMENT?.trim() || "master";
export const MANAGEMENT_TOKEN = requireEnv("CONTENTFUL_MANAGEMENT_TOKEN");

export const cma: PlainClientAPI = createClient(
  { accessToken: MANAGEMENT_TOKEN },
  { type: "plain", defaults: { spaceId: SPACE_ID, environmentId: ENVIRONMENT_ID } }
);

export async function getDefaultLocale(): Promise<string> {
  const locales = await cma.locale.getMany({ query: {} });
  const locale = locales.items.find((l) => l.default);
  if (!locale) throw new Error("No default locale in this Contentful environment");
  return locale.code;
}

// Contentful answers 404 with an error whose name is NotFound.
export function isNotFound(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "NotFound") return true;
  try {
    return JSON.parse(error.message)?.status === 404;
  } catch {
    return false;
  }
}
