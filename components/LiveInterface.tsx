import React, { useState } from 'react';
import { AppConfig } from '../types';

export interface VoiceCommandHandlers {
  onNewSession?: () => void;
  onToggleMode?: () => void;
  onToggleTheme?: () => void;
  onToggleDeepResearch?: () => void;
  onShowHistory?: () => void;
  onShowNotes?: () => void;
  onShowSettings?: () => void;
  onShowSyllabus?: () => void;
  onShowHive?: () => void;
  onStop?: () => void;
  onSendMessage?: (message: string) => void;
  onTriggerVisual?: (concept: string) => void;
  onLogout?: () => void;
}

interface LiveInterfaceProps {
  config: AppConfig;
  onClose: () => void;
  username: string;
  handlers: VoiceCommandHandlers;
  currentMode?: 'direct' | 'socratic';
  isDeepResearch?: boolean;
}

const LiveInterface: React.FC<LiveInterfaceProps> = ({
  onClose,
  handlers,
  currentMode,
  isDeepResearch,
}) => {
  const [command, setCommand] = useState('');
  const [lastCommand, setLastCommand] = useState('OpenAI Realtime is available in the sayit canvas workspace.');

  const submitCommand = (event: React.FormEvent) => {
    event.preventDefault();
    const text = command.trim();
    if (!text) return;
    setLastCommand(`Sent: ${text}`);
    handlers.onSendMessage?.(text);
    setCommand('');
  };

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[min(560px,calc(100vw-2rem))] pointer-events-auto">
      <div className="rounded-2xl border border-white/10 bg-black/90 shadow-2xl shadow-black/50 backdrop-blur-xl p-3">
        <div className="flex items-center gap-3">
          <div className="relative h-3 w-3 shrink-0">
            <div className="absolute inset-0 rounded-full bg-cyan-400 opacity-75 animate-ping" />
            <div className="relative h-3 w-3 rounded-full bg-cyan-300" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-white/90">
              OpenAI Voice Console
            </div>
            <div className="truncate text-[10px] text-white/45">
              Mode: {currentMode || 'direct'} · Research: {isDeepResearch ? 'on' : 'off'} · {lastCommand}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white transition-colors"
            title="Close voice console"
          >
            <i className="fa-solid fa-xmark text-xs" />
          </button>
        </div>

        <form onSubmit={submitCommand} className="mt-3 flex gap-2">
          <input
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            placeholder="Type an OpenAI command fallback..."
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none placeholder:text-white/30 focus:border-cyan-400/60"
          />
          <button
            type="submit"
            className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-cyan-200 hover:bg-cyan-400 hover:text-black transition-colors"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
};

export default LiveInterface;
