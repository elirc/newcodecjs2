import { defineConfig } from "vite";

export default defineConfig({
  build: {
    lib: {
      entry: "src/widget/widget.ts",
      name: "HelpkitWidget",
      formats: ["iife"],
      fileName: () => "widget.js"
    }
  }
});

