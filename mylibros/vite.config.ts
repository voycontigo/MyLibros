import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Self-hosted build: Nitro produces a standalone Node server in `.output/`
// (run with `node .output/server/index.mjs`).
export default defineConfig({
  server: {
    port: Number(process.env["PORT"] ?? 3000),
    host: true,
  },
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
    }),
    viteReact(),
    nitro({
      preset: "node-server",
      compatibilityDate: "2026-08-04",
    }),
  ],
});
