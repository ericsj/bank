import { defineConfig, devices } from "@playwright/test";

// Not 3000, so another local Next.js app is never mistaken for this one.
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx prisma migrate deploy && npx prisma db seed && npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 180_000,
    // Always start fresh: the seed resets balances, and only in the e2e database.
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5433/bank_e2e",
      JWT_SECRET: "e2e-only-secret-not-used-anywhere-else",
    },
  },
});
