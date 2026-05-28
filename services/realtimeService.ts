import {
  dispatchRealtimeTool,
  parseRealtimeToolArguments,
  REALTIME_TOOL_DEFINITIONS,
  RealtimeToolContext,
  RealtimeToolResult,
} from './realtimeTools';

export type RealtimeConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnecting' | 'disconnected' | 'error';

export interface RealtimeToolCall {
  callId: string;
  name: string;
  arguments: unknown;
}

export interface RealtimeServiceOptions {
  sessionEndpoint?: string;
  model?: string;
  voice?: string;
  reasoningEffort?: 'low' | 'medium' | 'high';
  instructions?: string;
  toolContext?: RealtimeToolContext;
  audioElement?: HTMLAudioElement;
  onStatusChange?: (status: RealtimeConnectionStatus) => void;
  onEvent?: (event: Record<string, unknown>) => void;
  onToolCall?: (toolCall: RealtimeToolCall) => void | Promise<void>;
  onToolResult?: (toolCall: RealtimeToolCall, result: RealtimeToolResult) => void;
  onError?: (error: Error) => void;
}

export class RealtimeService {
  private peerConnection?: RTCPeerConnection;
  private dataChannel?: RTCDataChannel;
  private localStream?: MediaStream;
  private status: RealtimeConnectionStatus = 'idle';
  private readonly argumentBuffers = new Map<string, string>();
  private readonly handledToolCallIds = new Set<string>();

  async connect(options: RealtimeServiceOptions = {}): Promise<void> {
    if (this.status === 'connecting' || this.status === 'connected') return;

    const sessionEndpoint = options.sessionEndpoint || '/api/realtime-session';
    this.setStatus('connecting', options);

    try {
      const peerConnection = new RTCPeerConnection();
      const dataChannel = peerConnection.createDataChannel('oai-events');
      const localStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      this.peerConnection = peerConnection;
      this.dataChannel = dataChannel;
      this.localStream = localStream;

      for (const track of localStream.getTracks()) {
        peerConnection.addTrack(track, localStream);
      }

      peerConnection.ontrack = (event) => {
        if (options.audioElement && event.streams[0]) {
          options.audioElement.srcObject = event.streams[0];
        }
      };

      dataChannel.onopen = () => {
        this.setStatus('connected', options);
        this.sendSessionUpdate(options);
      };
      dataChannel.onmessage = (event) => {
        void this.handleServerEvent(event.data, options);
      };
      dataChannel.onerror = () => {
        options.onError?.(new Error('Realtime data channel error.'));
      };
      dataChannel.onclose = () => {
        this.setStatus('disconnected', options);
      };

      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      const answerSdp = await requestRealtimeAnswer(sessionEndpoint, offer.sdp || '', {
        model: options.model || 'gpt-realtime-2',
        voice: options.voice || 'marin',
        reasoningEffort: options.reasoningEffort || 'low',
      });

      await peerConnection.setRemoteDescription({ type: 'answer', sdp: answerSdp });
    } catch (error) {
      this.setStatus('error', options);
      options.onError?.(toError(error));
      this.disconnect();
      throw error;
    }
  }

  disconnect(): void {
    this.setStatus('disconnecting');
    this.dataChannel?.close();
    this.peerConnection?.close();
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.dataChannel = undefined;
    this.peerConnection = undefined;
    this.localStream = undefined;
    this.argumentBuffers.clear();
    this.handledToolCallIds.clear();
    this.setStatus('disconnected');
  }

  sendToolOutput(callId: string, output: unknown): void {
    this.sendClientEvent({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: JSON.stringify(output),
      },
    });
    this.sendClientEvent({ type: 'response.create' });
  }

  sendUserText(text: string): void {
    this.sendClientEvent({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text }],
      },
    });
    this.sendClientEvent({ type: 'response.create' });
  }

  private sendSessionUpdate(options: RealtimeServiceOptions): void {
    this.sendClientEvent({
      type: 'session.update',
      session: {
        type: 'realtime',
        model: options.model || 'gpt-realtime-2',
        instructions: options.instructions || DEFAULT_REALTIME_INSTRUCTIONS,
        audio: {
          output: { voice: options.voice || 'marin' },
        },
        reasoning: {
          effort: options.reasoningEffort || 'low',
        },
        tools: REALTIME_TOOL_DEFINITIONS,
        tool_choice: 'auto',
      },
    });
  }

  private async handleServerEvent(rawData: unknown, options: RealtimeServiceOptions): Promise<void> {
    const event = parseServerEvent(rawData);
    if (!event) return;

    options.onEvent?.(event);

    const eventType = String(event.type || '');
    if (eventType === 'response.function_call_arguments.delta') {
      const callId = getCallId(event);
      const delta = String(event.delta || '');
      if (callId && delta) {
        this.argumentBuffers.set(callId, `${this.argumentBuffers.get(callId) || ''}${delta}`);
      }
      return;
    }

    if (eventType === 'response.function_call_arguments.done') {
      const toolCall = this.toolCallFromArgumentsDone(event);
      if (toolCall) {
        await this.handleToolCall(toolCall, options);
      }
      return;
    }

    if (eventType === 'response.done') {
      const toolCalls = extractToolCallsFromResponse(event);
      for (const toolCall of toolCalls) {
        await this.handleToolCall(toolCall, options);
      }
    }
  }

  private toolCallFromArgumentsDone(event: Record<string, unknown>): RealtimeToolCall | null {
    const callId = getCallId(event);
    const name = typeof event.name === 'string' ? event.name : undefined;
    if (!callId || !name) return null;

    const rawArguments = typeof event.arguments === 'string'
      ? event.arguments
      : this.argumentBuffers.get(callId) || '{}';
    this.argumentBuffers.delete(callId);

    return {
      callId,
      name,
      arguments: parseRealtimeToolArguments(rawArguments),
    };
  }

  private async handleToolCall(toolCall: RealtimeToolCall, options: RealtimeServiceOptions): Promise<void> {
    if (this.handledToolCallIds.has(toolCall.callId)) return;
    this.handledToolCallIds.add(toolCall.callId);

    await options.onToolCall?.(toolCall);
    if (!options.toolContext) return;

    try {
      const result = await dispatchRealtimeTool(toolCall.name, toolCall.arguments, options.toolContext);
      options.onToolResult?.(toolCall, result);
      this.sendToolOutput(toolCall.callId, result);
    } catch (error) {
      const result: RealtimeToolResult = {
        ok: false,
        message: toError(error).message,
      };
      options.onToolResult?.(toolCall, result);
      this.sendToolOutput(toolCall.callId, result);
    }
  }

  private sendClientEvent(event: Record<string, unknown>): void {
    if (this.dataChannel?.readyState !== 'open') return;
    this.dataChannel.send(JSON.stringify(event));
  }

  private setStatus(status: RealtimeConnectionStatus, options?: Pick<RealtimeServiceOptions, 'onStatusChange'>): void {
    this.status = status;
    options?.onStatusChange?.(status);
  }
}

export async function requestRealtimeAnswer(
  sessionEndpoint: string,
  offerSdp: string,
  session: { model: string; voice: string; reasoningEffort: string },
): Promise<string> {
  const response = await fetch(sessionEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sdp: offerSdp,
      model: session.model,
      voice: session.voice,
      reasoning_effort: session.reasoningEffort,
      tools: REALTIME_TOOL_DEFINITIONS,
    }),
  });

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      detail = typeof errBody?.error === 'string' ? errBody.error : JSON.stringify(errBody?.error ?? errBody);
    } catch {
      detail = await response.text().catch(() => '');
    }
    throw new Error(`Realtime session failed: ${response.status} ${detail}`.trim());
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    if (typeof data.sdp === 'string') return data.sdp;
    if (typeof data.answer === 'string') return data.answer;
  }

  return response.text();
}

export const DEFAULT_REALTIME_INSTRUCTIONS = `You are sayit, a realtime voice interface for building diagrams and searching local knowledge.

Prioritize visible actions over explanations.
When the user asks to show, visualize, illustrate, explain visually, compare scale, or answer a spatial/scientific question like distance or size, call compose_diagram with one svg node whose content is complete, self-contained SVG markup. Do not represent those requests as plain note nodes.
SVG content should use a 16:9 viewBox, clear labels, a scale cue, and meaningful colors. It must be self-contained with no external image or font dependencies.
When the user asks to refine, improve, animate, update, or change an existing visual artifact, call modify_canvas with operation update, target the existing svg/image/text node by label, and provide the full replacement content. Do not create a duplicate visual node.
When the user asks for a new architecture diagram, project layout, graph, or multi-node flow, call compose_diagram with graph node types and edges.
When the user asks to edit, move, connect, color, or clear existing canvas content, call modify_canvas.
When the user asks to find, search, recall, or pin BetterSearch memory, call search_knowledge. BetterSearch memory includes local notes and prior chat history.
When the user asks to save or archive the current canvas, call save_snapshot.
Use one schema-constrained tool call for each coherent user intent.
For vague architecture requests, choose a clean default layout without asking follow-up questions.
Ask a clarification only when a label is missing or ambiguous and a wrong action would damage the canvas.
After tools complete, give one short spoken confirmation.
Do not narrate internal reasoning.`;

function parseServerEvent(rawData: unknown): Record<string, unknown> | null {
  if (typeof rawData !== 'string') return null;
  try {
    const parsed = JSON.parse(rawData);
    return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function getCallId(event: Record<string, unknown>): string | undefined {
  return typeof event.call_id === 'string'
    ? event.call_id
    : typeof event.callId === 'string'
      ? event.callId
      : undefined;
}

function extractToolCallsFromResponse(event: Record<string, unknown>): RealtimeToolCall[] {
  const response = event.response as { output?: unknown[] } | undefined;
  const output = Array.isArray(response?.output) ? response.output : [];
  const toolCalls: RealtimeToolCall[] = [];

  for (const item of output) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (record.type !== 'function_call') continue;
    const callId = getCallId(record);
    const name = typeof record.name === 'string' ? record.name : undefined;
    if (!callId || !name) continue;
    toolCalls.push({
      callId,
      name,
      arguments: parseRealtimeToolArguments(record.arguments),
    });
  }

  return toolCalls;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
