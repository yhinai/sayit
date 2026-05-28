
export const MODELS = {
  OPENAI_PRIMARY: 'gpt-5.5',
  OPENAI_FAST: 'gpt-5.4-mini',
  OPENAI_REALTIME: 'gpt-realtime-2',
  OPENAI_REALTIME_TRANSCRIBE: 'gpt-realtime-whisper',
  OPENAI_IMAGE: 'gpt-image-1',
};

export const PROVIDERS = {
  OPENAI: 'openai',
};

export const MODES = {
  DIRECT: 'direct',
  SOCRATIC: 'socratic'
} as const;

export const DEFAULT_CONFIG = {
  provider: PROVIDERS.OPENAI,
  apiKey: '',
  baseUrl: '',
  model: MODELS.OPENAI_PRIMARY,
  mode: MODES.DIRECT,
  systemInstruction: '',
};

export const VISUALIZATION_INSTRUCTION = `You are a visually thinking AI inside sayit. Help the user reason clearly, and when visual structure matters, describe diagrams in a way that can be mapped onto the canvas. Keep answers concise and action-oriented.`;

export const SOCRATIC_SYSTEM_INSTRUCTION = `You are a Socratic Tutor and Mentor inside sayit. Guide the user through questions and careful reasoning. If the user gives an attempted answer, briefly evaluate it before asking the next useful question.`;
