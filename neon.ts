import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,
  buckets: {
    "quote-references": { access: "private" },
  },
  functions: {
    stockandmail: {
      name: "Stock and order email jobs",
      source: "neon/functions/stock-and-mail.ts",
    },
  },
  triggers: {
    stockAndMailEveryFiveMinutes: {
      type: "schedule",
      function: "stockandmail",
      cron: "*/5 * * * *",
    },
  },
});
