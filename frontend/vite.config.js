import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const api = (env.VITE_API_URL || "http://localhost:3000").replace(/\/+$/, "");
  return {
    define: {
      "import.meta.env.VITE_GOOGLE_CLIENT_ID": JSON.stringify(env.VITE_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ""),
      "import.meta.env.VITE_GOOGLE_AUTH_ORIGINS": JSON.stringify(
        env.VITE_GOOGLE_AUTH_ORIGINS || "http://localhost:3000,http://localhost:5173",
      ),
      "import.meta.env.VITE_API_URL": JSON.stringify(api),
    },
    devtools: { apply: false },
    plugins: [{
      name: "version-game-cache",
      apply: "build",
      writeBundle({ dir }) {
        const hash = createHash("sha256");
        for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
          if (!file.isFile()) continue;
          const path = join(file.parentPath, file.name);
          hash.update(path.slice(dir.length)).update(readFileSync(path));
        }
        const worker = join(dir, "sw.js");
        const core = readdirSync(join(dir, "assets"))
          .filter(file => /\.(js|css|woff2)$/.test(file) && !file.startsWith("AdminDashboard"))
          .map(file => "/assets/" + file);
        core.push("/icons/biro-brawl.svg", "/art/elite.png", "/art/1.webp", "/art/2.webp", "/art/4.webp",
          ...Array.from({ length: 11 }, (_, i) => "/faces/" + i + ".webp"),
          ...["grain", "fibre", "varnish"].map(name => "/materials/mobile/" + name + ".jpg"));
        writeFileSync(worker, readFileSync(worker, "utf8")
          .replace("__BUILD_ID__", hash.digest("hex").slice(0, 16))
          .replace("/* game-files */ []", JSON.stringify(core)));
      },
    }, react(), babel({ presets: [reactCompilerPreset()] })],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "three",
                test: /node_modules[\\/]three[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
  };
});
