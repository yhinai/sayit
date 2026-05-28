import {
  DEFAULT_CONFIG,
  VISUALIZATION_INSTRUCTION,
  SOCRATIC_SYSTEM_INSTRUCTION,
  MODELS,
  MODES
} from '../constants';
import { Message, AppConfig, Note, Attachment } from '../types';

type OpenAIContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

const OPENAI_CHAT_ENDPOINT = '/api/openai-chat';

export const callOpenAIWithSearch = async (
  prompt: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> => {
  let fullText = '';
  await streamOpenAI(
    { ...DEFAULT_CONFIG, model: MODELS.OPENAI_FAST },
    [],
    `Use the available context and answer this research query with concise citations if sources are present:\n\n${prompt}`,
    (chunk) => {
      fullText += chunk;
      onChunk(chunk);
    },
    signal,
    undefined,
    true
  );
  return fullText;
};

export const streamResponse = async (
  config: AppConfig,
  history: Message[],
  prompt: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal
) => {
  await streamOpenAI(config, history, prompt, onChunk, signal);
};

export const processDocument = async (config: AppConfig, attachment: Attachment): Promise<{ title: string, content: string }> => {
  if (attachment.type !== 'image') {
    return {
      title: attachment.name || 'Imported Document',
      content: `# ${attachment.name || 'Imported Document'}\n\nThis file was imported into sayit. OpenAI image/document extraction is currently enabled for images; PDF text extraction should be handled by a dedicated parser before sending content to OpenAI.`,
    };
  }

  const prompt = `Analyze the attached image. Extract useful text and structure it as Markdown. Return only JSON with this shape: {"title":"short title","content":"markdown content"}.`;
  const text = await completeOpenAI(config, [], prompt, [attachment]);
  return parseJsonObject(text, { title: 'Extracted Image', content: text });
};

export const generateTitle = async (config: AppConfig, content: string): Promise<string> => {
  try {
    const text = await completeOpenAI(
      { ...config, model: MODELS.OPENAI_FAST },
      [],
      `Generate a concise 3-5 word title. Return only the title.\n\n${content.substring(0, 600)}`
    );
    return text.trim().replace(/^["']|["']$/g, '') || 'Saved Note';
  } catch {
    return 'Saved Note';
  }
};

export const generateSyllabus = async (config: AppConfig, notes: Note[], onChunk: (text: string) => void, currentSyllabusJson?: string) => {
  if (notes.length === 0) {
    onChunk(JSON.stringify({ title: 'Empty Archives', modules: [] }));
    return;
  }

  const notesList = notes.map(n => `- Title: ${n.title}\n  Excerpt: ${n.content.substring(0, 300)}...`).join('\n');
  const prompt = currentSyllabusJson
    ? `Update this existing syllabus with any new concepts from the notes. Return only complete JSON.\n\nExisting Syllabus:\n${currentSyllabusJson}\n\nNotes:\n${notesList}`
    : `Create a structured study syllabus from these notes. Return only JSON with title and modules.\n\nNotes:\n${notesList}`;

  await streamOpenAI(
    { ...config, model: MODELS.OPENAI_FAST, systemInstruction: 'You are an expert curriculum designer. Return strict JSON only.' },
    [],
    prompt,
    onChunk
  );
};

export const generateAssessment = async (config: AppConfig, topic: string, notes: Note[], onChunk: (text: string) => void) => {
  const relevantNotes = notes
    .filter(n =>
      n.title.toLowerCase().includes(topic.toLowerCase()) ||
      n.content.toLowerCase().includes(topic.toLowerCase())
    )
    .slice(0, 5)
    .map(n => `- ${n.title}: ${n.content.substring(0, 300)}...`)
    .join('\n');

  const prompt = `Generate 5 multiple-choice questions about "${topic}" using the notes below. Return only a JSON array with id, question, options, correctAnswerIndex, and explanation.\n\n${relevantNotes}`;
  await streamOpenAI(
    { ...config, model: MODELS.OPENAI_FAST, systemInstruction: 'You are an expert examiner. Return strict JSON arrays only.' },
    [],
    prompt,
    onChunk
  );
};

async function completeOpenAI(
  config: AppConfig,
  history: Message[],
  prompt: string,
  attachments?: Attachment[],
  signal?: AbortSignal
) {
  let fullText = '';
  await streamOpenAI(config, history, prompt, (chunk) => {
    fullText += chunk;
  }, signal, attachments);
  return fullText;
}

async function streamOpenAI(
  config: AppConfig,
  history: Message[],
  prompt: string,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  explicitAttachments?: Attachment[],
  useSearch = false
) {
  const messages = buildOpenAIMessages(config, history, prompt, explicitAttachments);
  const response = await fetch(OPENAI_CHAT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model || MODELS.OPENAI_PRIMARY,
      messages,
      stream: true,
      useSearch,
    }),
    signal,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI Error: ${err}`);
  }

  await processOpenAIStream(response, onChunk);
}

function buildOpenAIMessages(
  config: AppConfig,
  history: Message[],
  prompt: string,
  explicitAttachments?: Attachment[]
) {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string | OpenAIContentPart[] }> = [
    { role: 'system', content: config.systemInstruction || getSystemInstruction(config) },
  ];

  for (const message of history) {
    if (message.role === 'system') continue;
    const attachments = message.attachments || [];
    messages.push({
      role: message.role === 'model' ? 'assistant' : 'user',
      content: buildContent(message.text, attachments),
    });
  }

  messages.push({
    role: 'user',
    content: buildContent(prompt, explicitAttachments || []),
  });

  return messages;
}

function buildContent(text: string, attachments: Attachment[]): string | OpenAIContentPart[] {
  const imageParts = attachments
    .filter((attachment) => attachment.type === 'image')
    .map((attachment): OpenAIContentPart => ({
      type: 'image_url',
      image_url: { url: `data:${attachment.mimeType};base64,${attachment.data}` },
    }));

  if (imageParts.length === 0) return text;
  return [{ type: 'text', text }, ...imageParts];
}

async function processOpenAIStream(response: Response, onChunk: (text: string) => void) {
  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      if (data === '[DONE]') continue;
      try {
        const json = JSON.parse(data);
        const content = json.choices?.[0]?.delta?.content;
        if (content) onChunk(content);
      } catch {
        // Ignore malformed SSE keepalive lines.
      }
    }
  }
}

function getSystemInstruction(config: AppConfig) {
  return config.mode === MODES.SOCRATIC ? SOCRATIC_SYSTEM_INSTRUCTION : VISUALIZATION_INSTRUCTION;
}

function parseJsonObject<T>(text: string, fallback: T): T {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return JSON.parse(match ? match[0] : text);
  } catch {
    return fallback;
  }
}
