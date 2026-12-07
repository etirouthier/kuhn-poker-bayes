// Audit of web/package-lock.json, run before any install and again in CI before the build.
// Pure Node, no dependency. Usage: node web/scripts/audit-lockfile.mjs [path/to/package-lock.json]
// Exit 1 with an `ECHEC` line per violation: approved direct dependencies and exact versions,
// download origin (official npm registry only). Install scripts are listed for human review.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Direct devDependencies approved by Étienne (phase 01, plan 01-01). Exact versions only.
const APPROVED = {
  svelte: "5.60.2",
  vite: "8.4.1",
  "@sveltejs/vite-plugin-svelte": "7.3.3",
  typescript: "6.0.3",
  "svelte-check": "4.7.9",
  "@tsconfig/svelte": "5.0.9",
  "@types/node": "26.6.11",
  vitest: "5.1.2",
  "@playwright/test": "1.65.2",
};

const REGISTRY = "https://registry.npmjs.org/";

const lockPath = process.argv[2] ?? fileURLToPath(new URL("../package-lock.json", import.meta.url));
const lock = JSON.parse(readFileSync(lockPath, "utf8"));
const packages = lock.packages ?? {};
const failures = [];

const root = packages[""] ?? {};
const declared = Object.keys(root.devDependencies ?? {}).sort();
const approved = Object.keys(APPROVED).sort();
for (const name of declared) {
  if (!(name in APPROVED)) failures.push(`ECHEC devDependency non approuvée : ${name} (version trouvée ${root.devDependencies[name]})`);
}
for (const name of approved) {
  if (!declared.includes(name)) failures.push(`ECHEC devDependency approuvée absente du lockfile : ${name} (attendue ${APPROVED[name]})`);
}
if (Object.keys(root.dependencies ?? {}).length > 0) {
  failures.push(`ECHEC dependencies non vide : ${Object.keys(root.dependencies).join(", ")}`);
}

for (const [name, version] of Object.entries(APPROVED)) {
  const entry = packages[`node_modules/${name}`];
  if (!entry) {
    failures.push(`ECHEC ${name} : entrée absente du lockfile (attendue ${version})`);
  } else if (entry.version !== version) {
    failures.push(`ECHEC ${name} : version ${entry.version} trouvée, ${version} approuvée`);
  }
}

for (const [key, entry] of Object.entries(packages)) {
  if (key === "") continue;
  if (typeof entry.resolved === "string" && !entry.resolved.startsWith(REGISTRY)) {
    failures.push(`ECHEC ${key} : resolved hors du registre officiel (${entry.resolved})`);
  }
}

const installScripts = Object.entries(packages)
  .filter(([key, entry]) => key !== "" && entry.hasInstallScript === true)
  .map(([key, entry]) => `${key.replace(/^.*node_modules\//, "")}@${entry.version}`);

for (const line of failures) console.log(line);
console.log(`Paquets au total (hors racine) : ${Object.keys(packages).length - (packages[""] ? 1 : 0)}`);
console.log("devDependencies directes :");
for (const name of approved) console.log(`  ${name}@${packages[`node_modules/${name}`]?.version ?? "absent"}`);
console.log(`Paquets avec hasInstallScript (${installScripts.length}) : ${installScripts.length ? installScripts.join(", ") : "aucun"}`);

if (failures.length > 0) process.exit(1);
console.log("OK lockfile conforme");
