import { defineConfig } from "cf/config";

// An assets-only Worker: `mise run site:deploy` uploads the prerendered dist/client.
export default defineConfig({
  accountId: "de4bd82e1537686d47e95c0a9e3cdcaf",
  worker: {
    name: "oh-my-t3",
    compatibilityDate: "2026-10-23",
    workersDev: false,
    previewUrls: false,
    domains: ["omt3.dev"],
    assets: { notFoundHandling: "404-page" },
  },
});
