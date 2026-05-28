interface RealtimeSessionRequest {
  sdp?: string;
  model?: string;
}

interface ServerRequest {
  method?: string;
  body?: RealtimeSessionRequest;
}

interface ServerResponse {
  status: (code: number) => ServerResponse;
  json: (body: unknown) => void;
  send: (body: string) => void;
  setHeader?: (name: string, value: string) => void;
}

const DEFAULT_MODEL = 'gpt-realtime-2';

// Vite does not serve this file by itself. Deploy it with a serverless host
// that supports root /api functions, or mirror this handler in your dev server.
export default async function realtimeSessionHandler(req: ServerRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'OPENAI_API_KEY is not configured on the server.' });
    return;
  }

  const { sdp, model } = req.body || {};
  if (!sdp) {
    res.status(400).json({ error: 'Missing WebRTC offer SDP.' });
    return;
  }

  const realtimeModel = model || DEFAULT_MODEL;
  const endpoint = process.env.OPENAI_REALTIME_URL || `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(realtimeModel)}`;
  const openAIResponse = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/sdp',
    },
    body: sdp,
  });

  const answer = await openAIResponse.text();
  if (!openAIResponse.ok) {
    res.status(openAIResponse.status).json({ error: answer });
    return;
  }

  res.setHeader?.('Content-Type', 'application/sdp');
  res.status(200).send(answer);
}
