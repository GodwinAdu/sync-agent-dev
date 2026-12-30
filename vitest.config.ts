import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
  },
  resolve: {
    alias: {
      // The packages' source, so tests don't need them built or linked first
      "@syncagent/js": path.resolve(__dirname, "packages/js/src/index.ts"),
      "@": path.resolve(__dirname, "."),
      "react": path.resolve(__dirname, "node_modules/react"),
      "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
    },
  },
});
