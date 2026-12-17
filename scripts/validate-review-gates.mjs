import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const fail = (message) => {
  throw new Error(`Review gate failed: ${message}`);
};

const styles = readFileSync("styles.css", "utf8");
const forbiddenCss = [
  [/!important/g, "do not use !important"],
  [/clip-path/g, "do not use clip-path"],
  [/\b(?:ui-monospace|SFMono-Regular)\b/g, "do not use extended system fonts"]
];
for (const [pattern, message] of forbiddenCss) {
  if (pattern.test(styles)) {
    fail(`styles.css: ${message}.`);
  }
}

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
if (
  packageJson.dependencies?.["builtin-modules"] ||
  packageJson.devDependencies?.["builtin-modules"]
) {
  fail("package.json: replace builtin-modules with node:module.");
}

const mainSource = readFileSync("main.ts", "utf8");
if (mainSource.includes('createEl("h2"')) {
  fail("main.ts: use Setting.setHeading() instead of a raw h2.");
}

const sourceRoots = ["main.ts", "src", "dev"];
const sourceFiles = [];
const walk = (path) => {
  const stats = statSync(path);
  if (stats.isDirectory()) {
    for (const entry of readdirSync(path)) {
      walk(join(path, entry));
    }
    return;
  }
  if (path.endsWith(".ts")) {
    sourceFiles.push(path);
  }
};
for (const root of sourceRoots) {
  walk(root);
}

for (const file of sourceFiles) {
  const source = readFileSync(file, "utf8");
  if (source.includes("document.execCommand")) {
    fail(`${file}: do not use document.execCommand.`);
  }
  if (/\beval\s*\(/.test(source) || /\bnew\s+Function\s*\(/.test(source)) {
    fail(`${file}: do not evaluate generated code.`);
  }
}

const appearanceSources = sourceFiles.filter(
  (file) =>
    file.includes("appearance") &&
    (file.startsWith("src") || file.startsWith("main.ts"))
);
for (const file of appearanceSources) {
  const source = readFileSync(file, "utf8");
  if (source.includes("style.innerHTML")) {
    fail(`${file}: custom CSS must use style.textContent.`);
  }
  if (/\bfetch\s*\(|XMLHttpRequest/.test(source)) {
    fail(`${file}: custom appearance must not add network requests.`);
  }
}
const appearanceStylePath = "src/ui/appearance/appearance-style.ts";
if (
  !readFileSync(appearanceStylePath, "utf8").includes(
    "element.textContent = css"
  )
) {
  fail(`${appearanceStylePath}: custom CSS must be assigned via textContent.`);
}

const releaseWorkflow = readFileSync(
  ".github/workflows/release.yml",
  "utf8"
);
if (!releaseWorkflow.includes('--title "Mermaid Box $RELEASE_TAG"')) {
  fail("release workflow must include the complete version in the title.");
}

console.log("PASS Obsidian review gates");
