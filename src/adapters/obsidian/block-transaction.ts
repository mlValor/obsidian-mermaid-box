import { App, MarkdownView, TFile } from "obsidian";
import type { Editor, WorkspaceLeaf } from "obsidian";
import {
  createMermaidBlockRevision,
  locateMermaidBlock,
  replaceLocatedMermaidBlock
} from "../../core/visual-editor/block-location";
import type {
  LocatedMermaidBlock,
  MermaidBlockCommitRequest,
  MermaidBlockCommitResult,
  MermaidBlockReadRequest,
  MermaidBlockReadResult,
  MermaidBlockTransactionErrorCode,
  MermaidBlockTransactionPort
} from "../../types/visual-save";

export interface ObsidianMermaidBlockTransactionOptions {
  readonly onCommitted?: (located: LocatedMermaidBlock) => void;
}

/**
 * The only layer that touches Obsidian Editor/Vault state. It re-reads the
 * target immediately before writing and verifies the exact resulting document.
 */
export class ObsidianMermaidBlockTransaction
  implements MermaidBlockTransactionPort
{
  constructor(
    private readonly app: App,
    private readonly options: ObsidianMermaidBlockTransactionOptions = {}
  ) {}

  async read(request: MermaidBlockReadRequest): Promise<MermaidBlockReadResult> {
    const target = await this.readTarget(request.block.filePath);
    if (!target.ok) {
      return target;
    }

    const located = locateMermaidBlock(
      target.text,
      request.block,
      request.originalSource
    );
    if (!located.ok) {
      return locateFailure(located);
    }

    const revision = createMermaidBlockRevision(
      located.located.block,
      located.located.source
    );
    if (revision !== request.expectedRevision) {
      return {
        ok: false,
        code: "revision_conflict",
        message: "The Mermaid block changed after the visual editor opened.",
        currentSource: located.located.source
      };
    }

    return {
      ok: true,
      located: located.located,
      revision
    };
  }

  async commit(
    request: MermaidBlockCommitRequest
  ): Promise<MermaidBlockCommitResult> {
    const target = await this.readTarget(request.block.filePath);
    if (!target.ok) {
      return target;
    }

    const located = locateMermaidBlock(
      target.text,
      request.block,
      request.originalSource
    );
    if (!located.ok) {
      return locateFailure(located);
    }

    const revision = createMermaidBlockRevision(
      located.located.block,
      located.located.source
    );
    if (revision !== request.expectedRevision) {
      return {
        ok: false,
        code: "revision_conflict",
        message: "The Mermaid block changed before the save transaction.",
        currentSource: located.located.source
      };
    }

    const replacement = replaceLocatedMermaidBlock(
      target.text,
      located.located,
      request.candidateSource
    );
    if (!replacement.ok) {
      return {
        ok: false,
        code: "write_failed",
        message: replacement.message,
        currentSource: located.located.source
      };
    }

    let documentAfterWrite: string;
    try {
      documentAfterWrite = target.editor
        ? this.commitToEditor(
            target.editor,
            located.located,
            request.candidateSource
          )
        : await this.commitToVault(target.file, request);
    } catch (error) {
      if (error instanceof BlockCommitConflict) {
        return {
          ok: false,
          code: error.code,
          message: error.message,
          currentSource: error.currentSource
        };
      }
      return {
        ok: false,
        code: "write_failed",
        message: `The Mermaid block write failed: ${errorMessage(error)}`,
        currentSource: located.located.source
      };
    }

    if (documentAfterWrite !== replacement.replacement.documentText) {
      return {
        ok: false,
        code: "verification_failed",
        message: "The editor changed more than the target Mermaid block."
      };
    }

    const verified = locateMermaidBlock(
      documentAfterWrite,
      replacement.replacement.located.block,
      request.candidateSource
    );
    if (!verified.ok) {
      return {
        ok: false,
        code: "verification_failed",
        message: verified.message,
        currentSource: verified.currentSource
      };
    }

    const nextRevision = createMermaidBlockRevision(
      verified.located.block,
      verified.located.source
    );
    try {
      this.options.onCommitted?.(verified.located);
    } catch (error) {
      console.error("MermaidBox: post-save refresh callback failed.", error);
    }
    return {
      ok: true,
      located: verified.located,
      revision: nextRevision
    };
  }

  private commitToEditor(
    editor: Editor,
    located: LocatedMermaidBlock,
    candidateSource: string
  ): string {
    const from = editor.offsetToPos(located.block.sourceFrom);
    const to = editor.offsetToPos(located.block.sourceTo);
    editor.transaction(
      {
        changes: [
          {
            from,
            to,
            text: candidateSource
          }
        ]
      },
      "mermaid-box-visual-save"
    );
    return editor.getValue();
  }

  private async commitToVault(
    file: TFile,
    request: MermaidBlockCommitRequest
  ): Promise<string> {
    let expectedDocument = "";
    const result = await this.app.vault.process(file, (currentDocument) => {
      const current = locateMermaidBlock(
        currentDocument,
        request.block,
        request.originalSource
      );
      if (!current.ok) {
        throw new BlockCommitConflict(
          current.code === "source_changed"
            ? "revision_conflict"
            : current.code === "ambiguous_block"
              ? "ambiguous_block"
              : "block_not_found",
          current.message,
          current.currentSource
        );
      }

      const currentRevision = createMermaidBlockRevision(
        current.located.block,
        current.located.source
      );
      if (currentRevision !== request.expectedRevision) {
        throw new BlockCommitConflict(
          "revision_conflict",
          "The Mermaid block changed before the atomic file write.",
          current.located.source
        );
      }

      const replacement = replaceLocatedMermaidBlock(
        currentDocument,
        current.located,
        request.candidateSource
      );
      if (!replacement.ok) {
        throw new BlockCommitConflict(
          "write_failed",
          replacement.message,
          current.located.source
        );
      }

      expectedDocument = replacement.replacement.documentText;
      return expectedDocument;
    });

    if (result !== expectedDocument) {
      throw new BlockCommitConflict(
        "verification_failed",
        "The atomic file write returned a different document than expected."
      );
    }
    return result;
  }

  private async readTarget(
    filePath: string
  ): Promise<
    | {
        readonly ok: true;
        readonly file: TFile;
        readonly editor: Editor | null;
        readonly text: string;
      }
    | {
        readonly ok: false;
        readonly code: MermaidBlockTransactionErrorCode;
        readonly message: string;
      }
  > {
    if (!filePath) {
      return {
        ok: false,
        code: "file_not_found",
        message: "The Mermaid block has no file path."
      };
    }

    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile)) {
      return {
        ok: false,
        code: "file_not_found",
        message: `The note no longer exists: ${filePath}`
      };
    }

    const leaf = this.findMarkdownLeaf(filePath);
    const view = leaf?.view;
    if (view instanceof MarkdownView) {
      return {
        ok: true,
        file,
        editor: view.editor,
        text: view.editor.getValue()
      };
    }

    return {
      ok: true,
      file,
      editor: null,
      text: await this.app.vault.read(file)
    };
  }

  private findMarkdownLeaf(filePath: string): WorkspaceLeaf | null {
    let matching: WorkspaceLeaf | null = null;
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (matching) {
        return;
      }
      if (leaf.view instanceof MarkdownView && leaf.view.file?.path === filePath) {
        matching = leaf;
      }
    });
    return matching;
  }
}

class BlockCommitConflict extends Error {
  constructor(
    readonly code: MermaidBlockTransactionErrorCode,
    message: string,
    readonly currentSource?: string
  ) {
    super(message);
    this.name = "BlockCommitConflict";
  }
}

function locateFailure(
  failure:
    | {
        readonly ok: false;
        readonly code:
          | "invalid_location"
          | "block_not_found"
          | "ambiguous_block"
          | "invalid_block"
          | "source_changed";
        readonly message: string;
        readonly currentSource?: string;
      }
): MermaidBlockReadResult {
  return {
    ok: false,
    code:
      failure.code === "source_changed"
        ? "revision_conflict"
        : failure.code === "ambiguous_block"
          ? "ambiguous_block"
          : "block_not_found",
    message: failure.message,
    currentSource: failure.currentSource
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}