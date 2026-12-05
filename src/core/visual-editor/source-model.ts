import type {
  AppliedSourceEdit,
  EditResult,
  ProtectedSpan,
  SourceEdit,
  SourceLineEnding,
  SourceModelError,
  SourceRange,
  SourceSnapshot,
  SourceSnapshotInput
} from "../../types/editor";

const LINE_ENDING_PATTERN = /\r\n|\r|\n/g;
const TRAILING_NEWLINE_PATTERN = /(?:\r\n|\r|\n)+$/;

interface IndexedEdit {
  readonly edit: SourceEdit;
  readonly index: number;
}

interface NormalizedEdit extends IndexedEdit {
  readonly replacement: string;
  readonly delta: number;
}

export function createSourceSnapshot(input: SourceSnapshotInput): SourceSnapshot {
  validateSnapshotLocation(input);

  const endings = input.text.match(LINE_ENDING_PATTERN) ?? [];
  const firstEnding = endings[0];
  const eol: SourceLineEnding =
    firstEnding === "\r\n" || firstEnding === "\r" ? firstEnding : "\n";
  const trailingNewline =
    input.text.match(TRAILING_NEWLINE_PATTERN)?.[0] ?? "";

  return {
    filePath: input.filePath,
    text: input.text,
    blockFrom: input.blockFrom,
    blockTo: input.blockTo,
    sourceFrom: input.sourceFrom,
    sourceTo: input.sourceTo,
    eol,
    hasMixedLineEndings: new Set(endings).size > 1,
    trailingNewline
  };
}

export function createProtectedSpan(
  source: string,
  range: SourceRange,
  reason: string
): ProtectedSpan {
  const errors = validateSourceRange(source, range);
  const firstError = errors[0];
  if (firstError) {
    throw new RangeError(firstError.message);
  }

  return {
    range,
    text: source.slice(range.start, range.end),
    reason
  };
}

export function validateSourceRange(
  source: string,
  range: SourceRange
): readonly SourceModelError[] {
  const errors: SourceModelError[] = [];

  if (
    !Number.isInteger(range.start) ||
    !Number.isInteger(range.end) ||
    range.start < 0 ||
    range.end < range.start
  ) {
    errors.push(rangeError("Source range must use integer offsets with 0 <= start <= end."));
    return errors;
  }

  if (range.end > source.length) {
    errors.push({
      code: "range_out_of_bounds",
      message: "Source range extends beyond the end of the source.",
      range
    });
  }

  const positionError = validateOptionalPositions(source, range);
  if (positionError) {
    errors.push(positionError);
  }

  if (splitsCrLf(source, range.start) || splitsCrLf(source, range.end)) {
    errors.push(rangeError("Source range must not split a CRLF line ending."));
  }

  return errors;
}

export function normalizeSourceLineEndings(
  text: string,
  eol: SourceLineEnding
): string {
  return text.replace(LINE_ENDING_PATTERN, eol);
}

/**
 * Applies edits atomically against a snapshot. Invalid input never produces a
 * partially edited candidate: failures return the original source unchanged.
 */
export function applySourceEdits(
  snapshot: SourceSnapshot,
  edits: readonly SourceEdit[],
  protectedSpans: readonly ProtectedSpan[] = []
): EditResult {
  const errors: SourceModelError[] = [];
  const protectedErrors = validateProtectedSpans(snapshot, protectedSpans);
  errors.push(...protectedErrors);

  for (const [index, edit] of edits.entries()) {
    const rangeErrors = validateSourceRange(snapshot.text, edit.range);
    for (const error of rangeErrors) {
      errors.push({ ...error, editIndex: index });
    }
  }

  if (errors.length > 0) {
    return failure(snapshot.text, errors);
  }

  const sorted = edits
    .map((edit, index): IndexedEdit => ({ edit, index }))
    .sort(compareIndexedEdits);

  const overlapError = findOverlapError(sorted);
  if (overlapError) {
    errors.push(overlapError);
  }

  for (const span of protectedSpans) {
    for (const item of sorted) {
      if (editsConflictWithProtectedSpan(item.edit.range, span.range)) {
        errors.push({
          code: "protected_span_modified",
          message: "A protected source span would be modified by an edit.",
          editIndex: item.index,
          range: item.edit.range
        });
      }
    }
  }

  if (errors.length > 0) {
    return failure(snapshot.text, errors);
  }

  const normalized: NormalizedEdit[] = sorted.map((item) => {
    const replacement = normalizeSourceLineEndings(
      item.edit.replacement,
      snapshot.eol
    );
    return {
      ...item,
      replacement,
      delta: replacement.length - (item.edit.range.end - item.edit.range.start)
    };
  });

  let candidateSource = snapshot.text;
  for (const item of [...normalized].reverse()) {
    const range = item.edit.range;
    candidateSource =
      candidateSource.slice(0, range.start) +
      item.replacement +
      candidateSource.slice(range.end);
  }

  const appliedEdits = createAppliedEdits(normalized);
  const protectedComparisonErrors = compareProtectedSpans(
    snapshot.text,
    candidateSource,
    protectedSpans,
    normalized
  );
  if (protectedComparisonErrors.length > 0) {
    return failure(snapshot.text, protectedComparisonErrors);
  }

  return {
    ok: true,
    candidateSource,
    appliedEdits,
    errors: []
  };
}

function validateSnapshotLocation(input: SourceSnapshotInput): void {
  assertNonNegativeInteger(input.blockFrom, "blockFrom");
  assertNonNegativeInteger(input.blockTo, "blockTo");
  assertNonNegativeInteger(input.sourceFrom, "sourceFrom");
  assertNonNegativeInteger(input.sourceTo, "sourceTo");

  if (input.blockFrom > input.blockTo) {
    throw new RangeError("blockFrom must not be greater than blockTo.");
  }
  if (input.sourceFrom < input.blockFrom) {
    throw new RangeError("sourceFrom must not be before blockFrom.");
  }
  if (input.sourceTo > input.blockTo) {
    throw new RangeError("sourceTo must not be after blockTo.");
  }
  if (input.sourceFrom > input.sourceTo) {
    throw new RangeError("sourceFrom must not be greater than sourceTo.");
  }
  if (input.sourceTo - input.sourceFrom !== input.text.length) {
    throw new RangeError("Source text length must match sourceFrom/sourceTo.");
  }
}

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer.`);
  }
}

function validateOptionalPositions(
  source: string,
  range: SourceRange
): SourceModelError | null {
  const startHasPosition =
    range.startLine !== undefined || range.startColumn !== undefined;
  const endHasPosition =
    range.endLine !== undefined || range.endColumn !== undefined;

  if (!startHasPosition && !endHasPosition) {
    return null;
  }

  if (
    (startHasPosition &&
      (!isNonNegativeInteger(range.startLine) ||
        !isNonNegativeInteger(range.startColumn))) ||
    (endHasPosition &&
      (!isNonNegativeInteger(range.endLine) ||
        !isNonNegativeInteger(range.endColumn)))
  ) {
    return rangeError("Line and column values must both be non-negative integers.");
  }

  if (startHasPosition) {
    const position = offsetToLineColumn(source, range.start);
    if (
      position.line !== range.startLine ||
      position.column !== range.startColumn
    ) {
      return rangeError("Start line and column do not match the source offset.");
    }
  }

  if (endHasPosition) {
    const position = offsetToLineColumn(source, range.end);
    if (
      position.line !== range.endLine ||
      position.column !== range.endColumn
    ) {
      return rangeError("End line and column do not match the source offset.");
    }
  }

  return null;
}

function isNonNegativeInteger(value: number | undefined): boolean {
  return value !== undefined && Number.isInteger(value) && value >= 0;
}

function offsetToLineColumn(
  source: string,
  offset: number
): { readonly line: number; readonly column: number } {
  let line = 0;
  let column = 0;

  for (let index = 0; index < offset; index += 1) {
    const codeUnit = source[index];
    if (codeUnit === "\r") {
      if (source[index + 1] === "\n" && index + 1 < offset) {
        index += 1;
      }
      line += 1;
      column = 0;
    } else if (codeUnit === "\n") {
      line += 1;
      column = 0;
    } else {
      column += 1;
    }
  }

  return { line, column };
}

function splitsCrLf(source: string, offset: number): boolean {
  return (
    offset > 0 &&
    offset < source.length &&
    source[offset - 1] === "\r" &&
    source[offset] === "\n"
  );
}

function rangeError(message: string): SourceModelError {
  return {
    code: "invalid_range",
    message
  };
}

function validateProtectedSpans(
  snapshot: SourceSnapshot,
  protectedSpans: readonly ProtectedSpan[]
): readonly SourceModelError[] {
  const errors: SourceModelError[] = [];

  for (const [index, span] of protectedSpans.entries()) {
    const rangeErrors = validateSourceRange(snapshot.text, span.range);
    for (const error of rangeErrors) {
      errors.push({
        code:
          error.code === "invalid_range"
            ? "protected_span_out_of_bounds"
            : error.code,
        message: `Protected span ${index}: ${error.message}`,
        range: span.range
      });
    }

    if (
      rangeErrors.length === 0 &&
      snapshot.text.slice(span.range.start, span.range.end) !== span.text
    ) {
      errors.push({
        code: "protected_span_text_mismatch",
        message: `Protected span ${index} text does not match the snapshot.`,
        range: span.range
      });
    }
  }

  return errors;
}

function compareIndexedEdits(left: IndexedEdit, right: IndexedEdit): number {
  return (
    left.edit.range.start - right.edit.range.start ||
    left.edit.range.end - right.edit.range.end ||
    left.index - right.index
  );
}

function findOverlapError(sorted: readonly IndexedEdit[]): SourceModelError | null {
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (!previous || !current) {
      continue;
    }

    const previousRange = previous.edit.range;
    const currentRange = current.edit.range;
    const samePointInsertions =
      previousRange.start === previousRange.end &&
      currentRange.start === currentRange.end &&
      previousRange.start === currentRange.start;

    if (currentRange.start < previousRange.end || samePointInsertions) {
      return {
        code: "overlapping_edits",
        message: "Source edits overlap or have ambiguous insertion order.",
        editIndex: current.index,
        range: currentRange
      };
    }
  }

  return null;
}

function editsConflictWithProtectedSpan(
  edit: SourceRange,
  protectedRange: SourceRange
): boolean {
  if (edit.start === edit.end) {
    return edit.start >= protectedRange.start && edit.start <= protectedRange.end;
  }

  return edit.start < protectedRange.end && edit.end > protectedRange.start;
}

function createAppliedEdits(
  edits: readonly NormalizedEdit[]
): readonly AppliedSourceEdit[] {
  let delta = 0;
  const applied: AppliedSourceEdit[] = [];

  for (const item of edits) {
    const outputStart = item.edit.range.start + delta;
    const outputEnd = outputStart + item.replacement.length;
    applied.push({
      editIndex: item.index,
      edit: item.edit,
      sourceRange: item.edit.range,
      outputRange: {
        start: outputStart,
        end: outputEnd
      }
    });
    delta += item.delta;
  }

  return applied;
}

function compareProtectedSpans(
  originalSource: string,
  candidateSource: string,
  protectedSpans: readonly ProtectedSpan[],
  edits: readonly NormalizedEdit[]
): readonly SourceModelError[] {
  const errors: SourceModelError[] = [];

  for (const [index, span] of protectedSpans.entries()) {
    let shift = 0;
    for (const edit of edits) {
      if (edit.edit.range.end <= span.range.start) {
        shift += edit.delta;
      }
    }

    const candidateStart = span.range.start + shift;
    const candidateEnd = span.range.end + shift;
    const candidateText = candidateSource.slice(candidateStart, candidateEnd);
    const originalText = originalSource.slice(span.range.start, span.range.end);
    if (candidateText !== originalText || candidateText !== span.text) {
      errors.push({
        code: "protected_span_modified",
        message: `Protected span ${index} changed after applying edits.`,
        range: span.range
      });
    }
  }

  return errors;
}

function failure(
  candidateSource: string,
  errors: readonly SourceModelError[]
): EditResult {
  const firstError = errors[0];
  if (!firstError) {
    return {
      ok: true,
      candidateSource,
      appliedEdits: [],
      errors: []
    };
  }

  return {
    ok: false,
    candidateSource,
    appliedEdits: [],
    errors: [firstError, ...errors.slice(1)]
  };
}
