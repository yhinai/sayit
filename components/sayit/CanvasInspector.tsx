import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getCanvasSnapshots, getChatSessions, getHiveTransmissions, getNotes } from '../../services/dbService';
import { useCanvas } from '../../context/CanvasContext';

interface CanvasInspectorProps {
  username: string;
}

const CanvasInspector: React.FC<CanvasInspectorProps> = ({ username }) => {
  const { nodes, edges, logs } = useCanvas();
  const snapshots = useLiveQuery(() => getCanvasSnapshots(username), [username]) || [];
  const notes = useLiveQuery(() => getNotes(username), [username]) || [];
  const chats = useLiveQuery(() => getChatSessions(username), [username]) || [];
  const inbox = useLiveQuery(() => getHiveTransmissions(username), [username]) || [];
  const latestNode = nodes[nodes.length - 1];
  const latestNodeBody = latestNode?.content || latestNode?.description;

  return (
    <aside className="hidden xl:flex w-80 shrink-0 border-l border-white/10 bg-zinc-950/92 backdrop-blur-xl flex-col">
      <section className="border-b border-white/10 p-4">
        <div className="text-[10px] uppercase tracking-[0.24em] text-white/35">Selection</div>
        {latestNode ? (
          <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">{latestNode.label}</div>
                <div className="mt-1 text-[10px] uppercase tracking-widest text-white/35">{latestNode.type}</div>
              </div>
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: latestNode.color || '#22d3ee' }} />
            </div>
            {latestNodeBody && <p className="mt-3 line-clamp-4 text-xs leading-5 text-white/60">{latestNodeBody}</p>}
          </div>
        ) : (
          <div className="mt-3 text-sm text-white/45">Create or select a node to inspect it here.</div>
        )}
      </section>

      <section className="border-b border-white/10 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-[0.24em] text-white/35">BetterSearch Memory</div>
          <span className="text-[10px] text-cyan-200/70">live</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <Metric label="Notes" value={notes.length} compact />
          <Metric label="Chats" value={chats.length} compact />
          <Metric label="Inbox" value={inbox.length} compact />
          <Metric label="Shots" value={snapshots.length} compact />
        </div>
        <div className="mt-3 space-y-2">
          <MemoryItem icon="fa-note-sticky" label="Latest note" value={notes[0]?.title} />
          <MemoryItem icon="fa-comments" label="Latest chat" value={chats[0]?.title} />
          <MemoryItem icon="fa-inbox" label="Latest inbox" value={inbox[0]?.title} />
        </div>
      </section>

      <section className="min-h-0 flex-1 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-[0.24em] text-white/35">Action Log</div>
          <span className="text-[10px] text-white/30">{logs.length}</span>
        </div>
        <div className="space-y-2 overflow-y-auto pr-1 max-h-[calc(100vh-270px)]">
          {logs.slice(0, 18).map((log) => (
            <div key={log.id} className="rounded border border-white/10 bg-black/30 p-2">
              <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-wider text-white/30">
                <span>{log.source}</span>
                <span>{log.timestamp}</span>
              </div>
              <div className="mt-1 text-xs text-white/70">{log.text || log.message}</div>
            </div>
          ))}
        </div>
      </section>
    </aside>
  );
};

function Metric({ label, value, compact = false }: { label: string; value: number; compact?: boolean }) {
  return (
    <div className={`rounded-lg border border-white/10 bg-white/[0.03] ${compact ? 'p-2' : 'p-3'}`}>
      <div className={`${compact ? 'text-sm' : 'text-lg'} font-bold text-white`}>{value}</div>
      <div className="mt-1 text-[9px] uppercase tracking-widest text-white/35">{label}</div>
    </div>
  );
}

function MemoryItem({ icon, label, value }: { icon: string; label: string; value?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2 py-2">
      <i className={`fa-solid ${icon} w-4 text-center text-white/35`} />
      <div className="min-w-0">
        <div className="text-[9px] uppercase tracking-widest text-white/30">{label}</div>
        <div className="truncate text-xs text-white/70">{value || 'None yet'}</div>
      </div>
    </div>
  );
}

export default CanvasInspector;
