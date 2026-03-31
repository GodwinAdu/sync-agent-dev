import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  splitting: false,
  external: ["react", "react-dom", "@syncagent/js"],
  banner: { js: '"use client";' },
});
