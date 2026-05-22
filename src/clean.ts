import { rmSync } from "node:fs";
import { join } from "node:path";
import { select, confirm } from "@inquirer/prompts";
import pc from "picocolors";
import {
  detect,
  LOCK_FILES,
  PACKAGE_MANAGER_LABELS,
  type PackageManager,
  type LockFile,
} from "./detect.js";

export async function runClean(cwd: string): Promise<void> {
  const result = detect(cwd);

  if (result.lockFiles.length === 0) {
    console.log(pc.yellow("No lock files found in this directory."));
    return;
  }

  let keeper: PackageManager;

  if (result.detected) {
    const label = PACKAGE_MANAGER_LABELS[result.detected];
    const sourceNote =
      result.source === "packagejson"
        ? pc.dim('(declared in "packageManager" field)')
        : pc.dim("(inferred from lock file)");
    console.log(
      `${pc.green("✔")} Detected package manager: ${pc.bold(label)} ${sourceNote}`
    );
    keeper = result.detected;
  } else {
    // Ambiguous — ask the user
    const presentPms = [
      ...new Set(result.lockFiles.map((lf) => lf.packageManager)),
    ];
    console.log(
      pc.yellow(
        "Multiple package managers detected. Which one should be kept?"
      )
    );
    keeper = await select<PackageManager>({
      message: "Keep lock files for:",
      choices: presentPms.map((pm) => ({
        value: pm,
        name: PACKAGE_MANAGER_LABELS[pm],
      })),
    });
  }

  const toDelete = result.lockFiles.filter(
    (lf) => lf.packageManager !== keeper
  );

  if (toDelete.length === 0) {
    console.log(pc.green("✔ No foreign lock files to remove."));
    return;
  }

  console.log("");
  console.log(pc.bold("Lock files to remove:"));
  for (const lf of toDelete) {
    console.log(`  ${pc.red("✖")} ${lf.file} ${pc.dim(`(${PACKAGE_MANAGER_LABELS[lf.packageManager]})`)}`);
  }
  console.log("");

  const ok = await confirm({
    message: `Delete ${toDelete.length} file${toDelete.length > 1 ? "s" : ""}?`,
    default: true,
  });

  if (!ok) {
    console.log(pc.dim("Aborted."));
    return;
  }

  for (const lf of toDelete) {
    rmSync(join(cwd, lf.file));
    console.log(`  ${pc.green("✔")} Deleted ${lf.file}`);
  }

  console.log("");
  console.log(pc.green("✔ Done."));
}
