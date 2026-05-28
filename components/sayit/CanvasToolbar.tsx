import React from 'react';

interface CanvasToolbarProps {
  isVoiceConnected: boolean;
  isVoiceConnecting: boolean;
  onCreateDemo: () => void;
  onAsk: () => void;
  onSaveSnapshot: () => void;
  onClearCanvas: () => void;
  onOpenHelp: () => void;
}

const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  isVoiceConnected,
  isVoiceConnecting,
  onCreateDemo,
  onAsk,
  onSaveSnapshot,
  onClearCanvas,
  onOpenHelp,
}) => {
  return (
    <header className="h-14 shrink-0 border-b border-white/10 bg-zinc-950/95 backdrop-blur-xl flex items-center justify-between px-4 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <div>
          <h1 className="text-lg font-black tracking-tight text-white leading-none">sayit</h1>
          <div className="text-[9px] uppercase tracking-[0.22em] text-white/35 mt-1">voice to canvas workspace</div>
        </div>
        <div className="hidden md:flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1">
          <button type="button" className={toolButtonClass} title="Select">
            <i className="fa-solid fa-arrow-pointer" />
          </button>
          <button type="button" className={toolButtonClass} title="Pan">
            <i className="fa-solid fa-hand" />
          </button>
          <button type="button" onClick={onCreateDemo} className={toolButtonClass} title="Add demo architecture">
            <i className="fa-solid fa-diagram-project" />
          </button>
          <button type="button" onClick={onClearCanvas} className={toolButtonClass} title="Clear canvas">
            <i className="fa-solid fa-trash-can" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={onOpenHelp} className={secondaryButtonClass} title="Demo commands">
          <i className="fa-solid fa-circle-question" />
          <span className="hidden sm:inline">Help</span>
        </button>
        <button type="button" onClick={onSaveSnapshot} className={secondaryButtonClass} title="Save snapshot">
          <i className="fa-solid fa-floppy-disk" />
          <span className="hidden sm:inline">Save</span>
        </button>
        <button
          type="button"
          onClick={onAsk}
          className={`h-9 rounded-lg px-3 text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${
            isVoiceConnected
              ? 'border border-emerald-400/50 bg-emerald-400/10 text-emerald-200'
              : isVoiceConnecting
                ? 'border border-cyan-300/50 bg-cyan-300/10 text-cyan-100'
              : 'border border-cyan-400/50 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/20'
          }`}
          title={isVoiceConnected || isVoiceConnecting ? 'Stop voice' : 'Start voice'}
        >
          <i className={`fa-solid ${isVoiceConnected ? 'fa-wave-square' : 'fa-microphone-lines'} ${isVoiceConnecting ? 'animate-pulse' : ''}`} />
          {isVoiceConnecting ? 'Connecting' : isVoiceConnected ? 'Live' : 'Ask'}
        </button>
      </div>
    </header>
  );
};

const toolButtonClass =
  'h-8 w-8 rounded-md text-white/45 hover:bg-white/10 hover:text-white transition-colors flex items-center justify-center';

const secondaryButtonClass =
  'h-9 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-bold uppercase tracking-wider text-white/55 hover:border-white/20 hover:bg-white/[0.07] hover:text-white transition-colors flex items-center gap-2';

export default CanvasToolbar;
