import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
  url: "https://mermaid.test/"
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true
});
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.SVGElement = dom.window.SVGElement;
globalThis.Node = dom.window.Node;
for (const name of [
  "DocumentFragment",
  "XMLSerializer",
  "MutationObserver",
  "getComputedStyle",
  "DOMParser"
]) {
  globalThis[name] = dom.window[name];
}

const { default: mermaid } = await import("mermaid");
mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  suppressErrorRendering: true
});

const root = path.resolve("test-vault");
const files = (await readdir(root))
  .filter((name) => name.toLowerCase().endsWith(".md"))
  .sort();
let failures = 0;
let total = 0;

for (const file of files) {
  const text = await readFile(path.join(root, file), "utf8");
  const blocks = Array.from(
    text.matchAll(/```mermaid\s*\r?\n([\s\S]*?)```/g),
    (match) => match[1].trim()
  );

  for (const [index, source] of blocks.entries()) {
    total += 1;
    try {
      await mermaid.parse(source);
      console.log(`PASS ${file} #${index + 1}`);
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${file} #${index + 1}`);
      console.error(error instanceof Error ? error.message : error);
    }
  }
}

console.log(`\n${total - failures}/${total} Mermaid blocks parsed successfully.`);
if (failures > 0) {
  process.exit(1);
}
