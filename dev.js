#!/usr/bin/env node

/**
 * Workmate Development Server Launcher
 * Cross-platform startup script for electron-vite dev server
 */

import { spawn, execSync } from "node:child_process";
import { platform } from "node:os";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cwd, chdir } from "node:process";

// ANSI color codes for terminal output
const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m",
  blue: "\x1b[34m",
};

// Unicode symbols for cross-platform compatibility
const symbols = {
  arrow: "→",
  check: "✓",
  cross: "✗",
  info: "ℹ",
  warning: "⚠",
  rocket: "🚀",
  gear: "⚙",
};

// Get directory of this script
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Log with color and timestamp
 */
function log(message, color = "reset") {
  const timestamp = new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  console.log(`${colors.dim}[${timestamp}]${colors.reset} ${colors[color]}${message}${colors.reset}`);
}

/**
 * Log banner on startup
 */
function logBanner() {
  console.log("");
  console.log(`${colors.bright}${colors.cyan}╔════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}║${colors.reset}  ${colors.bright}${colors.magenta}${symbols.rocket} Workmate Development Server${colors.reset}        ${colors.bright}${colors.cyan}║${colors.reset}`);
  console.log(`${colors.bright}${colors.cyan}╚════════════════════════════════════════╝${colors.reset}`);
  console.log("");
}

/**
 * Get platform-specific shell configuration
 */
function getShellConfig() {
  const currentPlatform = platform();

  if (currentPlatform === "win32") {
    return {
      shell: true,
      windowsHide: true,
    };
  }

  return {
    shell: true,
  };
}

/**
 * Main entry point
 */
function main() {
  logBanner();

  const desktopDir = resolve(__dirname, "apps/desktop");
  const originalCwd = cwd();

  log(`${symbols.info} Starting development environment...`, "blue");
  log(`${symbols.gear} Platform: ${platform()}`, "dim");
  log(`${symbols.gear} Working directory: ${originalCwd}`, "dim");
  log(`${symbols.gear} App directory: ${desktopDir}`, "dim");
  log(`${symbols.arrow} Running: pnpm exec electron-vite dev`, "yellow");

  console.log("");

  // Change to apps/desktop directory
  try {
    chdir(desktopDir);
  } catch (error) {
    log(`${symbols.cross} Failed to change directory: ${desktopDir}`, "red");
    process.exit(1);
  }

  const shellConfig = getShellConfig();

  // Spawn the electron-vite dev process
  const childProcess = spawn("pnpm", ["exec", "electron-vite", "dev"], {
    ...shellConfig,
    stdio: "inherit",
    env: {
      ...process.env,
      // Force colored output
      FORCE_COLOR: "1",
      COLORTERM: "truecolor",
    },
  });

  // Handle process events
  childProcess.on("spawn", () => {
    console.log("");
    log(`${symbols.check} Development server started successfully`, "green");
    log(`${symbols.info} Press Ctrl+C to stop the server`, "cyan");
    console.log("");
  });

  childProcess.on("error", (error) => {
    console.log("");
    log(`${symbols.cross} Failed to start development server`, "red");
    log(`Error: ${error.message}`, "red");

    if (error.code === "ENOENT") {
      log(`${symbols.warning} Make sure 'pnpm' is installed and accessible in PATH`, "yellow");
    }

    process.exit(1);
  });

  childProcess.on("close", (code, signal) => {
    console.log("");

    if (signal) {
      log(`${symbols.info} Development server terminated by signal: ${signal}`, "yellow");
    } else if (code !== 0 && code !== null) {
      log(`${symbols.cross} Development server exited with code: ${code}`, "red");
    } else {
      log(`${symbols.check} Development server stopped`, "green");
    }

    process.exit(code ?? 0);
  });

  // Handle termination signals for graceful shutdown
  const handleSignal = (signal) => {
    console.log("");
    log(`${symbols.info} Received ${signal}, shutting down...`, "yellow");

    // Forward the signal to the child process
    if (childProcess.pid) {
      process.kill(childProcess.pid, signal);
    }
  };

  // Register signal handlers
  process.on("SIGINT", () => handleSignal("SIGINT"));
  process.on("SIGTERM", () => handleSignal("SIGTERM"));

  // Handle uncaught exceptions
  process.on("uncaughtException", (error) => {
    log(`${symbols.cross} Uncaught exception: ${error.message}`, "red");
    console.error(error);

    if (childProcess.pid) {
      process.kill(childProcess.pid, "SIGTERM");
    }

    process.exit(1);
  });

  // Handle unhandled promise rejections
  process.on("unhandledRejection", (reason, promise) => {
    log(`${symbols.cross} Unhandled rejection: ${reason}`, "red");
    console.error("Promise:", promise);

    if (childProcess.pid) {
      process.kill(childProcess.pid, "SIGTERM");
    }

    process.exit(1);
  });
}

// Run the main function
main();
