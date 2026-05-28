# sayit OpenAI-only plan note

This file replaces the old multi-provider planning scratchpad.

sayit now targets the Cerebral Valley / OpenAI Voice Hack Night with an OpenAI-only stack:

- `gpt-realtime-2` for realtime speech, reasoning, and tool calls.
- `gpt-realtime-whisper` only if live captions are added later.
- OpenAI chat completions through the server-side `/api/openai-chat` proxy.
- OpenAI Realtime through the server-side `/api/realtime-session` SDP bridge.

No non-OpenAI model provider is part of the current implementation plan.
