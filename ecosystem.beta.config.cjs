/**
 * PM2 config for the BETA preview (beta.themoviebrowser.com, password-gated).
 * A second Next server on the prod box, on the same database. Runs from
 * /home/ubuntu/movie-browser-beta on port 3003; Caddy routes the beta host to
 * it from /data/sites/beta.caddy in the caddy_data volume. No cron jobs here:
 * the prod ecosystem owns every scheduled job.
 *
 * Deployed by .github/workflows/deploy-title-beta.yml (push to `beta`).
 * Env: /home/ubuntu/movie-browser-beta/.env.local (prod's, with beta overrides:
 * no ClickHouse, no CDN purges, small ISR cache, one background refresh).
 */
module.exports = {
  apps: [
    {
      name: "next-beta",
      cwd: "/home/ubuntu/movie-browser-beta",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3003",
      interpreter: "node",
      // Small on purpose: prod's next needs the headroom on this 8GB box.
      max_memory_restart: "1200M",
      env: {
        NODE_ENV: "production",
        PORT: "3003",
        MALLOC_ARENA_MAX: "2",
        NODE_OPTIONS: "--max-old-space-size=1024",
      },
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
    },
  ],
};
