import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        strictPort: true,
        host: '0.0.0.0',
      },
      plugins: [react(), openAIChatPlugin(env), realtimeSessionPlugin(env)],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});

function openAIChatPlugin(env: Record<string, string>) {
  return {
    name: 'sayit-openai-chat',
    configureServer(server: any) {
      server.middlewares.use('/api/openai-chat', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }

        const apiKey = env.OPENAI_API_KEY;
        if (!apiKey) {
          sendJson(res, 500, { error: 'OPENAI_API_KEY is not configured.' });
          return;
        }

        let payload: OpenAIChatProxyRequest;
        try {
          payload = JSON.parse(await readRequestBody(req) || '{}');
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON body.' });
          return;
        }

        if (!Array.isArray(payload.messages)) {
          sendJson(res, 400, { error: 'Missing messages array.' });
          return;
        }

        const upstreamBody: Record<string, unknown> = {
          model: payload.model || env.OPENAI_CHAT_MODEL || 'gpt-4.1-mini',
          messages: payload.messages,
          stream: payload.stream !== false,
        };

        if (payload.useSearch) {
          upstreamBody.web_search_options = {};
        }

        const openAIResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(upstreamBody),
        });

        res.statusCode = openAIResponse.status;
        res.setHeader(
          'Content-Type',
          openAIResponse.headers.get('Content-Type') || (upstreamBody.stream ? 'text/event-stream' : 'application/json')
        );

        const responseBody = await openAIResponse.text();
        res.end(responseBody);
      });
    },
  };
}

function realtimeSessionPlugin(env: Record<string, string>) {
  return {
    name: 'sayit-realtime-session',
    configureServer(server: any) {
      server.middlewares.use('/api/realtime-session', async (req: any, res: any) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }

        const apiKey = env.OPENAI_API_KEY;
        if (!apiKey) {
          sendJson(res, 500, { error: 'OPENAI_API_KEY is not configured.' });
          return;
        }

        const body = await readRequestBody(req);
        const payload = JSON.parse(body || '{}');
        const model = payload.model || env.OPENAI_REALTIME_MODEL || 'gpt-realtime-2';

        if (!payload.sdp || typeof payload.sdp !== 'string') {
          console.error('[realtime-session] Missing SDP offer in request body.');
          sendJson(res, 400, { error: 'Missing SDP offer from browser.' });
          return;
        }

        const endpoint = `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(model)}`;
        const openAIResponse = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/sdp',
          },
          body: payload.sdp,
        });

        const answer = await openAIResponse.text();
        if (!openAIResponse.ok) {
          console.error(`[realtime-session] OpenAI ${openAIResponse.status}:`, answer);
          res.statusCode = openAIResponse.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: answer }));
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/sdp');
        res.end(answer);
      });
    },
  };
}

interface OpenAIChatProxyRequest {
  model?: string;
  messages?: unknown[];
  stream?: boolean;
  useSearch?: boolean;
}

function sendJson(res: any, statusCode: number, body: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readRequestBody(req: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}
