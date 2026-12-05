import mermaid, { type MermaidConfig } from "mermaid";
import type {
  MermaidRenderValidator,
  MermaidSyntaxValidationResult,
  MermaidSyntaxValidator
} from "../../types/visual-validation";

export interface MermaidRenderResult {
  svg: string;
  bindFunctions?: (element: HTMLElement) => void;
}

let mermaidQueue: Promise<void> = Promise.resolve();
let renderCounter = 0;

export function renderMermaidSvg(
  source: string,
  config: MermaidConfig
): Promise<MermaidRenderResult> {
  return enqueueMermaidTask(async () => {
    mermaid.initialize(config);
    const result = await mermaid.render(nextRenderId(), source.trim());
    return {
      svg: result.svg,
      bindFunctions: result.bindFunctions
    };
  });
}

export function parseMermaidSource(
  source: string
): Promise<MermaidSyntaxValidationResult | false> {
  return enqueueMermaidTask(async () => {
    const result = await mermaid.parse(source.trim(), {
      suppressErrors: true
    });
    return result === false
      ? false
      : { diagramType: result.diagramType };
  });
}

export function createMermaidValidationCallbacks(
  config: MermaidConfig
): {
  readonly parse: MermaidSyntaxValidator;
  readonly render: MermaidRenderValidator;
} {
  return {
    parse: parseMermaidSource,
    render: async (source) => {
      const result = await renderMermaidSvg(source, config);
      return { svg: result.svg };
    }
  };
}

function enqueueMermaidTask<T>(task: () => Promise<T>): Promise<T> {
  const next = mermaidQueue.then(task, task);
  mermaidQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function nextRenderId(): string {
  return `mermaid-box-${Date.now()}-${renderCounter++}`;
}