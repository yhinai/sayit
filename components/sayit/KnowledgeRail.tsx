import React from 'react';

interface KnowledgeRailProps {
  username: string;
  onAsk: () => void;
  onOpenHistory: () => void;
  onOpenNotes: () => void;
  onOpenResearch: () => void;
  onOpenSettings: () => void;
}

const railItems = [
  { id: 'ask', icon: 'fa-comments', label: 'Ask' },
  { id: 'notes', icon: 'fa-note-sticky', label: 'Notes' },
  { id: 'history', icon: 'fa-clock-rotate-left', label: 'History' },
  { id: 'research', icon: 'fa-microscope', label: 'Research' },
] as const;

const KnowledgeRail: React.FC<KnowledgeRailProps> = ({
  username,
  onAsk,
  onOpenHistory,
  onOpenNotes,
  onOpenResearch,
  onOpenSettings,
}) => {
  const handlers: Record<(typeof railItems)[number]['id'], () => void> = {
    ask: onAsk,
    notes: onOpenNotes,
    history: onOpenHistory,
    research: onOpenResearch,
  };

  return (
    <aside className="w-[76px] shrink-0 border-r border-white/10 bg-black/80 backdrop-blur-xl flex flex-col items-center py-3 z-20">
      <div className="h-11 w-11 rounded-xl border border-cyan-400/40 bg-cyan-400/10 text-cyan-200 flex items-center justify-center font-black tracking-tighter">
        s
      </div>
      <div className="mt-2 max-w-[56px] truncate text-[9px] uppercase tracking-widest text-white/35" title={username}>
        {username}
      </div>

      <nav className="mt-7 flex flex-col gap-2">
        {railItems.map((item) => (
          <button
            key={item.id}
            onClick={handlers[item.id]}
            className="group h-12 w-12 rounded-lg border border-transparent text-white/45 hover:border-white/15 hover:bg-white/5 hover:text-white transition-all flex flex-col items-center justify-center gap-1"
            title={item.label}
          >
            <i className={`fa-solid ${item.icon} text-sm`} />
            <span className="text-[8px] uppercase tracking-wider opacity-70">{item.label}</span>
          </button>
        ))}
      </nav>

      <button
        onClick={onOpenSettings}
        className="mt-auto h-10 w-10 rounded-lg text-white/40 hover:bg-white/5 hover:text-white transition-colors"
        title="Settings"
      >
        <i className="fa-solid fa-gear" />
      </button>
    </aside>
  );
};

export default KnowledgeRail;
