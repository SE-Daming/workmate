import { resolve } from "path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, mkdirSync, existsSync } from "fs";

// Clear ELECTRON_RUN_AS_NODE to ensure Electron runs in normal mode
// This is needed because some tools set this env var which causes
// Electron to run in Node.js compatibility mode
if (process.env.ELECTRON_RUN_AS_NODE) {
  delete process.env.ELECTRON_RUN_AS_NODE;
}

// Helper to copy sql.js WASM file
function copySqlJsWasm() {
  const outDir = resolve(__dirname, "out");
  const wasmDest = resolve(outDir, "sql-wasm.wasm");

  // Ensure out directory exists
  if (!existsSync(outDir)) {
    mkdirSync(outDir, { recursive: true });
  }

  // Try multiple possible locations for the WASM file
  const possibleSources = [
    // pnpm structure
    resolve(__dirname, "../../node_modules/.pnpm/sql.js@1.14.1/node_modules/sql.js/dist/sql-wasm.wasm"),
    // npm/yarn structure
    resolve(__dirname, "../../node_modules/sql.js/dist/sql-wasm.wasm"),
    // Check in apps/desktop/node_modules
    resolve(__dirname, "node_modules/sql.js/dist/sql-wasm.wasm"),
  ];

  for (const wasmSrc of possibleSources) {
    if (existsSync(wasmSrc)) {
      try {
        copyFileSync(wasmSrc, wasmDest);
        console.log("✓ Copied sql.js WASM file from:", wasmSrc);
        return;
      } catch (err) {
        console.error("Failed to copy sql.js WASM from", wasmSrc, ":", err);
      }
    }
  }

  console.warn("⚠ sql.js WASM file not found in any location. Searched:", possibleSources);
}

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, "src/main/index.ts"),
        },
        // Externalize electron and sql.js (sql.js needs special WASM handling)
        external: ["electron", "sql.js"],
      },
    },
    resolve: {
      alias: {
        "@core": resolve("src/main"),
        "@workmate/core": resolve("../../packages/core/src"),
        "@workmate/core/agent": resolve("../../packages/core/src/agent"),
      },
    },
    plugins: [
      {
        name: "copy-resources",
        closeBundle() {
          // Copy icon to out directory for production builds
          const outResources = resolve(__dirname, "out/resources");
          if (!existsSync(outResources)) {
            mkdirSync(outResources, { recursive: true });
          }
          const iconSrc = resolve(__dirname, "resources/icon.png");
          const iconDest = resolve(outResources, "icon.png");
          if (existsSync(iconSrc)) {
            copyFileSync(iconSrc, iconDest);
          }

          // Copy sql.js WASM file
          copySqlJsWasm();
        },
      },
    ],
  },
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, "src/preload/index.ts"),
        },
        external: ["electron"],
      },
    },
    resolve: {
      alias: {
        "@workmate/core": resolve("../../packages/core/src"),
        "@workmate/core/agent": resolve("../../packages/core/src/agent"),
      },
    },
  },
  renderer: {
    plugins: [react()],
    root: resolve(__dirname, "src/renderer"),
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, "src/renderer/index.html"),
        },
      },
    },
    resolve: {
      alias: {
        "@renderer": resolve("src/renderer/src"),
        "@workmate/ui": resolve("../../packages/ui/src"),
        "@workmate/core": resolve("../../packages/core/src"),
        "@workmate/core/agent": resolve("../../packages/core/src/agent"),
      },
    },
    css: {
      postcss: resolve(__dirname, "postcss.config.js"),
    },
  },
});
