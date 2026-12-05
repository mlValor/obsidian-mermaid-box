export type SourceLineEnding = "\n" | "\r\n" | "\r";

/**
 * Offsets use UTF-16 code units, matching Obsidian Editor and CodeMirror
 * positions. `end` is exclusive. Line and column values are zero-based when
 * supplied.
 */
export interface SourceRange {
  readonly start: number;
  readonly end: number;
  readonly startLine?: number;
  readonly startColumn?: number;
  readonly endLine?: number;
  readonly endColumn?: number;
}

export interface MermaidBlockLocation {
  readonly filePath: string;
  readonly blockFrom: number;
  readonly blockTo: number;
  readonly sourceFrom: number;
  readonly sourceTo: number;
  /** 0-based line range used when character offsets are unavailable. */
  readonly lineStart?: number;
  readonly lineEnd?: number;
}
export interface SourceSnapshotInput {
  readonly filePath: string;
  readonly text: string;
  readonly blockFrom: number;
  readonly blockTo: number;
  readonly sourceFrom: number;
  readonly sourceTo: number;
}

export interface SourceSnapshot {
  readonly filePath: string;
  readonly text: string;
  readonly blockFrom: number;
  readonly blockTo: number;
  readonly sourceFrom: number;
  readonly sourceTo: number;
  readonly eol: SourceLineEnding;
  readonly hasMixedLineEndings: boolean;
  readonly trailingNewline: string;
}

export type SourceEditOrigin = "visual-editor" | "session" | "system";

export interface SourceEdit {
  readonly range: SourceRange;
  readonly replacement: string;
  readonly origin: SourceEditOrigin;
  readonly operationId?: string;
}

export interface ProtectedSpan {
  readonly range: SourceRange;
  readonly text: string;
  readonly reason: string;
}

export type SourceModelErrorCode =
  | "invalid_range"
  | "range_out_of_bounds"
  | "overlapping_edits"
  | "protected_span_out_of_bounds"
  | "protected_span_text_mismatch"
  | "protected_span_modified";

export interface SourceModelError {
  readonly code: SourceModelErrorCode;
  readonly message: string;
  readonly editIndex?: number;
  readonly range?: SourceRange;
}

export interface AppliedSourceEdit {
  readonly editIndex: number;
  readonly edit: SourceEdit;
  readonly sourceRange: SourceRange;
  readonly outputRange: SourceRange;
}

export type EditResult =
  | {
      readonly ok: true;
      readonly candidateSource: string;
      readonly appliedEdits: readonly AppliedSourceEdit[];
      readonly errors: readonly [];
    }
  | {
      readonly ok: false;
      readonly candidateSource: string;
      readonly appliedEdits: readonly [];
      readonly errors: readonly [SourceModelError, ...SourceModelError[]];
    };
