import type {
  MermaidBlockCommitResult,
  MermaidBlockReadResult,
  MermaidBlockTransactionErrorCode,
  MermaidBlockTransactionPort,
  VisualEditorSaveErrorCode,
  VisualEditorSaveRequest,
  VisualEditorSaveResult
} from "../../types/visual-save";
import type { VisualValidationError } from "../../types/visual-validation";
import { createSourceSnapshot } from "./source-model";
import { validateVisualWorkingSource } from "./validation";

/**
 * Coordinates validation and a single host transaction. The coordinator never
 * mutates or destroys the editing session; callers keep the draft on failure.
 */
export class VisualEditorSaveCoordinator {
  constructor(private readonly transaction: MermaidBlockTransactionPort) {}

  async save(
    request: VisualEditorSaveRequest,
    signal?: AbortSignal
  ): Promise<VisualEditorSaveResult> {
    const cancelled = checkCancellation(request, signal);
    if (cancelled) {
      return cancelled;
    }

    let read: MermaidBlockReadResult;
    try {
      read = await this.transaction.read({
        block: request.block,
        originalSource: request.originalSource,
        expectedRevision: request.expectedRevision
      });
    } catch (error) {
      return failure(
        request,
        "write_failed",
        `Could not read the current Mermaid block: ${errorMessage(error)}`
      );
    }

    if (!read.ok) {
      return failure(
        request,
        toSaveErrorCode(read.code),
        read.message,
        read.currentSource
      );
    }

    let snapshot;
    try {
      snapshot = createSourceSnapshot({
        filePath: read.located.block.filePath,
        text: read.located.source,
        blockFrom: read.located.block.blockFrom,
        blockTo: read.located.block.blockTo,
        sourceFrom: read.located.block.sourceFrom,
        sourceTo: read.located.block.sourceTo
      });
    } catch (error) {
      return failure(
        request,
        "write_failed",
        `The current Mermaid block has invalid source ranges: ${errorMessage(error)}`
      );
    }

    const validation = await validateVisualWorkingSource(
      {
        snapshot,
        candidateSource: request.candidateSource,
        currentSource: read.located.source,
        parseSource: request.parseSource,
        parseMermaid: request.parseMermaid,
        renderMermaid: request.renderMermaid,
        isCurrent: () => !isSessionDestroyed(request)
      },
      signal
    );
    if (!validation.ok) {
      const firstError = validation.errors[0];
      const code: VisualEditorSaveErrorCode =
        firstError?.code === "cancelled"
          ? "cancelled"
          : firstError?.code === "stale_validation" &&
              isSessionDestroyed(request)
            ? "session_destroyed"
            : "validation_failed";
      return failure(
        request,
        code,
        firstError?.message ?? "The candidate Mermaid source is invalid.",
        read.located.source,
        validation.errors
      );
    }

    const destroyed = checkCancellation(request, signal);
    if (destroyed) {
      return destroyed;
    }

    let commit: MermaidBlockCommitResult;
    try {
      commit = await this.transaction.commit({
        block: read.located.block,
        originalSource: request.originalSource,
        candidateSource: request.candidateSource,
        expectedRevision: read.revision
      });
    } catch (error) {
      return failure(
        request,
        "write_failed",
        `The Mermaid block could not be written: ${errorMessage(error)}`
      );
    }

    if (!commit.ok) {
      return failure(
        request,
        toSaveErrorCode(commit.code),
        commit.message,
        commit.currentSource
      );
    }

    return {
      ok: true,
      block: commit.located.block,
      source: commit.located.source,
      revision: commit.revision
    };
  }
}

function checkCancellation(
  request: VisualEditorSaveRequest,
  signal: AbortSignal | undefined
): VisualEditorSaveResult | null {
  if (signal?.aborted) {
    return failure(request, "cancelled", "The visual save request was cancelled.");
  }
  if (isSessionDestroyed(request)) {
    return failure(
      request,
      "session_destroyed",
      "The visual editor session was closed before the save completed."
    );
  }
  return null;
}

function isSessionDestroyed(request: VisualEditorSaveRequest): boolean {
  return request.isSessionDestroyed?.() ?? false;
}

function toSaveErrorCode(
  code: MermaidBlockTransactionErrorCode
): VisualEditorSaveErrorCode {
  return code;
}

function failure(
  request: VisualEditorSaveRequest,
  code: VisualEditorSaveErrorCode,
  message: string,
  currentSource?: string,
  validationErrors?: readonly VisualValidationError[]
): VisualEditorSaveResult {
  return {
    ok: false,
    code,
    message,
    draftSource: request.candidateSource,
    currentSource,
    validationErrors
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}