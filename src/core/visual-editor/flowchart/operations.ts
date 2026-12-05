import type {
  SourceEdit,
  SourceRange
} from "../../../types/editor";
import type {
  FlowchartEdgeKind,
  FlowchartNode,
  FlowchartNodeShape,
  FlowchartOperationFailure,
  FlowchartOperationResult,
  FlowchartParseResult
} from "../../../types/visual-operations";

const EDGE_TOKENS: Record<FlowchartEdgeKind, string> = {
  arrow: "-->",
  line: "---",
  "dotted-arrow": "-.->",
  "thick-arrow": "==>"
};

const NODE_ID_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.]*$/;

export function editFlowchartNodeLabel(
  parsed: FlowchartParseResult,
  nodeId: string,
  label: string,
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  if (!isSafeLabel(label)) {
    return failure("invalid_label", "Node labels cannot contain line breaks or null characters.");
  }
  const node = parsed.nodes.find((item) => item.id === nodeId);
  if (!node) {
    return failure("node_not_found", `Node ${nodeId} was not found in the parsed flowchart.`);
  }
  if (node.declarations.length > 1) {
    return failure(
      "ambiguous_node_declaration",
      `Node ${nodeId} has multiple explicit declarations and cannot be edited safely.`
    );
  }

  const declaration = node.declarations[0];
  const edit = declaration
    ? createEdit(
        declaration.labelRange,
        quoteLabel(label),
        operationId
      )
    : createImplicitNodeDeclarationEdit(node, label, operationId);
  return {
    ok: true,
    edits: [edit],
    description: `Update node ${nodeId} label`
  };
}

export function editFlowchartEdgeLabel(
  parsed: FlowchartParseResult,
  edgeIndex: number,
  label: string,
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  if (!isSafeLabel(label)) {
    return failure("invalid_label", "Edge labels cannot contain line breaks or null characters.");
  }
  const edge = parsed.edges[edgeIndex];
  if (!edge) {
    return failure("edge_not_found", `Edge index ${edgeIndex} was not found in the parsed flowchart.`);
  }

  if (!label) {
    if (!edge.labelRange) {
      return {
        ok: true,
        edits: [],
        description: `Clear edge ${edgeIndex} label`
      };
    }
    return {
      ok: true,
      edits: [
        createEdit(
          edge.connectorRange,
          EDGE_TOKENS[edge.kind],
          operationId
        )
      ],
      description: `Clear edge ${edgeIndex} label`
    };
  }

  if (edge.labelRange) {
    return {
      ok: true,
      edits: [
        createEdit(edge.labelRange, quoteLabel(label), operationId)
      ],
      description: `Update edge ${edgeIndex} label`
    };
  }

  return {
    ok: true,
    edits: [
      createInsertion(
        edge.connectorRange.end,
        `|${quoteLabel(label)}|`,
        operationId
      )
    ],
    description: `Add edge ${edgeIndex} label`
  };
}

export function changeFlowchartEdgeKind(
  parsed: FlowchartParseResult,
  edgeIndex: number,
  kind: FlowchartEdgeKind,
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  const edge = parsed.edges[edgeIndex];
  if (!edge) {
    return failure("edge_not_found", `Edge index ${edgeIndex} was not found in the parsed flowchart.`);
  }
  if (edge.kind === kind && !edge.labelRange) {
    return {
      ok: true,
      edits: [],
      description: `Keep edge ${edgeIndex} connector`
    };
  }

  const replacement = edge.labelRange
    ? `${EDGE_TOKENS[kind]}|${quoteLabel(edge.label)}|`
    : EDGE_TOKENS[kind];
  return {
    ok: true,
    edits: [createEdit(edge.connectorRange, replacement, operationId)],
    description: `Change edge ${edgeIndex} connector to ${kind}`
  };
}

export function deleteFlowchartEdge(
  parsed: FlowchartParseResult,
  edgeIndex: number,
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  const edge = parsed.edges[edgeIndex];
  if (!edge) {
    return failure("edge_not_found", `Edge index ${edgeIndex} was not found in the parsed flowchart.`);
  }
  return {
    ok: true,
    edits: [deleteLineEdit(parsed.source, edge.statementRange, operationId)],
    description: `Delete edge ${edge.fromId} -> ${edge.toId}`,
    affectedEdgeCount: 1
  };
}

export function deleteFlowchartNode(
  parsed: FlowchartParseResult,
  nodeId: string,
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  const node = parsed.nodes.find((item) => item.id === nodeId);
  if (!node) {
    return failure("node_not_found", `Node ${nodeId} was not found in the parsed flowchart.`);
  }

  const statementRanges: SourceRange[] = [
    ...node.declarations.map((declaration) => declaration.statementRange),
    ...node.references.map((reference) => reference.statementRange)
  ];
  const affectedEdges = parsed.edges.filter(
    (edge) => edge.fromId === nodeId || edge.toId === nodeId
  );
  for (const edge of affectedEdges) {
    statementRanges.push(edge.statementRange);
  }

  const uniqueRanges = deduplicateRanges(statementRanges);
  return {
    ok: true,
    edits: uniqueRanges.map((range) =>
      deleteLineEdit(parsed.source, range, operationId)
    ),
    description: `Delete node ${nodeId} and ${affectedEdges.length} connected edge(s)`,
    affectedNodeCount: 1,
    affectedEdgeCount: affectedEdges.length
  };
}

export function addFlowchartNode(
  parsed: FlowchartParseResult,
  input: {
    readonly label: string;
    readonly shape: FlowchartNodeShape;
    readonly nodeId?: string;
  },
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  if (!isSafeLabel(input.label)) {
    return failure("invalid_label", "Node labels cannot contain line breaks or null characters.");
  }
  const nodeId = input.nodeId ?? nextNodeId(parsed);
  if (!NODE_ID_PATTERN.test(nodeId)) {
    return failure(
      "invalid_node_id",
      "Node IDs must start with a letter, number, or underscore and contain only letters, numbers, underscores, or dots."
    );
  }
  if (parsed.nodes.some((node) => node.id === nodeId)) {
    return failure("duplicate_node_id", `Node ${nodeId} already exists.`);
  }
  const insertion = insertionPoint(parsed);
  if (insertion === null) {
    return failure("unsafe_insertion_point", "No safe insertion point was found after the last editable statement.");
  }
  return {
    ok: true,
    edits: [
      createInsertion(
        insertion,
        `${detectEol(parsed.source)}${renderNode(nodeId, input.label, input.shape)}`,
        operationId
      )
    ],
    description: `Add node ${nodeId}`,
    createdNodeId: nodeId
  };
}

export function addFlowchartEdge(
  parsed: FlowchartParseResult,
  input: {
    readonly fromId: string;
    readonly toId: string;
    readonly kind: FlowchartEdgeKind;
    readonly label?: string;
  },
  operationId?: string
): FlowchartOperationResult {
  const editableFailure = requireEditable(parsed);
  if (editableFailure) {
    return editableFailure;
  }
  if (!parsed.nodes.some((node) => node.id === input.fromId)) {
    return failure("node_not_found", `Source node ${input.fromId} was not found.`);
  }
  if (!parsed.nodes.some((node) => node.id === input.toId)) {
    return failure("node_not_found", `Target node ${input.toId} was not found.`);
  }
  const label = input.label ?? "";
  if (!isSafeLabel(label)) {
    return failure("invalid_label", "Edge labels cannot contain line breaks or null characters.");
  }
  const insertion = insertionPoint(parsed);
  if (insertion === null) {
    return failure("unsafe_insertion_point", "No safe insertion point was found after the last editable statement.");
  }
  const connector = `${EDGE_TOKENS[input.kind]}${label ? `|${quoteLabel(label)}|` : ""}`;
  return {
    ok: true,
    edits: [
      createInsertion(
        insertion,
        `${detectEol(parsed.source)}${input.fromId} ${connector} ${input.toId}`,
        operationId
      )
    ],
    description: `Add edge ${input.fromId} -> ${input.toId}`
  };
}

function requireEditable(
  parsed: FlowchartParseResult
): FlowchartOperationFailure | null {
  if (parsed.compatibility === "full") {
    return null;
  }
  return failure(
    "diagram_not_editable",
    "Only a full flowchart whitelist match can be edited structurally."
  );
}

function createImplicitNodeDeclarationEdit(
  node: FlowchartNode,
  label: string,
  operationId?: string
): SourceEdit {
  const firstReference = node.references[0];
  if (!firstReference) {
    throw new Error(`Implicit node ${node.id} has no reference to decorate.`);
  }
  return createInsertion(
    firstReference.idRange.end,
    `[${quoteLabel(label)}]`,
    operationId
  );
}

function renderNode(
  nodeId: string,
  label: string,
  shape: FlowchartNodeShape
): string {
  const quoted = quoteLabel(label);
  switch (shape) {
    case "rectangle":
      return `${nodeId}[${quoted}]`;
    case "rounded":
      return `${nodeId}(${quoted})`;
    case "stadium":
      return `${nodeId}([${quoted}])`;
    case "diamond":
      return `${nodeId}{${quoted}}`;
    default:
      throw new Error("Unsupported flowchart node shape.");
  }
}

function nextNodeId(parsed: FlowchartParseResult): string {
  const existing = new Set(parsed.nodes.map((node) => node.id));
  let index = 1;
  while (existing.has(`node${index}`)) {
    index += 1;
  }
  return `node${index}`;
}

function insertionPoint(parsed: FlowchartParseResult): number | null {
  const ranges: SourceRange[] = [];
  if (parsed.header) {
    ranges.push(parsed.header.range);
  }
  for (const edge of parsed.edges) {
    ranges.push(edge.statementRange);
  }
  for (const node of parsed.nodes) {
    for (const reference of node.references) {
      ranges.push(reference.statementRange);
    }
    for (const declaration of node.declarations) {
      ranges.push(declaration.statementRange);
    }
  }
  if (ranges.length === 0) {
    return null;
  }
  const lastEnd = Math.max(...ranges.map((range) => range.end));
  const point = findLineEnd(parsed.source, lastEnd);
  if (isInsideProtectedSpan(point, parsed)) {
    return null;
  }
  return point;
}

function deleteLineEdit(
  source: string,
  statementRange: SourceRange,
  operationId?: string
): SourceEdit {
  const start = findLineStart(source, statementRange.start);
  const end = findLineEndIncludingEol(source, statementRange.end);
  return {
    range: { start, end },
    replacement: "",
    origin: "visual-editor",
    operationId
  };
}

function createEdit(
  range: SourceRange,
  replacement: string,
  operationId?: string
): SourceEdit {
  return {
    range: { start: range.start, end: range.end },
    replacement,
    origin: "visual-editor",
    operationId
  };
}

function createInsertion(
  offset: number,
  replacement: string,
  operationId?: string
): SourceEdit {
  return {
    range: { start: offset, end: offset },
    replacement,
    origin: "visual-editor",
    operationId
  };
}

function findLineStart(source: string, offset: number): number {
  let index = Math.min(Math.max(0, offset), source.length);
  while (index > 0 && !/[\r\n]/.test(source.charAt(index - 1))) {
    index -= 1;
  }
  return index;
}

function findLineEnd(source: string, offset: number): number {
  let index = Math.min(Math.max(0, offset), source.length);
  while (index < source.length && !/[\r\n]/.test(source.charAt(index))) {
    index += 1;
  }
  return index;
}

function findLineEndIncludingEol(source: string, offset: number): number {
  let index = findLineEnd(source, offset);
  const carriageReturn = String.fromCharCode(13);
  const lineFeed = String.fromCharCode(10);
  if (
    source.charAt(index) === carriageReturn &&
    source.charAt(index + 1) === lineFeed
  ) {
    return index + 2;
  }
  if (
    source.charAt(index) === carriageReturn ||
    source.charAt(index) === lineFeed
  ) {
    return index + 1;
  }
  return index;
}

function isInsideProtectedSpan(
  offset: number,
  parsed: FlowchartParseResult
): boolean {
  return parsed.protectedSpans.some(
    (span) => offset > span.range.start && offset < span.range.end
  );
}

function deduplicateRanges(ranges: readonly SourceRange[]): SourceRange[] {
  const seen = new Set<string>();
  const result: SourceRange[] = [];
  for (const range of ranges) {
    const key = `${range.start}:${range.end}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(range);
  }
  return result.sort((left, right) => left.start - right.start);
}

function detectEol(source: string): string {
  const match = /\r\n|\r|\n/.exec(source);
  return match?.[0] ?? "\n";
}

function isSafeLabel(label: string): boolean {
  return !/[\r\n\u0000]/.test(label);
}

function quoteLabel(label: string): string {
  return `"${label.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function failure(
  code: FlowchartOperationFailure["code"],
  message: string
): FlowchartOperationFailure {
  return { ok: false, code, message };
}
