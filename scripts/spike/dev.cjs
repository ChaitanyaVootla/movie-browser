/**
 * SPIKE launcher: `next dev` on :3009 (or `--port=N`) with the local-only env from
 * ecosystem.dev.config.cjs (whose cwd is a macOS path, so PM2 cannot use it on
 * this machine). DATABASE_URL is forced to the LOCAL dev port so nothing here
 * can reach production; the spike pages only read TMDB.
 */
const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const next = path.join(root, "node_modules", "next", "dist", "bin", "next");

/**
 * `--prod-db` (owner's call, 3 Dec 2026): leave DATABASE_URL alone so Next takes
 * it from .env / .env.local, which point at the production database through an
 * SSH tunnel (`ssh -N -L 5433:127.0.0.1:5433 ubuntu@<box>`). This is a normal
 * read-write connection to PRODUCTION. Background refresh stays off and test
 * auth is never enabled here, so the only writes are a visitor's own actions
 * and the save of a title that is missing from the database when its page is
 * opened. Never run `prisma db push`, seeds or migration scripts in this mode.
 */
const prodDb = process.argv.includes("--prod-db");

/**
 * `--port=3000`: the port to serve on (default 3009). Google sign-in only works
 * on a port whose callback is registered for the OAuth client
 * (`http://localhost:<port>/api/auth/callback/google`), which is normally 3000.
 * The sign-in code takes its own address from AUTH_URL, and .env.local carries
 * the production one, so it is pointed at this server here.
 */
/**
 * `--test-auth`: the local-only test sign-in (`/api/test-auth/login`, user
 * `test-local-user`) for clicking through signed-in pages. Refused with
 * `--prod-db`: test auth must never touch production data.
 */
const testAuth = process.argv.includes("--test-auth");
if (testAuth && prodDb) {
  console.error("[spike] --test-auth is local-DB only; refusing with --prod-db");
  process.exit(1);
}

const port = (process.argv.find((arg) => arg.startsWith("--port=")) ?? "--port=3009").slice(7);
const origin = `http://localhost:${port}`;
const databaseEnv = prodDb
  ? {}
  : { DATABASE_URL: "postgresql://dev:dev@localhost:5436/moviebrowser" };
if (prodDb) console.log("[spike] PRODUCTION database (read-write) via the SSH tunnel");

const child = spawn(process.execPath, [next, "dev", "--turbo", "-p", port], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    PORT: port,
    AUTH_URL: origin,
    NEXTAUTH_URL: origin,
    ...databaseEnv,
    USER_DATA_SOURCE: "postgres",
    ENABLE_MONGODB_ENRICHMENT: "false",
    CLICKHOUSE_HOST: "",
    CLICKHOUSE_PASSWORD: "",
    MAX_BACKGROUND_REFRESH: "0",
    // Lets the Claude desktop browser pane load pages (see src/proxy.ts).
    DEV_DISABLE_SCRAPER_SHED: "true",
    ...(testAuth ? { ENABLE_TEST_AUTH: "true" } : {}),
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
