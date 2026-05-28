# sayit

sayit is an OpenAI-only, canvas-first workspace for the OpenAI Voice Hack Night demo.

The core interaction is:

```text
Speak an idea -> GPT-Realtime-2 calls tools -> the canvas updates -> the result is saved as local knowledge
```

## Features

- Draw.io-style flow canvas for systems, notes, risks, and research cards.
- OpenAI Realtime voice control using `gpt-realtime-2`.
- Four schema-constrained realtime tools:
  - `compose_diagram`
  - `modify_canvas`
  - `search_knowledge`
  - `save_snapshot`
- Local-first notes, chat history, and canvas snapshots with Dexie.
- Server-side OpenAI chat proxy at `/api/openai-chat`.
- Server-side OpenAI Realtime SDP bridge at `/api/realtime-session`.

## Configuration

Create `.env` with:

```bash
OPENAI_API_KEY=...
OPENAI_REALTIME_MODEL=gpt-realtime-2
OPENAI_REALTIME_VOICE=marin
OPENAI_REALTIME_REASONING_EFFORT=low
```

The OpenAI API key is read only by the Vite dev middleware/server process. It is not injected into the browser bundle.

## Development

```bash
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

## Build

```bash
npm run build
```
