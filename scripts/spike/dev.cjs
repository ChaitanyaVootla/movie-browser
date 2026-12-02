/**
 * SPIKE launcher: `next dev` on :3009 with the local-only env from
 * ecosystem.dev.config.cjs (whose cwd is a macOS path, so PM2 cannot use it on
 * this machine). DATABASE_URL is forced to the LOCAL dev port so nothing here
 * can reach production; the spike pages only read TMDB.
 */
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");

const child = spawn(process.execPath, [next, "dev", "--turbo", "-p", "3009"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    PORT: "3009",
    DATABASE_URL: "postgresql://dev:dev@localhost:5436/moviebrowser",
    USER_DATA_SOURCE: "postgres",
    ENABLE_MONGODB_ENRICHMENT: "false",
    CLICKHOUSE_HOST: "",
    CLICKHOUSE_PASSWORD: "",
    MAX_BACKGROUND_REFRESH: "0",
    // Lets the Claude desktop browser pane load pages (see src/proxy.ts).
    DEV_DISABLE_SCRAPER_SHED: "true",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
