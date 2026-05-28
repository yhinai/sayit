import React, { Suspense, lazy, useRef, useState } from 'react';
import CanvasWorkspace from '../CanvasWorkspace';
import type { AppConfig, DiagramNode } from '../../types';
import { useCanvas } from '../../context/CanvasContext';
import { saveCanvasSnapshot, saveNote, searchChatHistory, searchNotes } from '../../services/dbService';
import { RealtimeConnectionStatus, RealtimeService } from '../../services/realtimeService';
import CanvasInspector from './CanvasInspector';
import CanvasToolbar from './CanvasToolbar';
import KnowledgeRail from './KnowledgeRail';
import VoiceHelpMenu from './VoiceHelpMenu';

const SettingsModal = lazy(() => import('../SettingsModal'));
const SvgModal = lazy(() => import('../SvgModal'));
const HistoryModal = lazy(() => import('../HistoryModal'));
const NotesModal = lazy(() => import('../NotesModal'));
const SyllabusModal = lazy(() => import('../SyllabusModal'));
const HiveModal = lazy(() => import('../HiveModal'));

interface FlowWorkspaceProps {
  username: string;
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  handleNewSession: () => void;
  handleSelectChat: (chatId: string) => void;
  handleSyllabusFork: (topicTitle: string) => void;
}

function createMoonDistanceSvg(variant: 'overview' | 'detailed' = 'overview') {
  const extraDetail = variant === 'detailed'
    ? `
  <g class="detail">
    <path d="M180 398 C295 316 421 300 543 337 C634 365 705 422 784 413" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="14 12" opacity="0.5"/>
    <text x="480" y="386" fill="#bae6fd" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" text-anchor="middle">Moon orbit path, simplified</text>
    <g transform="translate(606 396)">
      <rect x="0" y="0" width="246" height="68" rx="14" fill="#0f172a" stroke="#334155"/>
      <text x="18" y="29" fill="#e2e8f0" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="17" font-weight="700">Signal delay</text>
      <text x="18" y="53" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15">light takes ~1.28 seconds</text>
    </g>
  </g>`
    : '';

  return `<svg viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Earth to Moon average distance diagram">
  <defs>
    <radialGradient id="spaceGlow" cx="35%" cy="38%" r="75%">
      <stop offset="0%" stop-color="#172554"/>
      <stop offset="56%" stop-color="#070b1d"/>
      <stop offset="100%" stop-color="#020617"/>
    </radialGradient>
    <radialGradient id="earth" cx="34%" cy="30%" r="67%">
      <stop offset="0%" stop-color="#7dd3fc"/>
      <stop offset="48%" stop-color="#2563eb"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </radialGradient>
    <radialGradient id="moon" cx="34%" cy="30%" r="70%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="58%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </radialGradient>
    <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <style>
      .pulse { animation: pulse 1.8s ease-in-out infinite; transform-origin: center; }
      .flow { animation: dash 3s linear infinite; }
      @keyframes pulse { 0%, 100% { opacity: .35; transform: scale(1); } 50% { opacity: .9; transform: scale(1.08); } }
      @keyframes dash { to { stroke-dashoffset: -64; } }
    </style>
  </defs>

  <rect width="960" height="540" rx="28" fill="url(#spaceGlow)"/>
  <g fill="#f8fafc" opacity="0.62">
    <circle cx="90" cy="78" r="2"/><circle cx="188" cy="132" r="1.5"/><circle cx="310" cy="70" r="2.4"/>
    <circle cx="498" cy="116" r="1.7"/><circle cx="684" cy="84" r="2.2"/><circle cx="834" cy="142" r="1.5"/>
    <circle cx="114" cy="432" r="1.8"/><circle cx="376" cy="470" r="1.4"/><circle cx="726" cy="444" r="2"/>
  </g>

  <text x="480" y="68" fill="#f8fafc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="34" font-weight="800" text-anchor="middle">Earth to Moon distance</text>
  <text x="480" y="102" fill="#cbd5e1" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="17" text-anchor="middle">Average center-to-center distance: about 384,400 km / 238,900 mi</text>

  <g transform="translate(132 248)">
    <circle class="pulse" cx="0" cy="0" r="88" fill="#38bdf8" opacity="0.16"/>
    <circle cx="0" cy="0" r="70" fill="url(#earth)" filter="url(#softGlow)"/>
    <path d="M-48 -20 C-12 -42 15 -20 46 -35 C40 -8 18 2 -3 -5 C-22 -12 -36 -3 -48 -20Z" fill="#22c55e"/>
    <path d="M-42 26 C-9 14 16 29 48 15 C36 45 -3 52 -31 41 C-45 35 -51 31 -42 26Z" fill="#16a34a"/>
    <path d="M-58 -2 C-35 -12 -16 -8 8 -2" fill="none" stroke="#bae6fd" stroke-width="8" stroke-linecap="round" opacity=".72"/>
    <text x="0" y="116" fill="#e0f2fe" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" font-weight="700" text-anchor="middle">Earth</text>
    <text x="0" y="142" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" text-anchor="middle">12,742 km diameter</text>
  </g>

  <g transform="translate(824 248)">
    <circle class="pulse" cx="0" cy="0" r="60" fill="#facc15" opacity="0.12"/>
    <circle cx="0" cy="0" r="46" fill="url(#moon)" filter="url(#softGlow)"/>
    <circle cx="-17" cy="-13" r="7" fill="#94a3b8" opacity=".8"/>
    <circle cx="16" cy="9" r="9" fill="#94a3b8" opacity=".72"/>
    <circle cx="-3" cy="23" r="5" fill="#94a3b8" opacity=".64"/>
    <circle cx="19" cy="-22" r="4" fill="#94a3b8" opacity=".58"/>
    <text x="0" y="116" fill="#f8fafc" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" font-weight="700" text-anchor="middle">Moon</text>
    <text x="0" y="142" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" text-anchor="middle">3,475 km diameter</text>
  </g>

  <g>
    <line class="flow" x1="230" y1="248" x2="764" y2="248" stroke="#facc15" stroke-width="5" stroke-linecap="round" stroke-dasharray="18 14"/>
    <path d="M247 226 L224 248 L247 270" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M747 226 L770 248 L747 270" fill="none" stroke="#facc15" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="326" y="182" width="308" height="56" rx="14" fill="#111827" stroke="#334155"/>
    <text x="480" y="216" fill="#fef3c7" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="24" font-weight="800" text-anchor="middle">~384,400 km</text>
  </g>

  <g transform="translate(252 448)">
    <rect width="456" height="46" rx="13" fill="#020617" stroke="#1f2937"/>
    <circle cx="29" cy="23" r="10" fill="#2563eb"/>
    <line x1="48" y1="23" x2="392" y2="23" stroke="#64748b" stroke-width="2" stroke-dasharray="7 8"/>
    <circle cx="414" cy="23" r="5" fill="#cbd5e1"/>
    <text x="228" y="29" fill="#94a3b8" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" text-anchor="middle">Objects enlarged. Distance line is the scale cue.</text>
  </g>${extraDetail}
</svg>`;
}

const FlowWorkspace: React.FC<FlowWorkspaceProps> = ({
  username,
  config,
  setConfig,
  handleNewSession,
  handleSelectChat,
  handleSyllabusFork,
}) => {
  const { nodes, edges, logs, addNode, connectNodes, clearCanvas, replaceCanvas, addLog } = useCanvas();
  const realtimeRef = useRef<RealtimeService | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const canvasStateRef = useRef({ nodes, edges, logs });
  const [showHistory, setShowHistory] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [showHive, setShowHive] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [modalSvg, setModalSvg] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>('idle');

  canvasStateRef.current = { nodes, edges, logs };

  const isRealtimeConnected = realtimeStatus === 'connected';
  const isRealtimeConnecting = realtimeStatus === 'connecting';

  const createDemoArchitecture = () => {
    clearCanvas();
    const demoNodes: DiagramNode[] = [
      { id: 'react-app', type: 'client', label: 'React App', x: 170, y: 150, color: '#22d3ee', size: 1, status: 'active' },
      { id: 'api-server', type: 'server', label: 'API Server', x: 450, y: 150, color: '#a855f7', size: 1, status: 'processing' },
      { id: 'postgres', type: 'database', label: 'Postgres', x: 730, y: 90, color: '#22c55e', size: 1, status: 'idle' },
      { id: 'stripe', type: 'server', label: 'Stripe', x: 730, y: 230, color: '#f59e0b', size: 1, status: 'idle' },
    ];
    demoNodes.forEach(addNode);
    connectNodes('react-app', 'api-server', 'HTTPS');
    connectNodes('api-server', 'postgres', 'SQL');
    connectNodes('api-server', 'stripe', 'Payments');
    addLog('realtime', 'command', 'Created demo architecture from toolbar.');
  };

  const runDemoCommand = (command: string) => {
    addLog('realtime', 'command', `Typed fallback command: ${command}`);
    if (/moon/i.test(command)) {
      const shouldUpdate = /better|detail|refine|update|improve/i.test(command);
      const existingMoonSvg = nodes.find((node) => node.type === 'svg' && /moon|earth/i.test(node.label));
      const content = createMoonDistanceSvg(shouldUpdate ? 'detailed' : 'overview');

      if (shouldUpdate && existingMoonSvg) {
        replaceCanvas(
          nodes.map((node) =>
            node.id === existingMoonSvg.id
              ? {
                  ...node,
                  label: 'Earth to Moon distance',
                  description: 'Average Earth-Moon distance with scale cue and signal-delay detail.',
                  content,
                  status: 'active',
                }
              : node
          ),
          edges,
          'demo.update_svg'
        );
        addLog('realtime', 'success', 'Updated moon SVG artifact in place.');
        return;
      }

      clearCanvas();
      addNode({
        id: `moon_svg_${Date.now()}`,
        type: 'svg',
        label: 'Earth to Moon distance',
        description: 'Average Earth-Moon distance with a visual scale cue.',
        content,
        x: 130,
        y: 110,
        color: '#38bdf8',
        size: 1,
        status: 'active',
        visualStyle: 'source',
      });
      addLog('realtime', 'success', 'Created moon distance SVG artifact.');
      return;
    }

    if (/search my notes/i.test(command)) {
      addNode({
        id: `note_${Date.now()}`,
        type: 'note',
        label: 'Onboarding risk',
        content: 'Users may not understand the first voice command without visible examples.',
        x: 250,
        y: 340,
        color: '#ef4444',
        size: 1,
        status: 'risk',
        visualStyle: 'risk',
      });
      return;
    }

    if (/save this canvas/i.test(command)) {
      saveCurrentSnapshot('Hack Night architecture');
      return;
    }

    createDemoArchitecture();
  };

  const saveCurrentSnapshot = async (title = 'sayit canvas snapshot') => {
    const snapshot = await saveCanvasSnapshot(
      {
        id: `snapshot_${Date.now()}`,
        username,
        title,
        summary: `${nodes.length} nodes and ${edges.length} connections saved from sayit.`,
        nodes,
        edges,
        logs: logs.map((log) => ({
          id: log.id,
          message: log.text,
          timestamp: Date.now(),
          source: log.source === 'openai' || log.source === 'realtime' ? 'voice' : 'canvas',
        })),
        timestamp: Date.now(),
      },
      username
    );

    if (snapshot) {
      await saveNote(
        {
          id: `canvas_note_${Date.now()}`,
          title,
          content: `# ${title}\n\nSaved canvas with ${nodes.length} nodes and ${edges.length} connections.`,
          timestamp: Date.now(),
        },
        username
      );
      addLog('system', 'success', `Saved snapshot: ${title}`);
    }
  };

  const connectRealtime = async () => {
    if (!realtimeRef.current) {
      realtimeRef.current = new RealtimeService();
    }

    try {
      await realtimeRef.current.connect({
        model: 'gpt-realtime-2',
        voice: 'marin',
        reasoningEffort: 'low',
        audioElement: remoteAudioRef.current || undefined,
        onStatusChange: setRealtimeStatus,
        onError: (error) => addLog('realtime', 'error', error.message),
        onToolCall: async (toolCall) => {
          addLog('realtime', 'command', `Tool called: ${toolCall.name}`, toolCall.arguments);
        },
        onToolResult: (_toolCall, result) => {
          addLog(result.ok ? 'realtime' : 'system', result.ok ? 'success' : 'warn', result.message, result);
        },
        toolContext: {
          currentUsername: username,
          getCanvasState: () => canvasStateRef.current,
          replaceCanvasState: async (nextState, reason) => {
            replaceCanvas(nextState.nodes, nextState.edges, reason);
          },
          searchNotes,
          searchHistory: searchChatHistory,
          saveCanvasSnapshot: async (snapshot) => {
            await saveCanvasSnapshot(snapshot, username);
          },
          addLog: async (message, source = 'tool') => {
            addLog(source === 'knowledge' ? 'system' : 'realtime', source === 'knowledge' ? 'info' : 'command', message);
          },
        },
      });
      addLog('realtime', 'success', 'GPT-Realtime-2 voice session connected.');
    } catch {
      // Error details are already reported through onError.
    }
  };

  const disconnectRealtime = () => {
    realtimeRef.current?.disconnect();
    setRealtimeStatus('disconnected');
    addLog('realtime', 'warn', 'Realtime voice session disconnected.');
  };

  const toggleRealtime = () => {
    if (isRealtimeConnected || isRealtimeConnecting) {
      disconnectRealtime();
      return;
    }

    void connectRealtime();
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-black text-white font-mono flex">
      <KnowledgeRail
        username={username}
        onAsk={toggleRealtime}
        onOpenHistory={() => setShowHistory(true)}
        onOpenNotes={() => setShowNotes(true)}
        onOpenResearch={() => setShowSyllabus(true)}
        onOpenSettings={() => setShowSettings(true)}
      />

      <div className="relative min-w-0 flex-1 flex flex-col">
        <CanvasToolbar
          isVoiceConnected={isRealtimeConnected}
          isVoiceConnecting={isRealtimeConnecting}
          onCreateDemo={createDemoArchitecture}
          onAsk={toggleRealtime}
          onSaveSnapshot={() => saveCurrentSnapshot()}
          onClearCanvas={clearCanvas}
          onOpenHelp={() => setShowHelp((value) => !value)}
        />
        <div className="min-h-0 flex-1 flex">
          <CanvasWorkspace username={username} />
          <CanvasInspector username={username} />
        </div>

        <VoiceHelpMenu open={showHelp} onClose={() => setShowHelp(false)} onRunCommand={runDemoCommand} />
        <audio ref={remoteAudioRef} autoPlay className="hidden" />
      </div>

      <Suspense fallback={<div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />}>
        {showSettings && <SettingsModal config={config} setConfig={setConfig} onClose={() => setShowSettings(false)} />}
        {showHistory && (
          <HistoryModal username={username} onClose={() => setShowHistory(false)} onSelectChat={handleSelectChat} onNewChat={handleNewSession} />
        )}
        {showNotes && <NotesModal username={username} onClose={() => setShowNotes(false)} onSvgClick={setModalSvg} config={config} />}
        {showSyllabus && (
          <SyllabusModal username={username} onClose={() => setShowSyllabus(false)} config={config} onSvgClick={setModalSvg} onFork={handleSyllabusFork} />
        )}
        {showHive && <HiveModal username={username} onClose={() => setShowHive(false)} onSvgClick={setModalSvg} />}
        {modalSvg && <SvgModal content={modalSvg} onClose={() => setModalSvg(null)} />}
      </Suspense>
    </div>
  );
};

export default FlowWorkspace;
