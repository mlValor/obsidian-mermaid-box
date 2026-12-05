import { access, readFile } from "node:fs/promises";
import path from "node:path";
import {
  createMermaidParser,
  extractMermaidBlocks
} from "./mermaid-test-environment.mjs";

const root = path.resolve("test-vault");
const requiredFiles = [
  "visual-editor-0.2-baseline-simple.md",
  "visual-editor-0.2-baseline-tall.md",
  "visual-editor-0.2-baseline-comments.md",
  "visual-editor-0.2-baseline-unsupported.md",
  "visual-editor-0.2-baseline-invalid.md",
  "visual-editor-0.2-baseline-manual.md",
  "visual-editor-0.2-baseline-variants.json"
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

for (const file of requiredFiles) {
  await access(path.join(root, file));
}

const mermaid = await createMermaidParser();
const simpleFile = "visual-editor-0.2-baseline-simple.md";
const commentsFile = "visual-editor-0.2-baseline-comments.md";
const tallFile = "visual-editor-0.2-baseline-tall.md";
const unsupportedFile = "visual-editor-0.2-baseline-unsupported.md";
const invalidFile = "visual-editor-0.2-baseline-invalid.md";

const fixtureTexts = new Map();
for (const file of [simpleFile, tallFile, commentsFile, unsupportedFile, invalidFile]) {
  const text = await readFile(path.join(root, file), "utf8");
  fixtureTexts.set(file, text);
  const blocks = extractMermaidBlocks(text);
  assert(blocks.length > 0, `${file} must contain at least one Mermaid block`);

  if (file === invalidFile) {
    assert(
      text.includes("<!-- mermaid-box-test: expected-invalid -->"),
      `${invalidFile} must declare itself as expected-invalid`
    );
    for (const [index, source] of blocks.entries()) {
      let rejected = false;
      try {
        await mermaid.parse(source);
      } catch {
        rejected = true;
      }
      assert(rejected, `${invalidFile} block #${index + 1} should be rejected`);
    }
    continue;
  }

  for (const [index, source] of blocks.entries()) {
    await mermaid.parse(source).catch((error) => {
      throw new Error(
        `${file} block #${index + 1} should parse: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    });
  }
}

const comments = fixtureTexts.get(commentsFile) ?? "";
assert(comments.includes("%%"), "comments fixture must include Mermaid comments");
assert(/\r?\n\s*\r?\n/.test(comments), "comments fixture must include blank lines");

const unsupported = fixtureTexts.get(unsupportedFile) ?? "";
assert(unsupported.includes("subgraph"), "unsupported fixture must include subgraph");
assert(unsupported.includes("classDef"), "unsupported fixture must include classDef");
assert(unsupported.includes("%%{init"), "unsupported fixture must include init");

const variantsPath = path.join(
  root,
  "visual-editor-0.2-baseline-variants.json"
);
const variants = JSON.parse(await readFile(variantsPath, "utf8"));
for (const [name, source] of Object.entries(variants.sources)) {
  assert(typeof source === "string", `variants.sources.${name} must be a string`);
  await mermaid.parse(source);
}
assert(
  variants.sources.crlf.includes("\r\n"),
  "crlf variant must contain CRLF line endings"
);
assert(
  /[ \t]+\r?\n/.test(variants.sources.trailingWhitespace),
  "trailingWhitespace variant must contain trailing spaces"
);

console.log(
  `PASS visual editor 0.2 baseline: ${requiredFiles.length} fixtures, ` +
    `${Object.keys(variants.sources).length} source variants`
);