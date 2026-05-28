import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import type { DiagramEdge, DiagramNode, LogMessage } from '../types';

export type { DiagramEdge, DiagramNode, LogMessage };

interface CanvasContextType {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  logs: LogMessage[];
  addNode: (node: DiagramNode) => void;
  updateNode: (id: string, updates: Partial<DiagramNode>) => void;
  moveNode: (id: string, x: number, y: number) => void;
  deleteNode: (id: string) => void;
  connectNodes: (source: string, target: string, label?: string) => void;
  clearCanvas: () => void;
  replaceCanvas: (nodes: DiagramNode[], edges: DiagramEdge[], reason?: string) => void;
  addLog: (source: LogMessage['source'], type: LogMessage['type'], text: string, payload?: unknown) => void;
  clearLogs: () => void;
}

const CanvasContext = createContext<CanvasContextType | undefined>(undefined);

const SEED_NODES: DiagramNode[] = [];
const SEED_EDGES: DiagramEdge[] = [];

export function CanvasProvider({ children }: { children: ReactNode }) {
  const [nodes, setNodes] = useState<DiagramNode[]>(SEED_NODES);
  const [edges, setEdges] = useState<DiagramEdge[]>(SEED_EDGES);
  const [logs, setLogs] = useState<LogMessage[]>([]);

  useEffect(() => {
    setLogs([
      {
        id: 'log_init',
        timestamp: new Date().toLocaleTimeString(),
        type: 'success',
        source: 'system',
        message: 'sayit canvas initialized. Ready for voice-driven diagrams.',
        text: 'sayit canvas initialized. Ready for voice-driven diagrams.',
      },
    ]);
  }, []);

  const addLog = useCallback(
    (source: LogMessage['source'], type: LogMessage['type'], text: string, payload?: unknown) => {
      setLogs((prev) => [
        {
          id: Math.random().toString(36).substring(7),
          timestamp: new Date().toLocaleTimeString(),
          type,
          source,
          message: text,
          text,
          payload,
        },
        ...prev.slice(0, 99),
      ]);
    },
    []
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
    addLog('system', 'info', 'Console logs cleared.');
  }, [addLog]);

  const addNode = useCallback(
    (node: DiagramNode) => {
      setNodes((prev) => {
        if (prev.some((existingNode) => existingNode.id === node.id)) {
          return prev.map((existingNode) => (existingNode.id === node.id ? { ...existingNode, ...node } : existingNode));
        }

        return [...prev, node];
      });
      addLog('system', 'success', `Created node: ${node.label} (${node.type})`);
    },
    [addLog]
  );

  const updateNode = useCallback(
    (id: string, updates: Partial<DiagramNode>) => {
      setNodes((prev) => prev.map((node) => (node.id === id ? { ...node, ...updates } : node)));
      addLog('system', 'info', `Updated node properties for: ${id}`, updates);
    },
    [addLog]
  );

  const moveNode = useCallback((id: string, x: number, y: number) => {
    setNodes((prev) => prev.map((node) => (node.id === id ? { ...node, x, y } : node)));
  }, []);

  const deleteNode = useCallback(
    (id: string) => {
      setNodes((prev) => prev.filter((node) => node.id !== id));
      setEdges((prev) => prev.filter((edge) => edge.source !== id && edge.target !== id));
      addLog('system', 'warn', `Deleted node: ${id}`);
    },
    [addLog]
  );

  const connectNodes = useCallback(
    (source: string, target: string, label?: string) => {
      const edgeId = `edge_${source}_to_${target}`;

      setEdges((prev) => {
        if (prev.some((edge) => edge.id === edgeId || (edge.source === source && edge.target === target))) {
          return prev;
        }

        return [...prev, { id: edgeId, source, target, label }];
      });
      addLog('system', 'success', `Connected: ${source} -> ${target}${label ? ` (${label})` : ''}`);
    },
    [addLog]
  );

  const clearCanvas = useCallback(() => {
    setNodes([]);
    setEdges([]);
    addLog('system', 'warn', 'Canvas cleared.');
  }, [addLog]);

  const replaceCanvas = useCallback(
    (nextNodes: DiagramNode[], nextEdges: DiagramEdge[], reason = 'Canvas replaced') => {
      setNodes(nextNodes);
      setEdges(nextEdges);
      addLog('system', 'success', reason, { nodes: nextNodes.length, edges: nextEdges.length });
    },
    [addLog]
  );

  return (
    <CanvasContext.Provider
      value={{
        nodes,
        edges,
        logs,
        addNode,
        updateNode,
        moveNode,
        deleteNode,
        connectNodes,
        clearCanvas,
        replaceCanvas,
        addLog,
        clearLogs,
      }}
    >
      {children}
    </CanvasContext.Provider>
  );
}

export function useCanvas() {
  const context = useContext(CanvasContext);

  if (context === undefined) {
    throw new Error('useCanvas must be used within a CanvasProvider');
  }

  return context;
}
