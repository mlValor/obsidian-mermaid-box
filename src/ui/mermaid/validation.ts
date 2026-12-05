import type { MermaidConfig } from "mermaid";
import { createMermaidValidationCallbacks } from "../../core/renderer";
import type {
  MermaidRenderValidator,
  MermaidSyntaxValidator
} from "../../types/visual-validation";
import { parseMermaidSvg } from "./svg";

/**
 * Adds a detached SVG parse to the official renderer result so validation
 * fails before malformed markup can reach a viewer or editor overlay.
 */
export function createBrowserMermaidValidationCallbacks(
  config: MermaidConfig
): {
  readonly parse: MermaidSyntaxValidator;
  readonly render: MermaidRenderValidator;
} {
  const callbacks = createMermaidValidationCallbacks(config);
  return {
    parse: callbacks.parse,
    render: async (source) => {
      const result = await callbacks.render(source);
      parseMermaidSvg(result.svg);
      return result;
    }
  };
}