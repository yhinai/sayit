import React from 'react';

interface VoiceHelpMenuProps {
  open: boolean;
  onClose: () => void;
  onRunCommand: (command: string) => void;
}

const demoCommands = [
  'Create a React app, API server, Postgres database, and Stripe payments provider.',
  'Show me how far the moon is.',
  'Make the moon SVG more detailed.',
  'Connect the React app to the API, the API to Postgres, and the API to Stripe.',
  'Move the API server to the center and make Postgres green.',
  'Search my notes for onboarding risks and add the top risk as a red note.',
  'Save this canvas as Hack Night architecture.',
];

const VoiceHelpMenu: React.FC<VoiceHelpMenuProps> = ({ open, onClose, onRunCommand }) => {
  if (!open) return null;

  return (
    <div className="absolute right-4 top-16 z-40 w-[min(420px,calc(100vw-2rem))] rounded-xl border border-white/15 bg-zinc-950/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-white">Demo commands</div>
          <div className="mt-1 text-xs text-white/45">Click one to test the same dispatcher used by voice.</div>
        </div>
        <button type="button" onClick={onClose} className="text-white/45 hover:text-white" title="Close">
          <i className="fa-solid fa-xmark" />
        </button>
      </div>

      <div className="mt-4 space-y-2">
        {demoCommands.map((command) => (
          <button
            key={command}
            type="button"
            onClick={() => onRunCommand(command)}
            className="w-full rounded-lg border border-white/10 bg-white/[0.03] p-3 text-left text-xs leading-5 text-white/75 hover:border-cyan-400/40 hover:bg-cyan-400/10 hover:text-white transition-colors"
          >
            {command}
          </button>
        ))}
      </div>
    </div>
  );
};

export default VoiceHelpMenu;
