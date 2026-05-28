import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCanvas } from '../context/CanvasContext';
import type { DiagramNode } from '../types';
import { getCanvasSnapshots, getChatSessions, getHiveTransmissions, getNotes } from '../services/dbService';

const NODE_WIDTH = 190;
const NODE_HEIGHT = 74;
const NOTE_WIDTH = 220;
const NOTE_HEIGHT = 128;

interface DragState {
  nodeId: string;
  startX: number;
  startY: number;
  initialX: number;
  initialY: number;
}

const NODE_BADGES: Record<string, string> = {
  client: 'CL',
  server: 'SV',
  database: 'DB',
  queue: 'QU',
  note: 'NT',
  svg: 'SVG',
  image: 'IMG',
  text: 'TXT',
};

interface CanvasWorkspaceProps {
  username: string;
}

export default function CanvasWorkspace({ username }: CanvasWorkspaceProps) {
  const { nodes, edges, moveNode } = useCanvas();
  const notes = useLiveQuery(() => getNotes(username), [username]) || [];
  const chats = useLiveQuery(() => getChatSessions(username), [username]) || [];
  const inbox = useLiveQuery(() => getHiveTransmissions(username), [username]) || [];
  const snapshots = useLiveQuery(() => getCanvasSnapshots(username), [username]) || [];
  const [zoom, setZoom] = useState<number>(1.0);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const artifactCounts = {
    graph: nodes.filter((node) => !isContentNode(node)).length,
    notes: nodes.filter((node) => node.type === 'note' || node.type === 'text').length,
    svg: nodes.filter((node) => node.type === 'svg').length,
    images: nodes.filter((node) => node.type === 'image').length,
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;

      if (event.key === '=' || event.key === '+') {
        event.preventDefault();
        setZoom((prev) => Math.min(2.0, Number((prev + 0.1).toFixed(1))));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((prev) => Math.max(0.25, Number((prev - 0.1).toFixed(1))));
      } else if (event.key === '0') {
        event.preventDefault();
        setZoom(1.0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!dragState) return;

    const handleMouseMove = (event: globalThis.MouseEvent) => {
      const deltaX = (event.clientX - dragState.startX) / zoom;
      const deltaY = (event.clientY - dragState.startY) / zoom;

      moveNode(dragState.nodeId, Math.max(0, dragState.initialX + deltaX), Math.max(0, dragState.initialY + deltaY));
    };

    const handleMouseUp = () => {
      setDragState(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragState, moveNode, zoom]);

  const handleNodeMouseDown = (event: MouseEvent<HTMLDivElement>, node: DiagramNode) => {
    if (event.button !== 0) return;

    event.preventDefault();
    setDragState({
      nodeId: node.id,
      startX: event.clientX,
      startY: event.clientY,
      initialX: node.x,
      initialY: node.y,
    });
  };

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(2.0, Number((prev + 0.1).toFixed(1))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(0.25, Number((prev - 0.1).toFixed(1))));
  };

  const getNodeDimensions = (node: DiagramNode) => {
    if (isArtifactNode(node)) {
      return { width: 520, height: 340 };
    }

    if (isNoteNode(node)) {
      return { width: NOTE_WIDTH, height: NOTE_HEIGHT };
    }

    return { width: NODE_WIDTH, height: NODE_HEIGHT };
  };

  const getStatusColor = (node: DiagramNode) => {
    const status = node.status?.toLowerCase();

    if (isRiskNode(node)) {
      return 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.55)]';
    }

    switch (status) {
      case 'active':
        return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]';
      case 'processing':
        return 'bg-amber-500 animate-pulse';
      case 'error':
        return 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]';
      default:
        return 'bg-zinc-500';
    }
  };

  const canvasSize = nodes.reduce(
    (bounds, node) => {
      const dimensions = getNodeDimensions(node);
      return {
        width: Math.max(bounds.width, node.x + dimensions.width + 320),
        height: Math.max(bounds.height, node.y + dimensions.height + 320),
      };
    },
    { width: 1600, height: 1200 }
  );

  return (
    <div className="relative flex min-h-0 flex-1 select-none overflow-hidden bg-zinc-950">
      <div className="absolute inset-0 overflow-auto">
        <div
          className="relative"
          style={{
            width: `${canvasSize.width * zoom}px`,
            height: `${canvasSize.height * zoom}px`,
          }}
        >
          <div
            className="relative"
            style={{
              width: `${canvasSize.width}px`,
              height: `${canvasSize.height}px`,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-15"
              style={{
                backgroundImage: 'radial-gradient(circle, #3f3f46 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">
          <defs>
            <marker id="arrowhead" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#4b5563" />
            </marker>
          </defs>

          {edges.map((edge) => {
            const sourceNode = nodes.find((node) => node.id === edge.source);
            const targetNode = nodes.find((node) => node.id === edge.target);

            if (!sourceNode || !targetNode) return null;

            const sourceDimensions = getNodeDimensions(sourceNode);
            const targetDimensions = getNodeDimensions(targetNode);
            const startX = sourceNode.x + sourceDimensions.width / 2;
            const startY = sourceNode.y + sourceDimensions.height / 2;
            const endX = targetNode.x + targetDimensions.width / 2;
            const endY = targetNode.y + targetDimensions.height / 2;
            const controlOffset = Math.abs(endX - startX) * 0.5;
            const pathData = `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`;

            return (
              <g key={edge.id}>
                <path d={pathData} fill="none" stroke="rgba(99, 102, 241, 0.05)" strokeWidth={8} />
                <path
                  d={pathData}
                  fill="none"
                  stroke="#4b5563"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  markerEnd="url(#arrowhead)"
                  className="animate-[dash_20s_linear_infinite]"
                />
                {edge.label && (
                  <foreignObject x={(startX + endX) / 2 - 60} y={(startY + endY) / 2 - 12} width={120} height={24} className="overflow-visible">
                    <div className="flex items-center justify-center">
                      <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 shadow-md">
                        {edge.label}
                      </span>
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}
            </svg>

            <div className="absolute inset-0 z-20 overflow-visible">
              {nodes.map((node) => {
                const isDraggingThisNode = dragState?.nodeId === node.id;
                const dimensions = getNodeDimensions(node);

                return isArtifactNode(node) ? (
                  <ArtifactNode
                    key={node.id}
                    node={node}
                    isDragging={isDraggingThisNode}
                    width={dimensions.width}
                    height={dimensions.height}
                    onMouseDown={handleNodeMouseDown}
                  />
                ) : isNoteNode(node) ? (
                  <NoteNode
                    key={node.id}
                    node={node}
                    isDragging={isDraggingThisNode}
                    width={dimensions.width}
                    height={dimensions.height}
                    onMouseDown={handleNodeMouseDown}
                  />
                ) : (
                  <ArchitectureNode
                    key={node.id}
                    node={node}
                    isDragging={isDraggingThisNode}
                    statusClassName={getStatusColor(node)}
                    width={dimensions.width}
                    height={dimensions.height}
                    onMouseDown={handleNodeMouseDown}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 z-30 flex select-none items-center gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-900/90 p-1.5 text-zinc-400 shadow-lg backdrop-blur-sm">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={zoom <= 0.25}
          className="rounded px-2 py-1 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-45 disabled:hover:bg-transparent"
          title="Zoom Out (Ctrl+-)"
        >
          -
        </button>
        <button
          type="button"
          onClick={() => setZoom(1.0)}
          className="rounded px-2 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          title="Reset Zoom (Ctrl+0)"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={handleZoomIn}
          disabled={zoom >= 2.0}
          className="rounded px-2 py-1 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-45 disabled:hover:bg-transparent"
          title="Zoom In (Ctrl+=)"
        >
          +
        </button>
      </div>

      <div className="absolute bottom-3 right-3 z-30 flex items-center gap-2 rounded border border-zinc-800/80 bg-zinc-900/80 px-2.5 py-1 font-mono text-[10px] text-zinc-500 shadow-md backdrop-blur-sm">
        <ArtifactPill label="Graph" value={artifactCounts.graph} />
        <ArtifactPill label="Notes" value={artifactCounts.notes} />
        <ArtifactPill label="SVG" value={artifactCounts.svg} />
        <ArtifactPill label="Images" value={artifactCounts.images} />
      </div>

      <div className="absolute left-3 top-3 z-30 flex max-w-[calc(100%-1.5rem)] items-center gap-2 overflow-x-auto rounded-lg border border-zinc-800/80 bg-zinc-900/88 px-2 py-1.5 shadow-lg backdrop-blur-sm">
        <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-200/75">BetterSearch</span>
        <MemoryPill icon="fa-note-sticky" label="Notes" value={notes.length} />
        <MemoryPill icon="fa-comments" label="Chats" value={chats.length} />
        <MemoryPill icon="fa-inbox" label="Inbox" value={inbox.length} />
        <MemoryPill icon="fa-camera" label="Shots" value={snapshots.length} />
      </div>

      <style>{`
        @keyframes dash {
          to {
            stroke-dashoffset: -40px;
          }
        }
      `}</style>
    </div>
  );
}

function MemoryPill({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded border border-zinc-800 bg-black/40 px-1.5 py-1 font-mono text-[10px] text-zinc-400">
      <i className={`fa-solid ${icon} text-zinc-500`} />
      {label}
      <strong className="text-zinc-200">{value}</strong>
    </span>
  );
}

function ArtifactPill({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex items-center gap-1 rounded bg-black/30 px-1.5 py-0.5">
      {label}
      <strong className="text-zinc-300">{value}</strong>
    </span>
  );
}

interface NodeViewProps {
  node: DiagramNode;
  isDragging: boolean;
  width: number;
  height: number;
  onMouseDown: (event: MouseEvent<HTMLDivElement>, node: DiagramNode) => void;
}

function ArchitectureNode({ node, isDragging, statusClassName, width, height, onMouseDown }: NodeViewProps & { statusClassName: string }) {
  return (
    <div
      className={`absolute flex cursor-grab select-none flex-col rounded-lg border bg-zinc-900 p-3 text-zinc-100 shadow-xl transition-colors duration-150 active:cursor-grabbing ${
        isDragging ? 'border-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.25)] ring-1 ring-indigo-500/30' : 'border-zinc-800 hover:border-zinc-700'
      }`}
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderLeft: `4px solid ${node.color}`,
        transform: `scale(${node.size || 1.0})`,
        transformOrigin: 'top left',
        zIndex: isDragging ? 50 : 20,
      }}
      onMouseDown={(event) => onMouseDown(event, node)}
    >
      <div className="flex min-w-0 items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <NodeBadge type={node.type} />
          <span className="truncate text-xs font-bold text-zinc-200">{node.label}</span>
        </div>
        <div className={`h-2 w-2 shrink-0 rounded-full ${statusClassName}`} />
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-zinc-800/40 pt-1.5 font-mono text-[10px] text-zinc-500">
        <div className="flex items-center gap-0.5 capitalize">
          <span>Type:</span>
          <span className="font-medium text-zinc-400">{node.type}</span>
        </div>
        <div className="flex items-center gap-0.5 text-right opacity-60">
          <span>#</span>
          <span>
            {Math.round(node.x)}, {Math.round(node.y)}
          </span>
        </div>
      </div>
    </div>
  );
}

function NoteNode({ node, isDragging, width, height, onMouseDown }: NodeViewProps) {
  const isRisk = isRiskNode(node);
  const noteColor = isRisk ? '#ef4444' : node.color || '#f59e0b';
  const body = node.content || node.description || node.status || 'Pinned note';

  return (
    <div
      className={`absolute flex cursor-grab select-none flex-col rounded-md border p-3 shadow-xl transition-colors duration-150 active:cursor-grabbing ${
        isRisk
          ? 'border-red-400/70 bg-red-950/90 text-red-50 shadow-red-950/30'
          : 'border-amber-300/60 bg-amber-100 text-zinc-950 shadow-amber-950/20'
      } ${isDragging ? 'ring-2 ring-indigo-400/60' : ''}`}
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderTop: `4px solid ${noteColor}`,
        transform: `scale(${node.size || 1.0})`,
        transformOrigin: 'top left',
        zIndex: isDragging ? 50 : 25,
      }}
      onMouseDown={(event) => onMouseDown(event, node)}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <NodeBadge type="note" risk={isRisk} />
          <span className={`truncate text-xs font-bold ${isRisk ? 'text-red-50' : 'text-zinc-950'}`}>{node.label}</span>
        </div>
        <span className={`h-2 w-2 shrink-0 rounded-full ${isRisk ? 'bg-red-300' : 'bg-amber-500'}`} />
      </div>

      <p className={`mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-5 ${isRisk ? 'text-red-100' : 'text-zinc-800'}`}>
        {body}
      </p>
    </div>
  );
}

function ArtifactNode({ node, isDragging, width, height, onMouseDown }: NodeViewProps) {
  const body = node.content || node.description || '';
  const svg = node.type === 'svg' ? extractSvg(body) : null;
  const imageSrc = node.type === 'image' ? extractImageSrc(body) : null;

  return (
    <div
      className={`absolute flex cursor-grab select-none flex-col overflow-hidden rounded-lg border bg-zinc-950 text-zinc-100 shadow-xl transition-colors duration-150 active:cursor-grabbing ${
        isDragging ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-zinc-800 hover:border-zinc-700'
      }`}
      style={{
        left: `${node.x}px`,
        top: `${node.y}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderTop: `4px solid ${node.color || (node.type === 'image' ? '#fb7185' : '#a78bfa')}`,
        transform: `scale(${node.size || 1.0})`,
        transformOrigin: 'top left',
        zIndex: isDragging ? 50 : 25,
      }}
      onMouseDown={(event) => onMouseDown(event, node)}
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-zinc-800 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <NodeBadge type={node.type} />
          <span className="truncate text-xs font-bold text-zinc-100">{node.label}</span>
        </div>
        <span className="text-[9px] uppercase tracking-widest text-zinc-500">{node.type}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden bg-black/35 p-2">
        {svg ? (
          <div className="flex h-full w-full items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : imageSrc ? (
          <img src={imageSrc} alt={node.label} className="h-full w-full object-contain" draggable={false} />
        ) : (
          <p className="line-clamp-6 whitespace-pre-wrap text-xs leading-5 text-zinc-300">{body || 'Pinned artifact'}</p>
        )}
      </div>
    </div>
  );
}

function NodeBadge({ type, risk }: { type: string; risk?: boolean }) {
  const normalizedType = type.toLowerCase();
  const label = NODE_BADGES[normalizedType] || normalizedType.slice(0, 2).toUpperCase();

  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border font-mono text-[9px] font-bold ${
        risk ? 'border-red-300/70 bg-red-500/30 text-red-50' : 'border-zinc-700 bg-zinc-950/80 text-zinc-300'
      }`}
    >
      {label}
    </span>
  );
}

function isNoteNode(node: DiagramNode) {
  return node.type.toLowerCase() === 'note';
}

function isArtifactNode(node: DiagramNode) {
  return node.type === 'svg' || node.type === 'image' || node.type === 'text';
}

function isContentNode(node: DiagramNode) {
  return isNoteNode(node) || isArtifactNode(node);
}

function isRiskNode(node: DiagramNode) {
  return node.visualStyle?.toLowerCase() === 'risk' || node.status?.toLowerCase() === 'risk';
}

function extractSvg(content: string) {
  const fenced = content.match(/```svg\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const raw = content.match(/<svg[\s\S]*<\/svg>/i);
  return raw?.[0]?.trim() || null;
}

function extractImageSrc(content: string) {
  const markdown = content.match(/!\[[^\]]*]\(([^)]+)\)/);
  if (markdown?.[1]) return markdown[1].trim();
  const data = content.match(/data:image\/[a-zA-Z+.-]+;base64,[A-Za-z0-9+/=]+/);
  return data?.[0] || null;
}
