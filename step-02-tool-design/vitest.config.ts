import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vitest/config";

// Runs the tests inside the real Workers runtime (workerd), using this step's wrangler config.
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })],
  test: {
    // macOS writes "._name" metadata files on non-Mac drives (exFAT, FAT).
    // They are not code, so never treat them as tests.
    exclude: [...configDefaults.exclude, "**/._*"],
  },
});
