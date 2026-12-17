import { composeAppearanceCss, composeBasicAppearanceCss } from "./compose-css";
import {
  MAX_ADVANCED_CSS_BYTES,
  MAX_TOTAL_CSS_BYTES,
  sanitizeAppearanceCss
} from "./sanitize-css";
import type {
  BasicAppearanceOverrides,
  CustomCssAdvancedRuntimeState,
  CustomCssFileRuntimeState,
  CustomCssFileStatus
} from "./types";

export interface AppearanceCssFileInput {
  readonly path: string;
  readonly enabled: boolean;
  readonly status: CustomCssFileStatus;
  readonly css: string;
  readonly bytes: number;
  readonly detail?: string;
}

export interface CompiledAppearanceSnapshot {
  readonly css: string;
  readonly bytes: number;
  readonly files: readonly CustomCssFileRuntimeState[];
  readonly advanced: CustomCssAdvancedRuntimeState;
}

export function compileAppearanceState(input: {
  readonly basic: BasicAppearanceOverrides;
  readonly files: readonly AppearanceCssFileInput[];
  readonly advancedCss: string;
}): CompiledAppearanceSnapshot {
  const basicCss = composeBasicAppearanceCss(input.basic);
  const acceptedFileCss: string[] = [];
  const files: CustomCssFileRuntimeState[] = [];

  for (const file of input.files) {
    if (!file.enabled) {
      files.push({
        path: file.path,
        enabled: false,
        status: "disabled"
      });
      continue;
    }
    if (file.status !== "loaded") {
      files.push({
        path: file.path,
        enabled: true,
        status: file.status,
        detail: file.detail
      });
      continue;
    }
    const candidate = composeAppearanceCss({
      basicCss,
      fileCss: [...acceptedFileCss, file.css],
      advancedCss: ""
    });
    if (candidate.bytes > MAX_TOTAL_CSS_BYTES) {
      files.push({
        path: file.path,
        enabled: true,
        status: "total-limit"
      });
      continue;
    }

    acceptedFileCss.push(file.css);
    files.push({
      path: file.path,
      enabled: true,
      status: "loaded"
    });
  }

  const advancedValidation = sanitizeAppearanceCss(
    input.advancedCss,
    MAX_ADVANCED_CSS_BYTES
  );
  let advancedCss = "";
  let advanced: CustomCssAdvancedRuntimeState;
  if (!advancedValidation.ok) {
    advanced = {
      status: advancedValidation.status,
      detail: advancedValidation.detail
    };
  } else if (!advancedValidation.css) {
    advanced = { status: "empty" };
  } else {
    const candidate = composeAppearanceCss({
      basicCss,
      fileCss: acceptedFileCss,
      advancedCss: advancedValidation.css
    });
    if (candidate.bytes > MAX_TOTAL_CSS_BYTES) {
      advanced = { status: "total-limit" };
    } else {
      advancedCss = advancedValidation.css;
      advanced = { status: "loaded" };
    }
  }

  const compiled = composeAppearanceCss({
    basicCss,
    fileCss: acceptedFileCss,
    advancedCss
  });
  return {
    css: compiled.css,
    bytes: compiled.bytes,
    files,
    advanced
  };
}
