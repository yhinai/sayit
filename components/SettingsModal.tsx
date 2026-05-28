import React from 'react';
import { AppConfig } from '../types';
import { MODELS, MODES, PROVIDERS } from '../constants';

interface SettingsModalProps {
  config: AppConfig;
  setConfig: (config: AppConfig) => void;
  onClose: () => void;
}

const fieldStyle = {
  backgroundColor: 'var(--bg-hover)',
  border: '1px solid var(--border-secondary)',
  color: 'var(--text-primary)'
};

const SettingsModal: React.FC<SettingsModalProps> = ({ config, setConfig, onClose }) => {
  const updateConfig = (patch: Partial<AppConfig>) => {
    setConfig({
      ...config,
      provider: PROVIDERS.OPENAI,
      apiKey: '',
      ...patch
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-md p-4 animate-fade-in modal-overlay">
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-8 rounded relative animate-slide-in-right"
        style={{
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-primary)',
          boxShadow: 'var(--shadow-lg)'
        }}
      >
        <div
          className="absolute top-0 left-0 w-full h-1"
          style={{ background: 'var(--gradient-primary)' }}
        />

        <h2
          className="text-xl mb-6 font-bold tracking-widest uppercase flex items-center gap-2"
          style={{ color: 'var(--text-primary)' }}
        >
          <i className="fa-solid fa-sliders text-sm" /> OpenAI Configuration
        </h2>

        <div className="space-y-6">
          <section className="space-y-4">
            <div
              className="text-xs uppercase tracking-widest font-bold border-b pb-2"
              style={{ color: 'var(--accent-cyan)', borderColor: 'var(--border-secondary)' }}
            >
              Core Model
            </div>

            <div>
              <label
                className="block text-xs uppercase tracking-wider mb-2"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Provider
              </label>
              <div
                className="w-full p-2 text-sm rounded-sm font-mono uppercase"
                style={fieldStyle}
              >
                OpenAI
              </div>
              <p className="text-[10px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
                API credentials are read from the server environment.
              </p>
            </div>

            <div>
              <label
                className="block text-xs uppercase tracking-wider mb-2"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Chat Model
              </label>
              <input
                type="text"
                value={config.model}
                onChange={(e) => updateConfig({ model: e.target.value })}
                placeholder={MODELS.OPENAI_PRIMARY}
                className="w-full p-2 text-sm outline-none rounded-sm"
                style={fieldStyle}
              />
            </div>

            <div>
              <label
                className="block text-xs uppercase tracking-wider mb-2"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Optional Base URL
              </label>
              <input
                type="text"
                value={config.baseUrl}
                onChange={(e) => updateConfig({ baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="w-full p-2 text-sm outline-none rounded-sm"
                style={fieldStyle}
              />
            </div>
          </section>

          <section className="space-y-4">
            <div
              className="text-xs uppercase tracking-widest font-bold border-b pb-2"
              style={{ color: 'var(--accent-purple)', borderColor: 'var(--border-secondary)' }}
            >
              Interaction
            </div>

            <div>
              <label
                className="block text-xs uppercase tracking-wider mb-2"
                style={{ color: 'var(--text-tertiary)' }}
              >
                Mode
              </label>
              <select
                value={config.mode}
                onChange={(e) => updateConfig({ mode: e.target.value as AppConfig['mode'] })}
                className="w-full p-2 text-sm outline-none rounded-sm"
                style={fieldStyle}
              >
                <option value={MODES.DIRECT}>Direct</option>
                <option value={MODES.SOCRATIC}>Socratic</option>
              </select>
            </div>

            <div>
              <label
                className="block text-xs uppercase tracking-wider mb-2"
                style={{ color: 'var(--text-tertiary)' }}
              >
                System Instruction
              </label>
              <textarea
                value={config.systemInstruction || ''}
                onChange={(e) => updateConfig({ systemInstruction: e.target.value })}
                placeholder="Optional instruction for research chat responses."
                className="w-full min-h-24 p-2 text-sm outline-none rounded-sm resize-y"
                style={fieldStyle}
              />
            </div>
          </section>

          <section className="space-y-4">
            <div
              className="text-xs uppercase tracking-widest font-bold border-b pb-2"
              style={{ color: 'var(--accent-amber)', borderColor: 'var(--border-secondary)' }}
            >
              Realtime Voice
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  className="block text-xs uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  Realtime Model
                </label>
                <div className="p-2 text-sm rounded-sm font-mono" style={fieldStyle}>
                  {MODELS.OPENAI_REALTIME}
                </div>
              </div>

              <div>
                <label
                  className="block text-xs uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  Voice
                </label>
                <div className="p-2 text-sm rounded-sm font-mono" style={fieldStyle}>
                  marin
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-8 flex justify-end gap-4">
          <button
            onClick={onClose}
            className="px-6 py-2 transition-all text-xs uppercase tracking-widest font-bold hover:opacity-80"
            style={{
              backgroundColor: 'var(--text-primary)',
              color: 'var(--bg-primary)',
              border: '1px solid var(--text-primary)'
            }}
          >
            Confirm Sequence
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
