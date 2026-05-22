import pc from "picocolors";
import { detect, PACKAGE_MANAGER_LABELS, type PackageManager } from "./detect.js";

export interface GuardOptions {
  /** Expected package manager to enforce. If omitted, auto-detected. */
  expect?: PackageManager;
}

/**
 * CI-safe guard: exits with code 1 if foreign lock files are present.
 * Never prompts — all output goes to stdout/stderr for log capture.
 */
export function runGuard(cwd: string, options: GuardOptions = {}): void {
  const result = detect(cwd);

  let expected = options.expect ?? result.detected;

  if (!expected) {
    if (result.lockFiles.length === 0) {
      console.log(pc.yellow("⚠  No lock files found. Nothing to guard."));
      process.exit(0);
    }

    // Multiple PMs detected and no explicit expectation — fail loudly
    const presentPms = [
      ...new Set(result.lockFiles.map((lf) => lf.packageManager)),
    ];
    console.error(pc.red("✖ Ambiguous: multiple package managers detected."));
    console.error("");
    console.error("Found lock files for:");
    for (const pm of presentPms) {
      const files = result.lockFiles
        .filter((lf) => lf.packageManager === pm)
        .map((lf) => lf.file)
        .join(", ");
      console.error(`  ${pc.bold(PACKAGE_MANAGER_LABELS[pm])}: ${pc.dim(files)}`);
    }
    console.error("");
    console.error(
      pc.dim(
        'Tip: declare your package manager in package.json using the "packageManager" field'
      )
    );
    console.error(
      pc.dim(
        "     or pass --expect <pm> to this command (e.g. --expect bun)"
      )
    );
    process.exit(1);
  }

  const label = PACKAGE_MANAGER_LABELS[expected];
  const sourceNote =
    options.expect
      ? pc.dim("(from --expect flag)")
      : result.source === "packagejson"
      ? pc.dim('(declared in "packageManager" field)')
      : pc.dim("(inferred from lock file)");

  console.log(`${pc.green("✔")} Expected package manager: ${pc.bold(label)} ${sourceNote}`);

  const foreign = result.lockFiles.filter(
    (lf) => lf.packageManager !== expected
  );

  if (foreign.length === 0) {
    console.log(pc.green("✔ No foreign lock files found."));
    process.exit(0);
  }

  console.error("");
  console.error(
    pc.red(
      `✖ Found ${foreign.length} foreign lock file${foreign.length > 1 ? "s" : ""}:`
    )
  );
  for (const lf of foreign) {
    console.error(
      `  ${pc.red("·")} ${pc.bold(lf.file)} ${pc.dim(`(${PACKAGE_MANAGER_LABELS[lf.packageManager]})`)}`
    );
  }
  console.error("");
  console.error(
    pc.dim("Run  npx pm-guard clean  to remove them interactively.")
  );
  process.exit(1);
}
