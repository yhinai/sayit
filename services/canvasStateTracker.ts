import {
  DiagramEdge,
  DiagramNode,
  DiagramNodeStatus,
  DiagramNodeType,
  DiagramNodeVisualStyle,
} from '../types';

export type DiagramLayout = 'auto' | 'left-to-right' | 'top-to-bottom' | 'hub-and-spoke';
export type MoveDirection = 'left' | 'right' | 'up' | 'down' | 'center';

export interface CanvasState {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface NodeDraft {
  type: DiagramNodeType;
  label: string;
  description?: string;
  content?: string;
  color?: string;
  status?: DiagramNodeStatus;
  visualStyle?: DiagramNodeVisualStyle;
  noteId?: string;
  source?: DiagramNode['source'];
  x?: number;
  y?: number;
}

export interface EdgeDraft {
  source: string;
  target: string;
  label?: string;
}

export type ResolveResult =
  | { status: 'found'; id: string; node: DiagramNode }
  | { status: 'missing'; reference: string }
  | { status: 'ambiguous'; reference: string; matches: DiagramNode[] };

const NODE_COLORS: Record<DiagramNodeType, string> = {
  client: '#38bdf8',
  server: '#818cf8',
  database: '#22c55e',
  queue: '#f59e0b',
  class: '#a78bfa',
  user: '#f472b6',
  note: '#facc15',
  svg: '#a78bfa',
  image: '#fb7185',
  text: '#e5e7eb',
};

const STATUS_COLORS: Partial<Record<DiagramNodeStatus, string>> = {
  active: '#22c55e',
  processing: '#38bdf8',
  error: '#ef4444',
  risk: '#ef4444',
};

const VISUAL_STYLE_COLORS: Partial<Record<DiagramNodeVisualStyle, string>> = {
  risk: '#ef4444',
  idea: '#a78bfa',
  source: '#38bdf8',
};

export function createCanvasId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeNodeLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getNodeColor(
  type: DiagramNodeType,
  color?: string,
  status?: DiagramNodeStatus,
  visualStyle?: DiagramNodeVisualStyle,
): string {
  return color || (visualStyle && VISUAL_STYLE_COLORS[visualStyle]) || (status && STATUS_COLORS[status]) || NODE_COLORS[type];
}

export class CanvasStateTracker {
  private readonly byId = new Map<string, DiagramNode>();
  private readonly byLabel = new Map<string, DiagramNode[]>();

  constructor(private readonly state: CanvasState) {
    for (const node of state.nodes) {
      this.byId.set(node.id, node);
      const normalized = normalizeNodeLabel(node.label);
      const matches = this.byLabel.get(normalized) || [];
      matches.push(node);
      this.byLabel.set(normalized, matches);
    }
  }

  resolve(reference?: string): ResolveResult {
    const ref = reference?.trim();
    if (!ref) {
      return { status: 'missing', reference: '' };
    }

    const byId = this.byId.get(ref);
    if (byId) {
      return { status: 'found', id: byId.id, node: byId };
    }

    const normalized = normalizeNodeLabel(ref);
    const exact = this.byLabel.get(normalized) || [];
    if (exact.length === 1) {
      return { status: 'found', id: exact[0].id, node: exact[0] };
    }
    if (exact.length > 1) {
      return { status: 'ambiguous', reference: ref, matches: exact };
    }

    const fuzzy = this.state.nodes.filter((node) => normalizeNodeLabel(node.label).includes(normalized));
    if (fuzzy.length === 1) {
      return { status: 'found', id: fuzzy[0].id, node: fuzzy[0] };
    }
    if (fuzzy.length > 1) {
      return { status: 'ambiguous', reference: ref, matches: fuzzy };
    }

    return { status: 'missing', reference: ref };
  }
}

export function layoutNodeDrafts(
  drafts: NodeDraft[],
  layout: DiagramLayout = 'auto',
  offset = { x: 120, y: 100 },
): DiagramNode[] {
  const total = Math.max(drafts.length, 1);
  const centerX = offset.x + 360;
  const centerY = offset.y + 240;

  return drafts.map((draft, index) => {
    const position = getLayoutPosition(index, total, layout, offset, centerX, centerY);
    return {
      id: createCanvasId('node'),
      type: draft.type,
      label: draft.label,
      description: draft.description,
      content: draft.content,
      x: draft.x ?? position.x,
      y: draft.y ?? position.y,
      color: getNodeColor(draft.type, draft.color, draft.status, draft.visualStyle),
      status: draft.status,
      visualStyle: draft.visualStyle,
      noteId: draft.noteId,
      source: draft.source,
    };
  });
}

export function createEdge(source: string, target: string, label?: string): DiagramEdge {
  return {
    id: createCanvasId('edge'),
    source,
    target,
    label,
  };
}

export function buildEdgesFromDrafts(state: CanvasState, drafts: EdgeDraft[]): {
  edges: DiagramEdge[];
  failures: string[];
} {
  const tracker = new CanvasStateTracker(state);
  const edges: DiagramEdge[] = [];
  const failures: string[] = [];

  for (const draft of drafts) {
    const source = tracker.resolve(draft.source);
    const target = tracker.resolve(draft.target);

    if (source.status !== 'found' || target.status !== 'found') {
      failures.push(`Could not resolve "${draft.source}" -> "${draft.target}".`);
      continue;
    }

    edges.push(createEdge(source.id, target.id, draft.label));
  }

  return { edges, failures };
}

export function moveNode(node: DiagramNode, direction?: MoveDirection, x?: number, y?: number): DiagramNode {
  if (typeof x === 'number' || typeof y === 'number') {
    return {
      ...node,
      x: typeof x === 'number' ? x : node.x,
      y: typeof y === 'number' ? y : node.y,
    };
  }

  const distance = 160;
  switch (direction) {
    case 'left':
      return { ...node, x: node.x - distance };
    case 'right':
      return { ...node, x: node.x + distance };
    case 'up':
      return { ...node, y: node.y - distance };
    case 'down':
      return { ...node, y: node.y + distance };
    case 'center':
      return { ...node, x: 480, y: 260 };
    default:
      return node;
  }
}

function getLayoutPosition(
  index: number,
  total: number,
  layout: DiagramLayout,
  offset: { x: number; y: number },
  centerX: number,
  centerY: number,
) {
  if (layout === 'top-to-bottom') {
    return { x: offset.x + 260, y: offset.y + index * 150 };
  }
  if (layout === 'hub-and-spoke' && index > 0) {
    const angle = ((index - 1) / Math.max(total - 1, 1)) * Math.PI * 2;
    return { x: centerX + Math.cos(angle) * 280, y: centerY + Math.sin(angle) * 190 };
  }
  if (layout === 'hub-and-spoke') {
    return { x: centerX, y: centerY };
  }
  return { x: offset.x + index * 240, y: offset.y + (index % 2) * 130 };
}
