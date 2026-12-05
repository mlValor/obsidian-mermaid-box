import type {
  AppliedSourceEdit,
  ProtectedSpan,
  SourceEdit,
  SourceModelError,
  SourceSnapshot
} from "./editor";
import type { FlowchartParseResult } from "./visual-operations";

export type VisualValidationStage =
  | "revision"
  | "source_edit"
  | "candidate"
  | "structure"
  | "metadata"
  | "mermaid_parse"
  | "mermaid_render";

export type VisualValidationErrorCode =
  | "cancelled"
  | "stale_validation"
  | "revision_conflict"
  | "source_edit_failed"
  | "empty_candidate"
  | "candidate_parse_failed"
  | "candidate_not_editable"
  | "protected_span_changed"
  | "structure_invalid"
  | "forbidden_metadata"
  | "mermaid_parse_failed"
  | "mermaid_type_mismatch"
  | "mermaid_render_failed";

export interface VisualValidationError {
  readonly code: VisualValidationErrorCode;
  readonly stage: VisualValidationStage;
  readonly message: string;
  readonly sourceErrors?: readonly SourceModelError[];
  readonly technicalMessage?: string;
}

export interface MermaidSyntaxValidationResult {
  readonly diagramType: string;
}

export interface MermaidRenderValidationResult {
  readonly svg: string;
}

export type MermaidSyntaxValidator = (
  source: string
) => Promise<MermaidSyntaxValidationResult | false>;

export type MermaidRenderValidator = (
  source: string
) => Promise<MermaidRenderValidationResult>;

export interface VisualCandidateValidationInput {
  readonly snapshot: SourceSnapshot;
  readonly edits: readonly SourceEdit[];
  readonly protectedSpans?: readonly ProtectedSpan[];
  readonly currentSource?: string;
  readonly parseSource: (source: string) => FlowchartParseResult;
  readonly parseMermaid: MermaidSyntaxValidator;
  readonly renderMermaid: MermaidRenderValidator;
  readonly isCurrent?: () => boolean;
}

export interface VisualWorkingSourceValidationInput {
  readonly snapshot: SourceSnapshot;
  readonly candidateSource: string;
  readonly protectedSpans?: readonly ProtectedSpan[];
  readonly currentSource?: string;
  readonly parseSource: (source: string) => FlowchartParseResult;
  readonly parseMermaid: MermaidSyntaxValidator;
  readonly renderMermaid: MermaidRenderValidator;
  readonly isCurrent?: () => boolean;
}
export interface VisualValidationSuccess {
  readonly ok: true;
  readonly candidateSource: string;
  readonly appliedEdits: readonly AppliedSourceEdit[];
  readonly parsed: FlowchartParseResult;
  readonly mermaidDiagramType: string;
  readonly renderedSvg: string;
}

export interface VisualValidationFailure {
  readonly ok: false;
  readonly candidateSource: string;
  readonly appliedEdits: readonly [];
  readonly errors: readonly [VisualValidationError, ...VisualValidationError[]];
}

export type VisualValidationResult =
  | VisualValidationSuccess
  | VisualValidationFailure;
