import {
  CanvasSnapshot,
  DiagramEdge,
  DiagramNode,
  DiagramNodeStatus,
  DiagramNodeType,
  DiagramNodeVisualStyle,
  LogMessage,
  Note,
} from '../types';
import {
  buildEdgesFromDrafts,
  CanvasState,
  CanvasStateTracker,
  createCanvasId,
  createEdge,
  getNodeColor,
  layoutNodeDrafts,
  moveNode,
  MoveDirection,
  NodeDraft,
  DiagramLayout,
} from './canvasStateTracker';

type MaybePromise<T> = T | Promise<T>;

export interface ToolDefinition {
  type: 'function';
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface CanvasToolState extends CanvasState {
  logs?: LogMessage[];
}

export interface SearchHistoryResult {
  id: string;
  title: string;
  content: string;
  timestamp?: number;
}

export interface RealtimeToolContext {
  currentUsername?: string;
  getCanvasState: () => CanvasToolState;
  replaceCanvasState: (nextState: CanvasToolState, reason: string) => MaybePromise<void>;
  searchNotes?: (username: string, query: string) => Promise<Note[]>;
  searchHistory?: (username: string, query: string) => Promise<SearchHistoryResult[]>;
  saveCanvasSnapshot?: (snapshot: CanvasSnapshot) => MaybePromise<void>;
  addLog?: (message: string, source?: LogMessage['source']) => MaybePromise<void>;
  now?: () => number;
}

export interface RealtimeToolResult {
  ok: boolean;
  message: string;
  createdNodeIds?: string[];
  updatedNodeIds?: string[];
  deletedNodeIds?: string[];
  createdEdgeIds?: string[];
  snapshotId?: string;
  resultCount?: number;
  clarification?: string;
}

export interface ComposeDiagramArgs {
  title?: string;
  layout?: DiagramLayout;
  nodes: Array<{
    type: DiagramNodeType;
    label: string;
    description?: string;
    content?: string;
    color?: string;
    status?: DiagramNodeStatus;
  }>;
  edges?: Array<{
    source: string;
    target: string;
    label?: string;
  }>;
}

export interface ModifyCanvasArgs {
  operation: 'create' | 'update' | 'move' | 'connect' | 'delete' | 'clear' | 'style';
  target?: string;
  source?: string;
  targetNode?: string;
  label?: string;
  description?: string;
  content?: string;
  nodeType?: DiagramNodeType;
  direction?: MoveDirection;
  color?: string;
  status?: DiagramNodeStatus;
  x?: number;
  y?: number;
}

export interface SearchKnowledgeArgs {
  query: string;
  scope?: 'notes' | 'history' | 'all';
  limit?: number;
  pinToCanvas?: boolean;
  visualStyle?: DiagramNodeVisualStyle;
}

export interface SaveSnapshotArgs {
  title: string;
  summary?: string;
  includeLogs?: boolean;
}

const NODE_TYPE_SCHEMA = ['client', 'server', 'database', 'queue', 'class', 'user', 'note', 'svg', 'image', 'text'];
const STATUS_SCHEMA = ['idle', 'processing', 'active', 'error', 'risk'];
const VISUAL_STYLE_SCHEMA = ['default', 'risk', 'idea', 'source'];

export const REALTIME_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: 'function',
    name: 'compose_diagram',
    description: 'Create or reorganize a whole diagram from one user intent. Prefer this for multi-node architecture or flow requests.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string' },
        layout: { type: 'string', enum: ['auto', 'left-to-right', 'top-to-bottom', 'hub-and-spoke'] },
        nodes: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              type: { type: 'string', enum: NODE_TYPE_SCHEMA },
              label: { type: 'string' },
              description: { type: 'string' },
              content: { type: 'string', description: 'Full artifact body. For svg nodes, include complete <svg>...</svg> markup or a fenced svg block.' },
              color: { type: 'string' },
              status: { type: 'string', enum: STATUS_SCHEMA },
            },
            required: ['type', 'label'],
          },
        },
        edges: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              source: { type: 'string' },
              target: { type: 'string' },
              label: { type: 'string' },
            },
            required: ['source', 'target'],
          },
        },
      },
      required: ['nodes'],
    },
  },
  {
    type: 'function',
    name: 'modify_canvas',
    description: 'Incrementally create, update, move, connect, delete, clear, or style existing canvas elements.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        operation: { type: 'string', enum: ['create', 'update', 'move', 'connect', 'delete', 'clear', 'style'] },
        target: { type: 'string', description: 'Node label or ID for update, move, delete, or style. For connect, this is the destination if targetNode is omitted.' },
        source: { type: 'string', description: 'Source node label or ID for connect.' },
        targetNode: { type: 'string', description: 'Destination node label or ID for connect.' },
        label: { type: 'string' },
        description: { type: 'string', description: 'Short caption or summary for the node.' },
        content: { type: 'string', description: 'Full artifact body for note, text, svg, or image nodes.' },
        nodeType: { type: 'string', enum: NODE_TYPE_SCHEMA },
        direction: { type: 'string', enum: ['left', 'right', 'up', 'down', 'center'] },
        color: { type: 'string' },
        status: { type: 'string', enum: STATUS_SCHEMA },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['operation'],
    },
  },
  {
    type: 'function',
    name: 'search_knowledge',
    description: 'Search local sayit notes or history and optionally pin the best results to the canvas as note cards.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string' },
        scope: { type: 'string', enum: ['notes', 'history', 'all'] },
        limit: { type: 'number', minimum: 1, maximum: 5 },
        pinToCanvas: { type: 'boolean' },
        visualStyle: { type: 'string', enum: VISUAL_STYLE_SCHEMA },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'save_snapshot',
    description: 'Save the current canvas as a username-scoped sayit knowledge artifact.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        includeLogs: { type: 'boolean' },
      },
      required: ['title'],
    },
  },
];

export async function dispatchRealtimeTool(
  name: string,
  args: unknown,
  context: RealtimeToolContext,
): Promise<RealtimeToolResult> {
  switch (name) {
    case 'compose_diagram':
      return composeDiagram(args as ComposeDiagramArgs, context);
    case 'modify_canvas':
      return modifyCanvas(args as ModifyCanvasArgs, context);
    case 'search_knowledge':
      return searchKnowledge(args as SearchKnowledgeArgs, context);
    case 'save_snapshot':
      return saveSnapshot(args as SaveSnapshotArgs, context);
    default:
      return {
        ok: false,
        message: `Unknown tool: ${name}`,
        clarification: 'I can compose diagrams, modify the canvas, search knowledge, or save snapshots.',
      };
  }
}

export function parseRealtimeToolArguments(rawArguments: unknown): unknown {
  if (typeof rawArguments !== 'string') {
    return rawArguments ?? {};
  }
  try {
    return JSON.parse(rawArguments);
  } catch {
    return {};
  }
}

async function composeDiagram(
  args: ComposeDiagramArgs,
  context: RealtimeToolContext,
): Promise<RealtimeToolResult> {
  if (!args?.nodes?.length) {
    return { ok: false, message: 'compose_diagram requires at least one node.' };
  }

  const current = context.getCanvasState();
  const drafts: NodeDraft[] = args.nodes.map((node) => ({
    type: node.type,
    label: node.label,
    description: node.description,
    content: node.content,
    color: node.color,
    status: node.status,
  }));
  const newNodes = layoutNodeDrafts(drafts, args.layout || 'auto', nextLayoutOffset(current.nodes));
  const withNodes = { nodes: [...current.nodes, ...newNodes], edges: current.edges };
  const edgeResult = buildEdgesFromDrafts(withNodes, args.edges || []);
  const nextState = {
    ...current,
    nodes: withNodes.nodes,
    edges: [...current.edges, ...edgeResult.edges],
  };

  await context.replaceCanvasState(nextState, 'compose_diagram');
  await context.addLog?.(`Composed diagram${args.title ? `: ${args.title}` : ''}`, 'tool');

  return {
    ok: edgeResult.failures.length === 0,
    message: edgeResult.failures.length
      ? `Created ${newNodes.length} nodes, but ${edgeResult.failures.length} connection could not be resolved.`
      : `Created ${newNodes.length} nodes and ${edgeResult.edges.length} connections.`,
    createdNodeIds: newNodes.map((node) => node.id),
    createdEdgeIds: edgeResult.edges.map((edge) => edge.id),
    clarification: edgeResult.failures[0],
  };
}

async function modifyCanvas(
  args: ModifyCanvasArgs,
  context: RealtimeToolContext,
): Promise<RealtimeToolResult> {
  const current = context.getCanvasState();

  if (args.operation === 'clear') {
    await context.replaceCanvasState({ ...current, nodes: [], edges: [] }, 'modify_canvas.clear');
    await context.addLog?.('Cleared canvas', 'tool');
    return {
      ok: true,
      message: 'Canvas cleared.',
      deletedNodeIds: current.nodes.map((node) => node.id),
    };
  }

  if (args.operation === 'create') {
    const node = layoutNodeDrafts([
      {
        type: args.nodeType || 'note',
        label: args.label || args.target || 'Untitled',
        description: args.description,
        content: args.content,
        color: args.color,
        status: args.status,
        x: args.x,
        y: args.y,
      },
    ], 'auto', nextLayoutOffset(current.nodes))[0];
    await context.replaceCanvasState({ ...current, nodes: [...current.nodes, node] }, 'modify_canvas.create');
    await context.addLog?.(`Created ${node.label}`, 'tool');
    return { ok: true, message: `Created ${node.label}.`, createdNodeIds: [node.id] };
  }

  if (args.operation === 'connect') {
    const sourceRef = args.source;
    const targetRef = args.targetNode || args.target;
    const source = new CanvasStateTracker(current).resolve(sourceRef);
    const target = new CanvasStateTracker(current).resolve(targetRef);
    if (source.status !== 'found') return resolutionFailure(source);
    if (target.status !== 'found') return resolutionFailure(target);

    const edge = createEdge(source.id, target.id, args.label);
    await context.replaceCanvasState({ ...current, edges: [...current.edges, edge] }, 'modify_canvas.connect');
    await context.addLog?.(`Connected ${source.node.label} to ${target.node.label}`, 'tool');
    return { ok: true, message: 'Connection added.', createdEdgeIds: [edge.id] };
  }

  const target = new CanvasStateTracker(current).resolve(args.target || args.targetNode);
  if (target.status !== 'found') return resolutionFailure(target);

  if (args.operation === 'delete') {
    const remainingNodes = current.nodes.filter((node) => node.id !== target.id);
    const remainingEdges = current.edges.filter((edge) => edge.source !== target.id && edge.target !== target.id);
    await context.replaceCanvasState({ ...current, nodes: remainingNodes, edges: remainingEdges }, 'modify_canvas.delete');
    await context.addLog?.(`Deleted ${target.node.label}`, 'tool');
    return { ok: true, message: `Deleted ${target.node.label}.`, deletedNodeIds: [target.id] };
  }

  const updatedNodes = current.nodes.map((node) => {
    if (node.id !== target.id) return node;
    if (args.operation === 'move') {
      return moveNode(node, args.direction, args.x, args.y);
    }
    return {
      ...node,
      label: args.label ?? node.label,
      description: args.description ?? node.description,
      content: args.content ?? node.content,
      type: args.nodeType ?? node.type,
      color: getNodeColor(args.nodeType ?? node.type, args.color ?? node.color, args.status ?? node.status, node.visualStyle),
      status: args.status ?? node.status,
    };
  });

  await context.replaceCanvasState({ ...current, nodes: updatedNodes }, `modify_canvas.${args.operation}`);
  await context.addLog?.(`Updated ${target.node.label}`, 'tool');

  return {
    ok: true,
    message: `Updated ${target.node.label}.`,
    updatedNodeIds: [target.id],
  };
}

async function searchKnowledge(
  args: SearchKnowledgeArgs,
  context: RealtimeToolContext,
): Promise<RealtimeToolResult> {
  const username = context.currentUsername;
  if (!username) {
    return { ok: false, message: 'Cannot search knowledge without a current username.' };
  }

  const limit = Math.max(1, Math.min(args.limit || 3, 5));
  const scope = args.scope || 'all';
  const notes = scope !== 'history' && context.searchNotes
    ? await context.searchNotes(username, args.query)
    : [];
  const history = scope !== 'notes' && context.searchHistory
    ? await context.searchHistory(username, args.query)
    : [];

  const noteResults = notes.slice(0, limit).map((note) => ({
    id: note.id,
    title: note.title,
    content: note.content,
    source: 'note' as const,
  }));
  const historyResults = history.slice(0, limit).map((item) => ({
    id: item.id,
    title: item.title,
    content: item.content,
    source: 'history' as const,
  }));
  const results = [...noteResults, ...historyResults].slice(0, limit);

  const createdNodeIds: string[] = [];
  if (args.pinToCanvas && results.length) {
    const current = context.getCanvasState();
    const visualStyle = args.visualStyle || 'default';
    const noteNodes = layoutNodeDrafts(
      results.map((result) => ({
        type: inferArtifactType(result.content),
        label: result.title,
        description: summarize(result.content),
        content: result.content,
        visualStyle,
        noteId: result.source === 'note' ? result.id : undefined,
        source: { type: result.source, id: result.id, title: result.title },
      })),
      'top-to-bottom',
      nextLayoutOffset(current.nodes),
    );
    await context.replaceCanvasState({ ...current, nodes: [...current.nodes, ...noteNodes] }, 'search_knowledge.pin');
    createdNodeIds.push(...noteNodes.map((node) => node.id));
  }

  await context.addLog?.(`Searched knowledge: ${args.query}`, 'knowledge');

  return {
    ok: true,
    message: results.length
      ? `Found ${results.length} result${results.length === 1 ? '' : 's'}.`
      : 'No matching knowledge found.',
    resultCount: results.length,
    createdNodeIds,
  };
}

async function saveSnapshot(
  args: SaveSnapshotArgs,
  context: RealtimeToolContext,
): Promise<RealtimeToolResult> {
  const username = context.currentUsername;
  if (!username) {
    return { ok: false, message: 'Cannot save a snapshot without a current username.' };
  }
  if (!context.saveCanvasSnapshot) {
    return { ok: false, message: 'No snapshot persistence callback is configured.' };
  }

  const current = context.getCanvasState();
  const snapshot: CanvasSnapshot = {
    id: createCanvasId('snapshot'),
    username,
    title: args.title,
    summary: args.summary,
    nodes: cloneNodes(current.nodes),
    edges: cloneEdges(current.edges),
    logs: args.includeLogs ? current.logs : undefined,
    timestamp: context.now?.() || Date.now(),
  };

  await context.saveCanvasSnapshot(snapshot);
  await context.addLog?.(`Saved snapshot: ${args.title}`, 'knowledge');

  return {
    ok: true,
    message: `Saved "${args.title}".`,
    snapshotId: snapshot.id,
  };
}

function resolutionFailure(result: Exclude<ReturnType<CanvasStateTracker['resolve']>, { status: 'found' }>): RealtimeToolResult {
  if (result.status === 'ambiguous') {
    return {
      ok: false,
      message: `Ambiguous node reference: ${result.reference}`,
      clarification: `Which "${result.reference}" did you mean?`,
    };
  }
  return {
    ok: false,
    message: `Unknown node reference: ${result.reference || 'missing target'}`,
    clarification: 'Which node should I use?',
  };
}

function nextLayoutOffset(nodes: DiagramNode[]) {
  if (!nodes.length) return { x: 120, y: 100 };
  const maxBottom = Math.max(...nodes.map((node) => node.y + estimatedNodeHeight(node)));
  return { x: 120, y: maxBottom + 120 };
}

function estimatedNodeHeight(node: DiagramNode) {
  if (node.type === 'svg' || node.type === 'image' || node.type === 'text') return 380;
  if (node.type === 'note') return 160;
  return 120;
}

function summarize(content: string): string {
  const trimmed = content.replace(/\s+/g, ' ').trim();
  return trimmed.length > 220 ? `${trimmed.slice(0, 217)}...` : trimmed;
}

function inferArtifactType(content: string): DiagramNodeType {
  if (/```svg[\s\S]*?```|<svg[\s\S]*<\/svg>/i.test(content)) return 'svg';
  if (/!\[[^\]]*]\((?:data:image\/|https?:\/\/|blob:)/i.test(content) || /data:image\/[a-zA-Z+.-]+;base64,/i.test(content)) return 'image';
  if (/^#|\n##|\n- |\n\d+\. /m.test(content)) return 'text';
  return 'note';
}

function cloneNodes(nodes: DiagramNode[]): DiagramNode[] {
  return nodes.map((node) => ({ ...node, source: node.source ? { ...node.source } : undefined }));
}

function cloneEdges(edges: DiagramEdge[]): DiagramEdge[] {
  return edges.map((edge) => ({ ...edge }));
}
