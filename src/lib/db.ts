import { PrismaClient } from "@prisma/client";

// Prisma is only instantiated when DATABASE_URL is set. Without it the app
// runs on the in-memory store (see store.ts) so local dev works with zero
// setup; production sets DATABASE_URL and runs `npm run db:push`.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// ALLOW_LOCAL_MODE forces the in-memory store even if a build-time
// DATABASE_URL leaked into the runtime environment (Docker build arg).
export const hasDatabase =
  Boolean(process.env.DATABASE_URL) && process.env.ALLOW_LOCAL_MODE !== "true";

export function getPrisma(): PrismaClient | null {
  if (!hasDatabase) return null;
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}

if (!hasDatabase && process.env.NODE_ENV !== "test") {
  console.log("[vibebridge] DATABASE_URL not set — using in-memory store (local dev mode).");
}
