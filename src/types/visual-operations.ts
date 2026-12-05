import type { ProtectedSpan, SourceEdit, SourceRange } from "./editor";

export type DiagramCompatibility = "full" | "partial" | "preview" | "invalid";

export interface DiagramParseReason {
  readonly code: string;
  readonly message: string;
  readonly level: Exclude<DiagramCompatibility, "full">;
  readonly range?: SourceRange;
}

export type FlowchartKeyword = "flowchart" | "graph";
export type FlowchartDirection = "TB" | "TD" | "BT" | "LR" | "RL";
export type FlowchartNodeShape = "rectangle" | "rounded" | "stadium" | "diamond";
export type FlowchartEdgeKind =
  | "arrow"
  | "line"
  | "dotted-arrow"
  | "thick-arrow";

export interface FlowchartHeader {
  readonly keyword: FlowchartKeyword;
  readonly direction: FlowchartDirection;
  readonly range: SourceRange;
  readonly keywordRange: SourceRange;
  readonly directionRange: SourceRange;
}

export interface FlowchartNodeDeclaration {
  readonly label: string;
  readonly shape: FlowchartNodeShape;
  readonly idRange: SourceRange;
  readonly shapeRange: SourceRange;
  readonly labelRange: SourceRange;
  readonly statementRange: SourceRange;
}

export interface FlowchartNodeReference {
  readonly idRange: SourceRange;
  readonly statementRange: SourceRange;
}

export interface FlowchartNode {
  readonly id: string;
  readonly label: string;
  readonly shape: FlowchartNodeShape | null;
  readonly declarations: readonly FlowchartNodeDeclaration[];
  readonly references: readonly FlowchartNodeReference[];
}

export interface FlowchartEdge {
  readonly fromId: string;
  readonly toId: string;
  readonly kind: FlowchartEdgeKind;
  readonly connectorText: string;
  readonly label: string;
  readonly labelRange: SourceRange | null;
  readonly connectorRange: SourceRange;
  readonly fromRange: SourceRange;
  readonly toRange: SourceRange;
  readonly statementRange: SourceRange;
}

export type FlowchartTriviaKind = "comment" | "blank";

export interface FlowchartTrivia {
  readonly kind: FlowchartTriviaKind;
  readonly range: SourceRange;
  readonly text: string;
}

export interface FlowchartParseResult {
  readonly source: string;
  readonly compatibility: DiagramCompatibility;
  readonly reasons: readonly DiagramParseReason[];
  readonly header: FlowchartHeader | null;
  readonly nodes: readonly FlowchartNode[];
  readonly edges: readonly FlowchartEdge[];
  readonly trivia: readonly FlowchartTrivia[];
  readonly protectedSpans: readonly ProtectedSpan[];
}

export type FlowchartOperationErrorCode =
  | "diagram_not_editable"
  | "node_not_found"
  | "edge_not_found"
  | "ambiguous_node_declaration"
  | "invalid_label"
  | "invalid_node_id"
  | "duplicate_node_id"
  | "unsafe_insertion_point";

export interface FlowchartOperationSuccess {
  readonly ok: true;
  readonly edits: readonly SourceEdit[];
  readonly description: string;
  readonly createdNodeId?: string;
  readonly affectedNodeCount?: number;
  readonly affectedEdgeCount?: number;
}

export interface FlowchartOperationFailure {
  readonly ok: false;
  readonly code: FlowchartOperationErrorCode;
  readonly message: string;
}

export type FlowchartOperationResult =
  | FlowchartOperationSuccess
  | FlowchartOperationFailure;
