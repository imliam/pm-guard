#!/usr/bin/env node
import { Command } from "commander";
import pc from "picocolors";
import { detect, PACKAGE_MANAGER_LABELS, LOCK_FILES } from "./detect.js";
import { runClean } from "./clean.js";
import { runGuard } from "./guard.js";
import type { PackageManager } from "./detect.js";

const validPms: PackageManager[] = ["npm", "yarn", "pnpm", "bun"];

const program = new Command();

program
  .name("pm-guard")
  .description(
    "Detect your project's package manager and guard against lock file conflicts.\nWith no subcommand, runs the guard check (CI-safe, exits 1 on failure)."
  )
  .version("0.1.0")
  .option("-C, --cwd <path>", "working directory to check", process.cwd())
  .option(
    "--expect <pm>",
    "explicitly declare the expected package manager (npm | yarn | pnpm | bun)"
  )
  .action((opts) => {
    if (opts.expect && !validPms.includes(opts.expect)) {
      console.error(
        pc.red(`✖ Unknown package manager: "${opts.expect}"`),
        `\n  Valid options: ${validPms.join(", ")}`
      );
      process.exit(1);
    }
    runGuard(opts.cwd, { expect: opts.expect as PackageManager | undefined });
  });

// ─── detect ──────────────────────────────────────────────────────────────────

program
  .command("detect")
  .description("Detect which package manager this project uses")
  .option("-C, --cwd <path>", "working directory to check", process.cwd())
  .action((opts) => {
    const result = detect(opts.cwd);

    if (result.detected) {
      const label = PACKAGE_MANAGER_LABELS[result.detected];
      const sourceNote =
        result.source === "packagejson"
          ? pc.dim('(declared in "packageManager" field)')
          : pc.dim("(inferred from lock file)");
      console.log(
        `${pc.green("✔")} Package manager: ${pc.bold(label)} ${sourceNote}`
      );
    } else {
      console.log(pc.yellow("⚠  Could not determine package manager."));
    }

    if (result.lockFiles.length > 0) {
      console.log("");
      console.log(pc.bold("Lock files found:"));
      for (const lf of result.lockFiles) {
        const isForeign =
          result.detected && lf.packageManager !== result.detected;
        const marker = isForeign ? pc.red("✖") : pc.green("✔");
        const note = isForeign
          ? pc.red(` ← foreign (${PACKAGE_MANAGER_LABELS[lf.packageManager]})`)
          : "";
        console.log(`  ${marker} ${lf.file}${note}`);
      }
    }
  });

// ─── clean ───────────────────────────────────────────────────────────────────

program
  .command("clean")
  .description("Remove lock files that don't belong to the detected package manager")
  .option("-C, --cwd <path>", "working directory to check", process.cwd())
  .action(async (opts) => {
    await runClean(opts.cwd);
  });

// ─── guard (explicit subcommand alias) ───────────────────────────────────────

program
  .command("guard")
  .description(
    "CI check: fail if foreign lock files are present (exits with code 1). Also the default when no subcommand is given."
  )
  .option("-C, --cwd <path>", "working directory to check", process.cwd())
  .option(
    "--expect <pm>",
    "explicitly declare the expected package manager (npm | yarn | pnpm | bun)"
  )
  .action((opts) => {
    if (opts.expect && !validPms.includes(opts.expect)) {
      console.error(
        pc.red(`✖ Unknown package manager: "${opts.expect}"`),
        `\n  Valid options: ${validPms.join(", ")}`
      );
      process.exit(1);
    }
    runGuard(opts.cwd, { expect: opts.expect as PackageManager | undefined });
  });

program.parse();
