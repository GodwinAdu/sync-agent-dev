import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  splitting: false,
  external: ["@angular/core", "@angular/common", "@angular/forms", "rxjs", "@syncagent/js", "pusher-js"],
});
