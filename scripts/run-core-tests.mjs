import { build } from "esbuild";
import { JSDOM } from "jsdom";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
  url: "https://mermaid.test/"
});
for (const name of [
  "window",
  "document",
  "navigator",
  "Element",
  "HTMLElement",
  "SVGElement",
  "Node",
  "DocumentFragment",
  "XMLSerializer",
  "MutationObserver",
  "getComputedStyle",
  "DOMParser"
]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value: name === "window" ? dom.window : dom.window[name]
  });
}

const outputDirectory = await mkdtemp(path.join(os.tmpdir(), "mermaid-box-core-"));
const outfile = path.join(outputDirectory, "core-config-tests.mjs");

try {
  await build({
    entryPoints: ["scripts/core-config-tests.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile,
    logLevel: "silent"
  });

  const testModule = await import(pathToFileURL(outfile).href);
  if (typeof testModule.default !== "function") {
    throw new Error("Core test module did not export a default runner.");
  }
  await testModule.default();
} finally {
  dom.window.close();
  await rm(outputDirectory, { recursive: true, force: true });
}