import React, { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DEFAULT_CONFIG, MODES, MODELS, PROVIDERS } from '../constants';
import { Message, AppConfig, Attachment } from '../types';
import { streamResponse, generateTitle } from '../services/llmService';
import { planResearch, executeStep, AgentStep } from '../services/agentService';
import { createChatSession, saveMessage, getMessagesByChatId, updateChatTitle, saveNote, getChatSessions, getHiveTransmissions } from '../services/dbService';
import { useTheme } from './ThemeProvider';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { CanvasProvider } from '../context/CanvasContext';
import FlowWorkspace from './sayit/FlowWorkspace';

interface ChatInterfaceProps {
  username: string;
  onLogout: () => void;
}

const normalizeConfig = (config: AppConfig): AppConfig => {
  const staleModels = new Set([
    'gemini-3-pro-preview',
    'gemini-3-flash-preview',
    'gemini-3.1-pro-preview',
    'gemini-3.1-flash-lite',
  ]);

  return {
    ...config,
    provider: PROVIDERS.OPENAI,
    apiKey: '',
    model: !config.model || staleModels.has(config.model) ? MODELS.OPENAI_PRIMARY : config.model,
  };
};

const ChatInterface: React.FC<ChatInterfaceProps> = ({ username }) => {
  const queryClient = useQueryClient(); // Keep for mutation logic if needed, or remove if unused 
  const { toggleTheme } = useTheme();
  const [input, setInput] = useState('');
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // Abort Controller for stopping generation
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load config
  const [config, setConfig] = useState<AppConfig>(() => {
    const saved = localStorage.getItem('bettersearch_config');
    const parsed = saved ? JSON.parse(saved) : DEFAULT_CONFIG;
    return normalizeConfig(parsed);
  });

  // Save config whenever it changes
  useEffect(() => {
    localStorage.setItem('bettersearch_config', JSON.stringify(config));
  }, [config]);

  // Start new session on mount if none, or if user changed
  useEffect(() => {
    // When username changes, we should look for the most recent session or create a new one
    // Async check in effect
    getChatSessions(username).then(sessions => {
      if (sessions.length > 0) {
        setCurrentChatId(sessions[0].id);
      } else {
        handleNewSession();
      }
    });
  }, [username]);

  // Close any open modal
  const closeAllModals = () => {
    // FlowWorkspace owns docked panels and modal state.
  };

  const handleNewSession = async () => {
    handleStop(); // Stop any pending generation
    const newSession = await createChatSession(username);
    setCurrentChatId(newSession.id);
    // queryClient.invalidateQueries({ queryKey: ['sessions', username] }); -> Not needed with LiveQuery
    // queryClient.setQueryData(['messages', newSession.id], []); -> Not needed
  };

  const handleSelectChat = (chatId: string) => {
    handleStop(); // Stop active gen
    setCurrentChatId(chatId);
  };

  const toggleMode = () => {
    setConfig(prev => ({
      ...prev,
      mode: (prev.mode === MODES.DIRECT ? MODES.SOCRATIC : MODES.DIRECT) as 'direct' | 'socratic'
    }));
  };

  const toggleModel = () => {
    setConfig(prev => ({
      ...prev,
      model: prev.model === MODELS.OPENAI_PRIMARY ? MODELS.OPENAI_FAST : MODELS.OPENAI_PRIMARY
    }));
  };

  // Keyboard shortcuts - must be after function declarations
  useKeyboardShortcuts({
    onNewSession: handleNewSession,
    onToggleMode: toggleMode,
    onToggleTheme: toggleTheme,
    onCloseModal: closeAllModals,
    onFocusInput: () => document.querySelector<HTMLInputElement>('input[type="text"]')?.focus(),
  });

  // Manual trigger for Dexie updates if observability fails
  const [updateTrigger, setUpdateTrigger] = useState(0);

  // React Live Query for Messages
  const messages = useLiveQuery(
    () => currentChatId ? getMessagesByChatId(currentChatId) : [],
    [currentChatId, updateTrigger]
  ) || [];

  // Local state for the message currently being streamed (ephemeral)
  const [streamingMessage, setStreamingMessage] = useState<Message | null>(null);

  // Local state for optimistic user message display
  const [pendingUserMessage, setPendingUserMessage] = useState<Message | null>(null);

  // Clear pending message once it appears in the live query results
  useEffect(() => {
    if (pendingUserMessage && messages.some(m => m.id === pendingUserMessage.id)) {
      setPendingUserMessage(null);
    }
  }, [messages, pendingUserMessage]);

  // Combined messages for display
  const displayMessages = React.useMemo(() => {
    let combined = [...messages];

    // Add pending user message if not already in list
    if (pendingUserMessage && !combined.some(m => m.id === pendingUserMessage.id)) {
      combined.push(pendingUserMessage);
    }

    // Add streaming AI message if not already in list
    if (streamingMessage && !combined.some(m => m.id === streamingMessage.id)) {
      combined.push(streamingMessage);
    }

    return combined;
  }, [messages, streamingMessage, pendingUserMessage]);

  // --- DEEP RESEARCH LOGIC ---

  const handleDeepResearch = async (prompt: string, chatId: string, currentMsgs: Message[], signal: AbortSignal) => {
    const aiMsgId = (Date.now() + 1).toString();

    // Initial placeholder
    setStreamingMessage({
      id: aiMsgId,
      chatId,
      role: 'model',
      text: "🧠 *Deep Research Agent Initialized...*\n\n",
      timestamp: Date.now()
    });

    let fullText = "🧠 *Deep Research Agent Initialized...*\n\n";

    const updateMsg = (text: string) => {
      fullText = text;
      setStreamingMessage({
        id: aiMsgId,
        chatId,
        role: 'model',
        text: fullText,
        timestamp: Date.now()
      });
    };

    try {
      // 1. Plan
      updateMsg(fullText + "📋 *Generating Research Plan...*\n");

      const plan = await planResearch(config, prompt);
      const goalText = `\n**Plan Goal:** ${plan.goal}\n`;
      updateMsg(fullText + goalText);

      const contextForFinal: string[] = [];

      // 2. Execute Steps
      for (const step of plan.steps) {
        if (signal?.aborted) throw new Error("Aborted");
        const stepStart = `\n> **Step ${step.id}:** ${step.thought} (${step.action})...\n`;
        updateMsg(fullText + stepStart);

        const result = await executeStep(step);
        contextForFinal.push(`Step ${step.id} Result: ${result}`);

        // Show snippet
        const snippet = result.length > 200 ? result.substring(0, 200) + "..." : result;
        const stepEnd = `  *Result:* ${snippet}\n`;
        updateMsg(fullText + stepEnd);
      }

      // 3. Final Synthesis
      updateMsg(fullText + "\n✨ *Synthesizing Final Answer...*\n\n");

      const finalPrompt = `
        Research Context:
        ${contextForFinal.join('\n\n')}

        User Question: ${prompt}

        Synthesize a comprehensive answer based on the research above.
      `;

      await streamResponse(config, [], finalPrompt, (chunk) => {
        updateMsg(fullText + chunk);
      }, signal);

      return fullText;

    } catch (e) {
      const errText = fullText + `\n\n❌ **Research Failed:** ${(e as Error).message}`;
      updateMsg(errText);
      return errText;
    }
  };

  // --- MUTATION ---

  const mutateChat = async ({ userText, chatId, currentMsgs, isCompare, attachments, signal }: { userText: string, chatId: string, currentMsgs: Message[], isCompare?: boolean, attachments?: Attachment[], signal?: AbortSignal }) => {
    const userMsg: Message = {
      id: Date.now().toString(),
      chatId: chatId,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
      attachments: attachments
    };

    // Optimistically show user message immediately
    setPendingUserMessage(userMsg);

    await saveMessage(userMsg);
    setUpdateTrigger(prev => prev + 1);

    // Update Title logic
    const sessions = await getChatSessions(username);
    const currentSession = sessions.find(s => s.id === chatId);
    const isFork = currentSession?.title.startsWith('Fork:');

    if ((currentMsgs.length === 0 || isFork) && userText) {
      await updateChatTitle(chatId, userText.slice(0, 30) + (userText.length > 30 ? '...' : ''));
    }

    // Optimistic AI Msg Setup
    const aiMsgId = (Date.now() + 1).toString();
    const aiMsg: Message = {
      id: aiMsgId,
      chatId: chatId,
      role: 'model',
      text: '',
      timestamp: Date.now()
    };

    setStreamingMessage(aiMsg);

    const updatedHistory = [...currentMsgs, userMsg];

    // Handle Deep Research
    // Standard Logic
    if (isCompare) {
      let fullTextA = '';
      let fullTextB = '';

      const streamA = streamResponse(config, updatedHistory, userText, (chunk) => {
        fullTextA += chunk;
        setStreamingMessage(prev => prev ? { ...prev, text: fullTextA, comparisonText: fullTextB } : null);
      }, signal);

      const streamB = streamResponse(config, updatedHistory, userText, (chunk) => {
        fullTextB += chunk;
        setStreamingMessage(prev => prev ? { ...prev, text: fullTextA, comparisonText: fullTextB } : null);
      }, signal);

      await Promise.all([streamA, streamB]);
      const finalMsg = { ...aiMsg, text: fullTextA, comparisonText: fullTextB };
      await saveMessage(finalMsg);
      setUpdateTrigger(prev => prev + 1);
      setStreamingMessage(null);
      return finalMsg;
    } else {
      let fullText = '';
      await streamResponse(config, updatedHistory, userText, (chunk) => {
        fullText += chunk;
        setStreamingMessage(prev => prev ? { ...prev, text: fullText } : null);
      }, signal);
      const finalMsg = { ...aiMsg, text: fullText };
      await saveMessage(finalMsg);
      setUpdateTrigger(prev => prev + 1);
      setStreamingMessage(null);
      return finalMsg;
    }
  };

  const chatMutation = useMutation({
    mutationFn: mutateChat,
    onError: (error: any, variables) => {
      if (error.name === 'AbortError' || error.message.includes('aborted')) return;
      // const { chatId } = variables; -> Not needed
      const errorMsg = `ERROR: ${error.message || 'CONNECTION TERMINATED.'}`;
      // Logic: Update streaming message to show error, then save it?
      setStreamingMessage(prev => prev ? { ...prev, text: errorMsg } : null);
      // We should probably save it too so it persists
      // But we don't have the message ID easily here unless we keep it in state or pass it.
      // Simplify: Just let it be ephemeral or alert.
      // For now, let's just save a new error message?
      // Or just set streaming message text.
    }
  });

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  // Process Timer
  const [processTime, setProcessTime] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (chatMutation.isPending) {
      setProcessTime(0);
      const startTime = Date.now();
      interval = setInterval(() => {
        setProcessTime((Date.now() - startTime) / 1000);
      }, 100);
    } else {
      setProcessTime(0);
    }
    return () => clearInterval(interval);
  }, [chatMutation.isPending]);

  const handleSend = async (e?: React.FormEvent, overrideText?: string, isCompare?: boolean, attachments?: Attachment[]) => {
    e?.preventDefault();
    const textToSend = overrideText !== undefined ? overrideText : input;

    handleStop();

    if ((!textToSend.trim() && (!attachments || attachments.length === 0)) || chatMutation.isPending || !currentChatId) return;

    if (!overrideText) setInput('');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    chatMutation.mutate({
      userText: textToSend,
      chatId: currentChatId,
      currentMsgs: messages,
      isCompare,
      attachments,
      signal: controller.signal
    });
  };

  const handleRegenerate = (isCompareMode: boolean) => {
    if (!messages.length) return;

    // Find the last user message to resend
    // Fix: findLastIndex is not supported in all environments, use manual loop
    let lastUserMsgIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserMsgIndex = i;
        break;
      }
    }

    if (lastUserMsgIndex === -1) return;

    const msgToResend = messages[lastUserMsgIndex];

    // Remove any messages after this user message (e.g. the model response we want to replace)
    const msgsToKeep = messages.slice(0, lastUserMsgIndex);

    // Update UI/Cache immediately to remove old response
    queryClient.setQueryData(['messages', currentChatId], msgsToKeep);

    // Trigger send again with same text/attachments, but using the NEW isCompareMode passed from UI
    // Note: We are essentially "editing" history by truncating and re-appending
    handleSend(undefined, msgToResend.text, isCompareMode, msgToResend.attachments);
  };

  const handleArchive = async (text: string) => {
    const title = await generateTitle(config, text);
    saveNote({
      id: Date.now().toString(),
      title: title,
      content: text,
      timestamp: Date.now()
    }, username);
    queryClient.invalidateQueries({ queryKey: ['notes', username] });
  };

  const handleBranch = async (messageId: string, specificText?: string) => {
    const msgIndex = messages.findIndex(m => m.id === messageId);
    if (msgIndex === -1 || !currentChatId) return;

    const sessions = await getChatSessions(username);
    const currentSession = sessions.find(s => s.id === currentChatId);
    const oldTitle = currentSession?.title || 'Session';
    const newSession = await createChatSession(username, `Fork: ${oldTitle}`);

    // Copy history up to point
    const msgsToCopy = messages.slice(0, msgIndex + 1);

    for (let idx = 0; idx < msgsToCopy.length; idx++) {
      const msg = msgsToCopy[idx];
      let textToSave = msg.text;
      if (msg.id === messageId && specificText) {
        textToSave = specificText;
      }

      await saveMessage({
        ...msg,
        id: Date.now().toString() + '_' + idx,
        chatId: newSession.id,
        text: textToSave,
        comparisonText: undefined,
        timestamp: Date.now() + idx
      });
    }

    setCurrentChatId(newSession.id);
  };

  const handleSyllabusFork = async (topicTitle: string) => {
    const newSession = await createChatSession(username, `Study: ${topicTitle}`);
    setCurrentChatId(newSession.id);

    setTimeout(() => {
      chatMutation.mutate({
        userText: `Teach me about "${topicTitle}" in detail. Start with the core concepts.`,
        chatId: newSession.id,
        currentMsgs: []
      });
    }, 100);
  };

  return (
    <CanvasProvider>
      <FlowWorkspace
        username={username}
        config={config}
        setConfig={setConfig}
        handleNewSession={handleNewSession}
        handleSelectChat={handleSelectChat}
        handleSyllabusFork={handleSyllabusFork}
      />
    </CanvasProvider>
  );
};

export default ChatInterface;
