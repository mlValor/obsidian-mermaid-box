import type { ProtectedSpan, SourceRange } from "../../../types/editor";
import type {
  DiagramCompatibility,
  DiagramParseReason,
  FlowchartDirection,
  FlowchartEdge,
  FlowchartEdgeKind,
  FlowchartHeader,
  FlowchartNode,
  FlowchartNodeDeclaration,
  FlowchartNodeReference,
  FlowchartNodeShape,
  FlowchartParseResult,
  FlowchartTrivia
} from "../../../types/visual-operations";
import { createProtectedSpan } from "../source-model";

const FLOWCHART_HEADER_PATTERN =
  /^(flowchart|graph)[ \t]+(TB|TD|BT|LR|RL)(?:[ \t]*;)?[ \t]*$/;
const FLOWCHART_PREFIX_PATTERN = /^(?:flowchart|graph)\b/;
const NON_FLOWCHART_HEADER_PATTERN =
  /^(?:sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|gantt|pie|quadrantChart|requirementDiagram|gitGraph|mindmap|timeline|zenuml|sankey-beta|xychart-beta|block-beta|packet-beta|architecture-beta|kanban|radar-beta|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|flowchart-elk)\b/;
const SUBGRAPH_PATTERN = /^subgraph(?:\s|$)/;
const END_PATTERN = /^end(?:[ \t]*;)?$/;
const NODE_ID_START_PATTERN = /[A-Za-z0-9_]/;
const NODE_ID_PART_PATTERN = /[A-Za-z0-9_.]/;
const WHITESPACE_PATTERN = /\s/;

const SUPPORTED_CONNECTORS: readonly {
  readonly token: string;
  readonly kind: FlowchartEdgeKind;
}[] = [
  { token: "-.->", kind: "dotted-arrow" },
  { token: "-->", kind: "arrow" },
  { token: "---", kind: "line" },
  { token: "==>", kind: "thick-arrow" }
];

const MIDDLE_LABEL_CONNECTORS: readonly {
  readonly prefix: string;
  readonly suffix: string;
  readonly kind: FlowchartEdgeKind;
}[] = [
  { prefix: "--", suffix: "---", kind: "line" },
  { prefix: "-.", suffix: ".->", kind: "dotted-arrow" },
  { prefix: "--", suffix: "-->", kind: "arrow" },
  { prefix: "==", suffix: "==>", kind: "thick-arrow" }
];

const UNSUPPORTED_SHAPE_OPENERS: readonly string[] = [
  "[[",
  "((",
  "{{",
  "[/",
  "[\\",
  "[(",
  "@{"
];

const UNSUPPORTED_STATEMENT_RULES: readonly {
  readonly pattern: RegExp;
  readonly code: string;
  readonly message: string;
}[] = [
  {
    pattern: /^(?:classDef|class|style|linkStyle)\b/,
    code: "flowchart_style_not_supported",
    message: "Flowchart style and class statements are protected in 0.2."
  },
  {
    pattern: /^(?:click|callback|call|href)\b/,
    code: "flowchart_interaction_not_supported",
    message: "Flowchart interaction statements are protected in 0.2."
  },
  {
    pattern: /^(?:accTitle|accDescr|direction|title)\b/,
    code: "flowchart_directive_not_supported",
    message: "Additional flowchart directives are protected in 0.2."
  }
];

const COMPATIBILITY_SEVERITY: Record<DiagramCompatibility, number> = {
  full: 0,
  preview: 1,
  partial: 2,
  invalid: 3
};

interface SourceLine {
  readonly start: number;
  readonly contentEnd: number;
}

interface RangeFactory {
  create(start: number, end: number): SourceRange;
}

interface MutableNode {
  readonly id: string;
  label: string;
  shape: FlowchartNodeShape | null;
  readonly declarations: FlowchartNodeDeclaration[];
  readonly references: FlowchartNodeReference[];
}

interface ParsedNodeExpression {
  readonly id: string;
  readonly shape: FlowchartNodeShape | null;
  readonly label: string | null;
  readonly idRange: SourceRange;
  readonly shapeRange: SourceRange | null;
  readonly labelRange: SourceRange | null;
  readonly nextIndex: number;
}

interface ConnectorParse {
  readonly kind: FlowchartEdgeKind;
  readonly connectorText: string;
  readonly label: string;
  readonly labelRange: SourceRange | null;
  readonly connectorRange: SourceRange;
  readonly nextIndex: number;
}

interface ParsedStatement {
  readonly from: ParsedNodeExpression;
  readonly to: ParsedNodeExpression | null;
  readonly connector: ConnectorParse | null;
  readonly statementRange: SourceRange;
}

type NodeParseResult =
  | {
      readonly kind: "success";
      readonly node: ParsedNodeExpression;
    }
  | NodeParseFailure;

interface NodeParseFailure {
  readonly kind: "unsupported" | "invalid";
  readonly code: string;
  readonly message: string;
  readonly startIndex: number;
  readonly endIndex: number;
}

type ConnectorParseResult =
  | {
      readonly kind: "success";
      readonly connector: ConnectorParse;
    }
  | NodeParseFailure;

type StatementParseResult =
  | {
      readonly kind: "success";
      readonly statement: ParsedStatement;
    }
  | NodeParseFailure;

export function parseFlowchart(source: string): FlowchartParseResult {
  const ranges = createRangeFactory(source);
  const trivia: FlowchartTrivia[] = [];
  const reasons: DiagramParseReason[] = [];
  const protectedSpans: ProtectedSpan[] = [];
  const nodesById = new Map<string, MutableNode>();
  const edges: FlowchartEdge[] = [];
  let compatibility: DiagramCompatibility = "full";
  let header: FlowchartHeader | null = null;
  let subgraphDepth = 0;
  let stopped = false;

  for (const line of scanSourceLines(source)) {
    const trimmed = trimBounds(source, line.start, line.contentEnd);
    const raw = source.slice(trimmed.start, trimmed.end);

    if (trimmed.start === trimmed.end) {
      trivia.push({
        kind: "blank",
        range: ranges.create(line.start, line.contentEnd),
        text: source.slice(line.start, line.contentEnd)
      });
      continue;
    }

    if (raw.startsWith("%%")) {
      if (raw.startsWith("%%{")) {
        compatibility = raiseCompatibility(compatibility, "partial");
        reasons.push({
          code: "unsupported_directive",
          message: "Mermaid directives are protected and cannot be edited in 0.2.",
          level: "partial",
          range: ranges.create(trimmed.start, trimmed.end)
        });
      } else {
        trivia.push({
          kind: "comment",
          range: ranges.create(trimmed.start, trimmed.end),
          text: raw
        });
      }
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        "Mermaid comment or directive"
      );
      continue;
    }

    if (!header) {
      const nonFlowchart = NON_FLOWCHART_HEADER_PATTERN.test(raw);
      if (nonFlowchart) {
        const reason: DiagramParseReason = {
          code: "non_flowchart_diagram",
          message:
            "This Mermaid diagram type is preview-only; 0.2 visual editing supports flowchart and graph.",
          level: "preview",
          range: ranges.create(trimmed.start, trimmed.end)
        };
        reasons.push(reason);
        addWholeSourceProtection(protectedSpans, source, ranges, reason.message);
        return createParseResult(
          source,
          "preview",
          reasons,
          null,
          nodesById,
          edges,
          trivia,
          protectedSpans
        );
      }

      const parsedHeader = parseHeader(raw, trimmed.start, ranges);
      if (parsedHeader.kind === "success") {
        header = parsedHeader.header;
        continue;
      }

      compatibility = "invalid";
      reasons.push({
        code:
          parsedHeader.kind === "invalid"
            ? "invalid_flowchart_header"
            : "missing_flowchart_header",
        message:
          parsedHeader.kind === "invalid"
            ? "The flowchart header must use a direction of TB, TD, BT, LR, or RL."
            : "A flowchart or graph header is required before editable statements.",
        level: "invalid",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      addWholeSourceProtection(
        protectedSpans,
        source,
        ranges,
        "Invalid or missing flowchart header"
      );
      stopped = true;
      break;
    }

    if (subgraphDepth > 0) {
      if (SUBGRAPH_PATTERN.test(raw)) {
        subgraphDepth += 1;
        compatibility = raiseCompatibility(compatibility, "partial");
        reasons.push({
          code: "subgraph_not_supported",
          message: "Nested subgraphs are protected in 0.2.",
          level: "partial",
          range: ranges.create(trimmed.start, trimmed.end)
        });
      } else if (END_PATTERN.test(raw)) {
        subgraphDepth -= 1;
      }
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        "Mermaid subgraph block"
      );
      continue;
    }

    if (SUBGRAPH_PATTERN.test(raw)) {
      subgraphDepth = 1;
      compatibility = raiseCompatibility(compatibility, "partial");
      reasons.push({
        code: "subgraph_not_supported",
        message: "Subgraphs are protected in 0.2.",
        level: "partial",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        "Mermaid subgraph block"
      );
      continue;
    }

    if (END_PATTERN.test(raw)) {
      compatibility = "invalid";
      reasons.push({
        code: "unexpected_end",
        message: "An end statement appears without an opening subgraph.",
        level: "invalid",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      stopped = true;
      break;
    }

    const unsupportedRule = findUnsupportedStatementRule(raw);
    if (unsupportedRule) {
      compatibility = raiseCompatibility(compatibility, "partial");
      reasons.push({
        code: unsupportedRule.code,
        message: unsupportedRule.message,
        level: "partial",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        unsupportedRule.message
      );
      continue;
    }

    const attempted = parseStatement(
      source,
      ranges,
      ranges.create(trimmed.start, trimmed.end)
    );
    if (attempted.kind === "unsupported") {
      compatibility = raiseCompatibility(compatibility, "partial");
      reasons.push({
        code: attempted.code,
        message: attempted.message,
        level: "partial",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        attempted.message
      );
      continue;
    }

    if (attempted.kind !== "success") {
      compatibility = "invalid";
      reasons.push({
        code: attempted.code,
        message: attempted.message,
        level: "invalid",
        range: ranges.create(trimmed.start, trimmed.end)
      });
      addProtectedSpan(
        protectedSpans,
        source,
        ranges.create(trimmed.start, trimmed.end),
        attempted.message
      );
      stopped = true;
      break;
    }

    const statement = attempted.statement;
    const duplicateFrom = registerNode(statement.from, statement.statementRange, nodesById);
    const duplicateTo = statement.to
      ? registerNode(statement.to, statement.statementRange, nodesById)
      : null;
    const duplicateId = duplicateFrom ?? duplicateTo;

    if (duplicateId) {
      compatibility = raiseCompatibility(compatibility, "partial");
      reasons.push({
        code: "duplicate_node_declaration",
        message: `Node ${duplicateId} has more than one explicit declaration.`,
        level: "partial",
        range: duplicateFrom
          ? statement.from.idRange
          : statement.to?.idRange ?? statement.statementRange
      });
      addProtectedSpan(
        protectedSpans,
        source,
        statement.statementRange,
        "Duplicate explicit node declaration"
      );
    }

    if (statement.connector && statement.to) {
      edges.push({
        fromId: statement.from.id,
        toId: statement.to.id,
        kind: statement.connector.kind,
        connectorText: statement.connector.connectorText,
        label: statement.connector.label,
        labelRange: statement.connector.labelRange,
        connectorRange: statement.connector.connectorRange,
        fromRange: statement.from.idRange,
        toRange: statement.to.idRange,
        statementRange: statement.statementRange
      });
    }
  }

  if (!stopped && !header) {
    compatibility = "invalid";
    reasons.push({
      code: "missing_flowchart_header",
      message: "The Mermaid source does not contain a flowchart or graph header.",
      level: "invalid"
    });
    addWholeSourceProtection(
      protectedSpans,
      source,
      ranges,
      "Missing flowchart header"
    );
  }

  if (!stopped && subgraphDepth > 0) {
    compatibility = "invalid";
    reasons.push({
      code: "unterminated_subgraph",
      message: "A protected subgraph block is missing its matching end statement.",
      level: "invalid"
    });
  }

  return createParseResult(
    source,
    compatibility,
    reasons,
    header,
    nodesById,
    edges,
    trivia,
    protectedSpans
  );
}

type HeaderParseResult =
  | {
      readonly kind: "success";
      readonly header: FlowchartHeader;
    }
  | {
      readonly kind: "invalid" | "not-flowchart";
    };

function parseHeader(
  raw: string,
  start: number,
  ranges: RangeFactory
): HeaderParseResult {
  const match = FLOWCHART_HEADER_PATTERN.exec(raw);
  if (!match) {
    return {
      kind: FLOWCHART_PREFIX_PATTERN.test(raw) ? "invalid" : "not-flowchart"
    };
  }

  const keyword = match[1] === "graph" ? "graph" : "flowchart";
  const direction = match[2] as FlowchartDirection;
  const directionIndex = raw.indexOf(direction, keyword.length);
  return {
    kind: "success",
    header: {
      keyword,
      direction,
      keywordRange: ranges.create(start, start + keyword.length),
      directionRange: ranges.create(
        start + directionIndex,
        start + directionIndex + direction.length
      ),
      range: ranges.create(start, start + directionIndex + direction.length)
    }
  };
}

function parseStatement(
  source: string,
  ranges: RangeFactory,
  originalRange: SourceRange
): StatementParseResult {
  let contentStart = originalRange.start;
  let contentEnd = originalRange.end;
  while (
    contentStart < contentEnd &&
    WHITESPACE_PATTERN.test(source.charAt(contentStart))
  ) {
    contentStart += 1;
  }
  while (
    contentEnd > contentStart &&
    WHITESPACE_PATTERN.test(source.charAt(contentEnd - 1))
  ) {
    contentEnd -= 1;
  }
  if (source.charAt(contentEnd - 1) === ";") {
    contentEnd -= 1;
    while (
      contentEnd > contentStart &&
      WHITESPACE_PATTERN.test(source.charAt(contentEnd - 1))
    ) {
      contentEnd -= 1;
    }
  }

  if (contentStart === contentEnd) {
    return parseFailure(
      "invalid",
      "empty_statement",
      "An empty semicolon statement is not editable in 0.2.",
      0,
      0
    );
  }

  const text = source.slice(contentStart, contentEnd);
  const statementRange = ranges.create(contentStart, contentEnd);
  const fromResult = parseNodeExpression(text, 0, contentStart, ranges);
  if (fromResult.kind !== "success") {
    return fromResult;
  }

  let index = skipWhitespace(text, fromResult.node.nextIndex);
  if (index >= text.length) {
    return {
      kind: "success",
      statement: {
        from: fromResult.node,
        to: null,
        connector: null,
        statementRange
      }
    };
  }

  const trailingKind = classifyTrailingToken(text, index);
  if (trailingKind) {
    return parseFailure(
      trailingKind.kind,
      trailingKind.code,
      trailingKind.message,
      index,
      text.length
    );
  }

  const connectorResult = parseConnector(text, index, contentStart, ranges);
  if (connectorResult.kind !== "success") {
    return connectorResult;
  }

  index = skipWhitespace(text, connectorResult.connector.nextIndex);
  if (index >= text.length) {
    return parseFailure(
      "invalid",
      "missing_edge_target",
      "The edge connector is missing a target node.",
      index,
      text.length
    );
  }

  const toResult = parseNodeExpression(text, index, contentStart, ranges);
  if (toResult.kind !== "success") {
    return toResult;
  }

  index = skipWhitespace(text, toResult.node.nextIndex);
  if (index < text.length) {
    const remainder = text.slice(index);
    if (isSupportedConnectorPrefix(text, index)) {
      return parseFailure(
        "unsupported",
        "edge_chain_not_supported",
        "Edge chains are protected in 0.2.",
        index,
        text.length
      );
    }
    const trailing = classifyTrailingToken(text, index);
    if (trailing) {
      return parseFailure(
        trailing.kind,
        trailing.code,
        trailing.message,
        index,
        text.length
      );
    }
    if (remainder.startsWith(":::")) {
      return parseFailure(
        "unsupported",
        "node_class_not_supported",
        "Mermaid class suffixes are protected in 0.2.",
        index,
        text.length
      );
    }
    return parseFailure(
      "invalid",
      "unexpected_statement_token",
      "Unexpected source follows the parsed node or edge.",
      index,
      text.length
    );
  }

  return {
    kind: "success",
    statement: {
      from: fromResult.node,
      to: toResult.node,
      connector: connectorResult.connector,
      statementRange
    }
  };
}

type LabelReadResult =
  | {
      readonly kind: "success";
      readonly label: string;
      readonly labelRange: SourceRange;
      readonly nextIndex: number;
    }
  | NodeParseFailure;

function parseNodeExpression(
  text: string,
  start: number,
  baseOffset: number,
  ranges: RangeFactory
): NodeParseResult {
  if (!NODE_ID_START_PATTERN.test(text.charAt(start))) {
    return parseFailure(
      "invalid",
      "invalid_node_id",
      "A node statement must begin with a supported node identifier.",
      start,
      Math.max(start + 1, text.length)
    );
  }

  let index = start + 1;
  while (index < text.length && NODE_ID_PART_PATTERN.test(text.charAt(index))) {
    index += 1;
  }

  const id = text.slice(start, index);
  const idRange = ranges.create(baseOffset + start, baseOffset + index);
  const remaining = text.slice(index);
  const unsupportedOpener = UNSUPPORTED_SHAPE_OPENERS.find((opener) =>
    remaining.startsWith(opener)
  );
  if (unsupportedOpener || remaining.startsWith(">")) {
    return parseFailure(
      "unsupported",
      "node_shape_not_supported",
      "This flowchart node shape is protected in 0.2.",
      index,
      text.length
    );
  }

  let shape: FlowchartNodeShape | null = null;
  let closeToken = "";
  if (remaining.startsWith("([")) {
    shape = "stadium";
    closeToken = "])";
  } else if (remaining.startsWith("[")) {
    shape = "rectangle";
    closeToken = "]";
  } else if (remaining.startsWith("(")) {
    shape = "rounded";
    closeToken = ")";
  } else if (remaining.startsWith("{")) {
    shape = "diamond";
    closeToken = "}";
  }

  if (!shape) {
    return {
      kind: "success",
      node: {
        id,
        shape: null,
        label: null,
        idRange,
        shapeRange: null,
        labelRange: null,
        nextIndex: index
      }
    };
  }

  const openerLength = shape === "stadium" ? 2 : 1;
  const labelResult = readDelimitedLabel(
    text,
    index + openerLength,
    closeToken,
    baseOffset,
    ranges
  );
  if (labelResult.kind !== "success") {
    return labelResult;
  }

  return {
    kind: "success",
    node: {
      id,
      shape,
      label: labelResult.label,
      idRange,
      shapeRange: ranges.create(baseOffset + index, baseOffset + labelResult.nextIndex),
      labelRange: labelResult.labelRange,
      nextIndex: labelResult.nextIndex
    }
  };
}

function readDelimitedLabel(
  text: string,
  contentStart: number,
  closeToken: string,
  baseOffset: number,
  ranges: RangeFactory
): LabelReadResult {
  let index = contentStart;
  let quote = "";
  let escaped = false;

  while (index < text.length) {
    const character = text.charAt(index);
    if (escaped) {
      escaped = false;
      index += 1;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      index += 1;
      continue;
    }
    if (quote) {
      if (character === quote) {
        quote = "";
      }
      index += 1;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      index += 1;
      continue;
    }
    if (text.startsWith(closeToken, index)) {
      const labelBounds = trimBounds(text, contentStart, index);
      return {
        kind: "success",
        label: normalizeLabel(text.slice(labelBounds.start, labelBounds.end)),
        labelRange: ranges.create(
          baseOffset + labelBounds.start,
          baseOffset + labelBounds.end
        ),
        nextIndex: index + closeToken.length
      };
    }
    index += 1;
  }

  return parseFailure(
    "invalid",
    "unterminated_node_label",
    "A node label delimiter is missing its closing token.",
    Math.max(0, contentStart - 1),
    text.length
  );
}

function normalizeLabel(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return trimmed;
  }
  const first = trimmed.charAt(0);
  const last = trimmed.charAt(trimmed.length - 1);
  if ((first === '"' || first === "'") && first === last) {
    return trimmed
      .slice(1, -1)
      .replace(/\\(["'\\])/g, (_match, character: string) => character);
  }
  return trimmed;
}

function parseConnector(
  text: string,
  start: number,
  baseOffset: number,
  ranges: RangeFactory
): ConnectorParseResult {
  const middleLabel = tryParseMiddleLabelConnector(text, start, baseOffset, ranges);
  if (middleLabel) {
    return {
      kind: "success",
      connector: middleLabel
    };
  }

  for (const definition of SUPPORTED_CONNECTORS) {
    if (!text.startsWith(definition.token, start)) {
      continue;
    }

    const tokenEnd = start + definition.token.length;
    const afterToken = skipWhitespace(text, tokenEnd);
    if (text.charAt(afterToken) === "|") {
      const pipeLabel = readPipeLabel(text, afterToken, baseOffset, ranges);
      if (pipeLabel.kind !== "success") {
        return pipeLabel;
      }
      return {
        kind: "success",
        connector: {
          kind: definition.kind,
          connectorText: text.slice(start, pipeLabel.nextIndex),
          label: pipeLabel.label,
          labelRange: pipeLabel.labelRange,
          connectorRange: ranges.create(
            baseOffset + start,
            baseOffset + pipeLabel.nextIndex
          ),
          nextIndex: pipeLabel.nextIndex
        }
      };
    }

    if (isUnsupportedConnectorBoundary(text.charAt(tokenEnd))) {
      return parseFailure(
        "unsupported",
        "connector_not_supported",
        "This flowchart edge connector is protected in 0.2.",
        start,
        text.length
      );
    }

    return {
      kind: "success",
      connector: {
        kind: definition.kind,
        connectorText: definition.token,
        label: "",
        labelRange: null,
        connectorRange: ranges.create(baseOffset + start, baseOffset + tokenEnd),
        nextIndex: tokenEnd
      }
    };
  }

  const kind = isConnectorLikeToken(text, start) ? "unsupported" : "invalid";
  return parseFailure(
    kind,
    kind === "unsupported" ? "connector_not_supported" : "missing_edge_connector",
    kind === "unsupported"
      ? "This flowchart edge connector is protected in 0.2."
      : "The source between two node expressions is not a supported edge connector.",
    start,
    text.length
  );
}

function tryParseMiddleLabelConnector(
  text: string,
  start: number,
  baseOffset: number,
  ranges: RangeFactory
): ConnectorParse | null {
  for (const definition of MIDDLE_LABEL_CONNECTORS) {
    if (!text.startsWith(definition.prefix, start)) {
      continue;
    }
    if (
      (definition.prefix === "--" &&
        (text.startsWith("-->", start) || text.startsWith("---", start))) ||
      (definition.prefix === "==" && text.startsWith("==>", start)) ||
      (definition.prefix === "-." && text.startsWith("-.->", start))
    ) {
      continue;
    }
    const labelStart = start + definition.prefix.length;
    const suffixIndex = findTokenOutsideQuotes(text, labelStart, definition.suffix);
    if (suffixIndex < 0) {
      continue;
    }
    const labelBounds = trimBounds(text, labelStart, suffixIndex);
    if (labelBounds.start === labelBounds.end) {
      continue;
    }
    const connectorEnd = suffixIndex + definition.suffix.length;
    return {
      kind: definition.kind,
      connectorText: text.slice(start, connectorEnd),
      label: normalizeLabel(text.slice(labelBounds.start, labelBounds.end)),
      labelRange: ranges.create(
        baseOffset + labelBounds.start,
        baseOffset + labelBounds.end
      ),
      connectorRange: ranges.create(
        baseOffset + start,
        baseOffset + connectorEnd
      ),
      nextIndex: connectorEnd
    };
  }
  return null;
}

function readPipeLabel(
  text: string,
  pipeStart: number,
  baseOffset: number,
  ranges: RangeFactory
): LabelReadResult {
  let index = pipeStart + 1;
  let quote = "";
  let escaped = false;
  while (index < text.length) {
    const character = text.charAt(index);
    if (escaped) {
      escaped = false;
      index += 1;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      index += 1;
      continue;
    }
    if (quote) {
      if (character === quote) {
        quote = "";
      }
      index += 1;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      index += 1;
      continue;
    }
    if (character === "|") {
      const labelBounds = trimBounds(text, pipeStart + 1, index);
      return {
        kind: "success",
        label: normalizeLabel(text.slice(labelBounds.start, labelBounds.end)),
        labelRange: ranges.create(
          baseOffset + labelBounds.start,
          baseOffset + labelBounds.end
        ),
        nextIndex: index + 1
      };
    }
    index += 1;
  }
  return parseFailure(
    "invalid",
    "unterminated_edge_label",
    "A pipe edge label is missing its closing pipe.",
    pipeStart,
    text.length
  );
}

interface TrailingTokenClassification {
  readonly kind: "unsupported" | "invalid";
  readonly code: string;
  readonly message: string;
}

function classifyTrailingToken(
  text: string,
  start: number
): TrailingTokenClassification | null {
  if (text.startsWith("%%", start)) {
    return {
      kind: "unsupported",
      code: "inline_comment_not_supported",
      message: "Inline comments are protected in 0.2."
    };
  }
  if (text.charAt(start) === ";") {
    return {
      kind: "unsupported",
      code: "multiple_statements_not_supported",
      message: "Multiple flowchart statements on one line are protected in 0.2."
    };
  }

  if (text.charAt(start) === "&") {
    return {
      kind: "unsupported",
      code: "node_group_not_supported",
      message: "Grouped nodes with ampersands are protected in 0.2."
    };
  }
  if (text.startsWith(":::", start)) {
    return {
      kind: "unsupported",
      code: "node_class_not_supported",
      message: "Mermaid class suffixes are protected in 0.2."
    };
  }
  if (hasSupportedConnectorIntent(text, start)) {
    return null;
  }
  if (isConnectorLikeToken(text, start)) {
    return {
      kind: "unsupported",
      code: "connector_not_supported",
      message: "This flowchart edge connector is protected in 0.2."
    };
  }
  return null;
}

function findTokenOutsideQuotes(
  text: string,
  start: number,
  token: string
): number {
  let quote = "";
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (character === quote) {
        quote = "";
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (text.startsWith(token, index)) {
      return index;
    }
  }
  return -1;
}

function hasSupportedConnectorIntent(text: string, start: number): boolean {
  if (isSupportedConnectorPrefix(text, start)) {
    return true;
  }
  for (const definition of MIDDLE_LABEL_CONNECTORS) {
    if (text.startsWith(definition.prefix, start)) {
      const suffixIndex = findTokenOutsideQuotes(
        text,
        start + definition.prefix.length,
        definition.suffix
      );
      if (suffixIndex >= 0) {
        return true;
      }
    }
  }
  return false;
}

function isSupportedConnectorPrefix(text: string, start: number): boolean {
  return SUPPORTED_CONNECTORS.some((definition) =>
    text.startsWith(definition.token, start)
  );
}

function isConnectorLikeToken(text: string, start: number): boolean {
  return /[-.=<>~]/.test(text.charAt(start));
}

function isUnsupportedConnectorBoundary(character: string): boolean {
  return /[-.=<>~]/.test(character);
}

function findUnsupportedStatementRule(raw: string): {
  readonly code: string;
  readonly message: string;
} | null {
  for (const rule of UNSUPPORTED_STATEMENT_RULES) {
    if (rule.pattern.test(raw)) {
      return {
        code: rule.code,
        message: rule.message
      };
    }
  }
  return null;
}

function scanSourceLines(source: string): readonly SourceLine[] {
  const lines: SourceLine[] = [];
  let lineStart = 0;
  let index = 0;
  while (index < source.length) {
    const character = source.charAt(index);
    if (character === "\r" || character === "\n") {
      lines.push({ start: lineStart, contentEnd: index });
      if (character === "\r" && source.charAt(index + 1) === "\n") {
        index += 2;
      } else {
        index += 1;
      }
      lineStart = index;
      continue;
    }
    index += 1;
  }
  if (lineStart < source.length || source.length === 0) {
    lines.push({ start: lineStart, contentEnd: source.length });
  }
  return lines;
}

function trimBounds(
  text: string,
  start: number,
  end: number
): { readonly start: number; readonly end: number } {
  let trimmedStart = start;
  let trimmedEnd = end;
  while (
    trimmedStart < trimmedEnd &&
    WHITESPACE_PATTERN.test(text.charAt(trimmedStart))
  ) {
    trimmedStart += 1;
  }
  while (
    trimmedEnd > trimmedStart &&
    WHITESPACE_PATTERN.test(text.charAt(trimmedEnd - 1))
  ) {
    trimmedEnd -= 1;
  }
  return { start: trimmedStart, end: trimmedEnd };
}

function skipWhitespace(text: string, start: number): number {
  let index = start;
  while (index < text.length && WHITESPACE_PATTERN.test(text.charAt(index))) {
    index += 1;
  }
  return index;
}

function registerNode(
  expression: ParsedNodeExpression,
  statementRange: SourceRange,
  nodesById: Map<string, MutableNode>
): string | null {
  let node = nodesById.get(expression.id);
  if (!node) {
    node = {
      id: expression.id,
      label: expression.id,
      shape: null,
      declarations: [],
      references: []
    };
    nodesById.set(expression.id, node);
  }

  node.references.push({
    idRange: expression.idRange,
    statementRange
  });

  if (
    expression.shape === null ||
    expression.label === null ||
    expression.shapeRange === null ||
    expression.labelRange === null
  ) {
    return null;
  }

  const duplicate = node.declarations.length > 0;
  node.declarations.push({
    label: expression.label,
    shape: expression.shape,
    idRange: expression.idRange,
    shapeRange: expression.shapeRange,
    labelRange: expression.labelRange,
    statementRange
  });
  if (!duplicate) {
    node.label = expression.label;
    node.shape = expression.shape;
  }
  return duplicate ? expression.id : null;
}

function createParseResult(
  source: string,
  compatibility: DiagramCompatibility,
  reasons: readonly DiagramParseReason[],
  header: FlowchartHeader | null,
  nodesById: ReadonlyMap<string, MutableNode>,
  edges: readonly FlowchartEdge[],
  trivia: readonly FlowchartTrivia[],
  protectedSpans: readonly ProtectedSpan[]
): FlowchartParseResult {
  const nodes: FlowchartNode[] = [];
  nodesById.forEach((node) => {
    nodes.push({
      id: node.id,
      label: node.label,
      shape: node.shape,
      declarations: [...node.declarations],
      references: [...node.references]
    });
  });
  return {
    source,
    compatibility,
    reasons,
    header,
    nodes,
    edges,
    trivia,
    protectedSpans
  };
}

function addProtectedSpan(
  protectedSpans: ProtectedSpan[],
  source: string,
  range: SourceRange,
  reason: string
): void {
  const duplicate = protectedSpans.some(
    (span) => span.range.start === range.start && span.range.end === range.end
  );
  if (!duplicate) {
    protectedSpans.push(createProtectedSpan(source, range, reason));
  }
}

function addWholeSourceProtection(
  protectedSpans: ProtectedSpan[],
  source: string,
  ranges: RangeFactory,
  reason: string
): void {
  addProtectedSpan(protectedSpans, source, ranges.create(0, source.length), reason);
}

function raiseCompatibility(
  current: DiagramCompatibility,
  next: DiagramCompatibility
): DiagramCompatibility {
  return COMPATIBILITY_SEVERITY[next] > COMPATIBILITY_SEVERITY[current]
    ? next
    : current;
}

function parseFailure(
  kind: "unsupported" | "invalid",
  code: string,
  message: string,
  startIndex: number,
  endIndex: number
): NodeParseFailure {
  return {
    kind,
    code,
    message,
    startIndex,
    endIndex
  };
}

function createRangeFactory(source: string): RangeFactory {
  const lineStarts: number[] = [0];
  let index = 0;
  while (index < source.length) {
    const character = source.charAt(index);
    if (character === "\r" || character === "\n") {
      if (character === "\r" && source.charAt(index + 1) === "\n") {
        index += 2;
      } else {
        index += 1;
      }
      lineStarts.push(index);
      continue;
    }
    index += 1;
  }

  return {
    create(start: number, end: number): SourceRange {
      const startPosition = findPosition(lineStarts, start);
      const endPosition = findPosition(lineStarts, end);
      return {
        start,
        end,
        startLine: startPosition.line,
        startColumn: startPosition.column,
        endLine: endPosition.line,
        endColumn: endPosition.column
      };
    }
  };
}

function findPosition(
  lineStarts: readonly number[],
  offset: number
): { readonly line: number; readonly column: number } {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const lineStart = lineStarts[middle] ?? 0;
    if (lineStart <= offset) {
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  const line = Math.max(0, high);
  return {
    line,
    column: offset - (lineStarts[line] ?? 0)
  };
}
