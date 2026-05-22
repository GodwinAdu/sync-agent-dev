import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  splitting: false,
  external: ["vue", "@syncagent/js", "pusher-js"],
  esbuildOptions(options) {
    // Treat .vue imports as external — the SFC is shipped as source
    options.external = [...(options.external || []), "*.vue"];
  },
});
