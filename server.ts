import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { createSocketServer } from "./src/server/socketServer";
import { assertEnv } from "./src/lib/env";
import { logger } from "./src/lib/logger";

const port = Number(process.env.PORT || 3000);
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

async function main() {
  const env = assertEnv();
  logger.info("boot", { mode: env.mode, port });
  await app.prepare();
  const httpServer = createServer((req, res) => {
    void handle(req, res, parse(req.url || "/", true));
  });
  const io = createSocketServer(httpServer);
  httpServer.listen(port, () => {
    logger.info("ready", { port, mode: env.mode });
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("shutdown_start", { signal });
    io.emit("match:ended", { roomId: null, reason: "ended", message: "Chat ended" });
    io.close(() => {
      httpServer.close(() => {
        logger.info("shutdown_complete", { signal });
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error) => {
  logger.error("boot_failed", { message: error instanceof Error ? error.message : "unknown" });
  process.exit(1);
});
