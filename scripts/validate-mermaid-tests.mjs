import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  createMermaidParser,
  extractMermaidBlocks
} from "./mermaid-test-environment.mjs";

const mermaid = await createMermaidParser();
const root = path.resolve("test-vault");
const files = (await readdir(root))
  .filter((name) => name.toLowerCase().endsWith(".md"))
  .sort();

let validPassed = 0;
let validTotal = 0;
let invalidRejected = 0;
let invalidTotal = 0;
let unexpectedPasses = 0;
let unexpectedFailures = 0;

for (const file of files) {
  const text = await readFile(path.join(root, file), "utf8");
  const expectedInvalid = text.includes(
    "<!-- mermaid-box-test: expected-invalid -->"
  );
  const blocks = extractMermaidBlocks(text);

  for (const [index, source] of blocks.entries()) {
    if (expectedInvalid) {
      invalidTotal += 1;
      try {
        await mermaid.parse(source);
        unexpectedPasses += 1;
        console.error(`FAIL ${file} #${index + 1}: expected invalid block parsed`);
      } catch {
        invalidRejected += 1;
        console.log(`EXPECTED FAIL ${file} #${index + 1}`);
      }
      continue;
    }

    validTotal += 1;
    try {
      await mermaid.parse(source);
      validPassed += 1;
      console.log(`PASS ${file} #${index + 1}`);
    } catch (error) {
      unexpectedFailures += 1;
      console.error(`FAIL ${file} #${index + 1}`);
      console.error(error instanceof Error ? error.message : error);
    }
  }
}

console.log(
  `\n${validPassed}/${validTotal} valid Mermaid blocks parsed; ` +
    `${invalidRejected}/${invalidTotal} invalid Mermaid blocks rejected as expected.`
);

if (unexpectedPasses > 0 || unexpectedFailures > 0) {
  process.exit(1);
}