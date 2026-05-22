import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type PackageManager = "npm" | "yarn" | "pnpm" | "bun";

export interface LockFile {
  file: string;
  packageManager: PackageManager;
}

export interface DetectionResult {
  detected: PackageManager | null;
  /** Source of truth: "packagejson" means it was declared, "lockfile" means inferred */
  source: "packagejson" | "lockfile" | null;
  /** All lock files present in the directory */
  lockFiles: LockFile[];
  /** Lock files that don't belong to the detected package manager */
  foreignLockFiles: LockFile[];
}

export const LOCK_FILES: LockFile[] = [
  { file: "package-lock.json", packageManager: "npm" },
  { file: "npm-shrinkwrap.json", packageManager: "npm" },
  { file: "yarn.lock", packageManager: "yarn" },
  { file: "pnpm-lock.yaml", packageManager: "pnpm" },
  { file: "bun.lock", packageManager: "bun" },
  { file: "bun.lockb", packageManager: "bun" },
];

export const PACKAGE_MANAGER_LABELS: Record<PackageManager, string> = {
  npm: "npm",
  yarn: "Yarn",
  pnpm: "pnpm",
  bun: "Bun",
};

/**
 * Detect the package manager for a given project directory.
 */
export function detect(cwd: string = process.cwd()): DetectionResult {
  const presentLockFiles = LOCK_FILES.filter((lf) =>
    existsSync(join(cwd, lf.file))
  );

  // Check package.json for "packageManager" field (corepack standard)
  let declaredPm: PackageManager | null = null;
  const pkgPath = join(cwd, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      if (typeof pkg.packageManager === "string") {
        const name = pkg.packageManager.split("@")[0].toLowerCase();
        if (isPackageManager(name)) {
          declaredPm = name;
        }
      }
    } catch {
      // ignore malformed package.json
    }
  }

  if (declaredPm) {
    const foreign = presentLockFiles.filter(
      (lf) => lf.packageManager !== declaredPm
    );
    return {
      detected: declaredPm,
      source: "packagejson",
      lockFiles: presentLockFiles,
      foreignLockFiles: foreign,
    };
  }

  // Infer from lock files
  const uniquePms = [
    ...new Set(presentLockFiles.map((lf) => lf.packageManager)),
  ];

  if (uniquePms.length === 1) {
    const pm = uniquePms[0];
    return {
      detected: pm,
      source: "lockfile",
      lockFiles: presentLockFiles,
      foreignLockFiles: [],
    };
  }

  if (uniquePms.length > 1) {
    // Ambiguous — caller must ask user
    return {
      detected: null,
      source: null,
      lockFiles: presentLockFiles,
      foreignLockFiles: [],
    };
  }

  // No lock files, no declaration
  return {
    detected: null,
    source: null,
    lockFiles: [],
    foreignLockFiles: [],
  };
}

function isPackageManager(value: string): value is PackageManager {
  return ["npm", "yarn", "pnpm", "bun"].includes(value);
}
