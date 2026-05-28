
export interface Attachment {
  type: 'image' | 'file';
  mimeType: string;
  data: string; // base64
  name?: string;
}

export interface Message {
  id: string;
  chatId?: string;
  role: 'user' | 'model' | 'system';
  text: string;
  comparisonText?: string;
  timestamp?: number;
  attachments?: Attachment[];
}

export interface ChatSession {
  id: string;
  title: string;
  timestamp: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  timestamp: number;
}

export type DiagramNodeType = 'client' | 'server' | 'database' | 'queue' | 'class' | 'user' | 'note' | 'svg' | 'image' | 'text';

export type DiagramNodeStatus = 'idle' | 'processing' | 'active' | 'error' | 'risk';

export type DiagramNodeVisualStyle = 'default' | 'risk' | 'idea' | 'source';

export interface DiagramNodeSource {
  type: 'note' | 'history' | 'research' | 'snapshot' | 'manual';
  id?: string;
  title?: string;
}

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  label: string;
  description?: string;
  content?: string;
  x: number;
  y: number;
  color?: string;
  size?: number;
  status?: DiagramNodeStatus;
  visualStyle?: DiagramNodeVisualStyle;
  noteId?: string;
  source?: DiagramNodeSource;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface LogMessage {
  id: string;
  message?: string;
  text?: string;
  timestamp: number | string;
  type?: 'info' | 'success' | 'warn' | 'error' | 'command';
  source?: 'system' | 'voice' | 'tool' | 'canvas' | 'knowledge' | 'webrtc' | 'openai' | 'token-server' | 'realtime';
  payload?: unknown;
}

export interface CanvasSnapshot {
  id: string;
  username: string;
  title: string;
  summary?: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  logs?: LogMessage[];
  timestamp: number;
}

export interface AppConfig {
  provider: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  mode: 'direct' | 'socratic';
  systemInstruction?: string;
  isDeepResearch?: boolean;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number; // 0-3
  explanation: string;
}

export interface VideoState {
  isOpen: boolean;
  src?: string;
  title: string;
  timestamp: number;
}

export interface HiveTransmission {
  id: string;
  title: string;
  content: string;
  sender: string;
  recipient: string;
  timestamp: number;
}
