import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/languagochi-webapp/",
  envDir: false,
  build: { outDir: "dist-pages" },
  preview: { host: "127.0.0.1", port: 3090, strictPort: true },
  plugins: [
    react(),
    {
      name: "pages-public-documents",
      apply: "build",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: ".nojekyll", source: "" });
        this.emitFile({
          type: "asset",
          fileName: "THIRD_PARTY_NOTICES.txt",
          source: readFileSync(new URL("./THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"),
        });
      },
    },
  ],
});
