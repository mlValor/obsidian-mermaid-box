import { JSDOM } from "jsdom";

export async function createMermaidParser() {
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

  return mermaid;
}

export function extractMermaidBlocks(text, options = {}) {
  const trim = options.trim ?? true;
  return Array.from(
    text.matchAll(/```mermaid[ \t]*\r?\n([\s\S]*?)```/gi),
    (match) => (trim ? match[1].trim() : match[1])
  );
}