import type { MermaidBlockLocation } from "./editor";
import type { FlowchartParseResult } from "./visual-operations";
import type {
  MermaidRenderValidator,
  MermaidSyntaxValidator,
  VisualValidationError
} from "./visual-validation";

export type MermaidBlockLocateErrorCode =
  | "invalid_location"
  | "block_not_found"
  | "ambiguous_block"
  | "invalid_block"
  | "source_changed";

export interface LocatedMermaidBlock {
  readonly block: MermaidBlockLocation;
  readonly source: string;
}

export type MermaidBlockLocateResult =
  | {
      readonly ok: true;
      readonly located: LocatedMermaidBlock;
    }
  | {
      readonly ok: false;
      readonly code: MermaidBlockLocateErrorCode;
      readonly message: string;
      readonly currentSource?: string;
    };

export interface MermaidBlockReplacement {
  readonly documentText: string;
  readonly located: LocatedMermaidBlock;
}

export type MermaidBlockReplacementResult =
  | {
      readonly ok: true;
      readonly replacement: MermaidBlockReplacement;
    }
  | {
      readonly ok: false;
      readonly code: "invalid_block";
      readonly message: string;
    };

export type MermaidBlockTransactionErrorCode =
  | "file_not_found"
  | "block_not_found"
  | "ambiguous_block"
  | "revision_conflict"
  | "write_failed"
  | "verification_failed";

export interface MermaidBlockReadRequest {
  readonly block: MermaidBlockLocation;
  readonly originalSource: string;
  readonly expectedRevision: string;
}

export type MermaidBlockReadResult =
  | {
      readonly ok: true;
      readonly located: LocatedMermaidBlock;
      readonly revision: string;
    }
  | {
      readonly ok: false;
      readonly code: MermaidBlockTransactionErrorCode;
      readonly message: string;
      readonly currentSource?: string;
    };

export interface MermaidBlockCommitRequest {
  readonly block: MermaidBlockLocation;
  readonly originalSource: string;
  readonly candidateSource: string;
  readonly expectedRevision: string;
}

export type MermaidBlockCommitResult =
  | {
      readonly ok: true;
      readonly located: LocatedMermaidBlock;
      readonly revision: string;
    }
  | {
      readonly ok: false;
      readonly code: MermaidBlockTransactionErrorCode;
      readonly message: string;
      readonly currentSource?: string;
    };

export interface MermaidBlockTransactionPort {
  read(request: MermaidBlockReadRequest): Promise<MermaidBlockReadResult>;
  commit(request: MermaidBlockCommitRequest): Promise<MermaidBlockCommitResult>;
}

export interface SaveMermaidBlockRequest {
  readonly block: MermaidBlockLocation;
  readonly originalSource: string;
  readonly candidateSource: string;
  readonly expectedRevision: string;
  /**
   * The caller owns the editing session. The save coordinator checks this
   * callback before analysis, before commit, and after asynchronous validation.
   */
  readonly isSessionDestroyed?: () => boolean;
}

export interface VisualEditorSaveRequest extends SaveMermaidBlockRequest {
  readonly parseSource: (source: string) => FlowchartParseResult;
  readonly parseMermaid: MermaidSyntaxValidator;
  readonly renderMermaid: MermaidRenderValidator;
}

export type VisualEditorSaveErrorCode =
  | "cancelled"
  | "session_destroyed"
  | "file_not_found"
  | "block_not_found"
  | "ambiguous_block"
  | "revision_conflict"
  | "validation_failed"
  | "write_failed"
  | "verification_failed";

export type VisualEditorSaveResult =
  | {
      readonly ok: true;
      readonly block: MermaidBlockLocation;
      readonly source: string;
      readonly revision: string;
    }
  | {
      readonly ok: false;
      readonly code: VisualEditorSaveErrorCode;
      readonly message: string;
      readonly draftSource: string;
      readonly currentSource?: string;
      readonly validationErrors?: readonly VisualValidationError[];
    };