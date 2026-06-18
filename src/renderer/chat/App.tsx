import React, { useState, useEffect, useRef, useCallback } from 'react';
import ChatHeader from './components/ChatHeader';
import ChatHistory from './components/ChatHistory';
import ChatInput from './components/ChatInput';
import { useChatDB } from './hooks/useChatDB';

interface AIConfig {
  id: string;
  name: string;
  format: 'openai' | 'claude';
  baseUrl: string;
  apiKey: string;
  authHeader: string;
  model: string;
}

// Mirrors supportsVision() in the main process — whether the active config can
// accept image inputs. Claude models are all multimodal; OpenAI-compatible
// endpoints depend on the model name.
function supportsVision(format: 'openai' | 'claude', model: string): boolean {
  if (format === 'claude') return true;
  const m = (model || '').trim().toLowerCase();
  if (!m) return false;
  return (
    m.includes('gpt-4o') ||
    m.includes('gpt-4.1') ||
    m.includes('gpt-4-turbo') ||
    m.includes('gpt-4-vision') ||
    m.includes('vision') ||
    m.includes('-vl') ||
    m.includes('vl-') ||
    m.includes('gemini')
  );
}

declare global {
  interface Window {
    chatAPI: {
      getSettings: () => Promise<{
        petCharacter: string;
        petScale: number;
        autoHideChat: boolean;
        chatFontSize: number;
        autoStart: boolean;
        startMinimized: boolean;
        theme: 'light' | 'dark' | 'system';
      }>;
      updateSettings: (settings: Record<string, unknown>) => Promise<void>;
      getAIConfigs: () => Promise<{ configs: AIConfig[]; activeConfigId: string }>;
      setActiveConfig: (id: string) => Promise<void>;
      openSettings: () => Promise<void>;
      sendMessage: (
        messages: Array<{ role: string; content: string; images?: string[] }>
      ) => Promise<{ error?: string }>;
      stopChat: () => Promise<void>;
      onStreamChunk: (callback: (chunk: string) => void) => void;
      onStreamDone: (callback: () => void) => void;
      onStreamError: (callback: (error: string) => void) => void;
      onConfigsChanged: (callback: () => void) => void;
      removeAllListeners: (channel: string) => void;
    };
  }
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
  timestamp: number;
}

export default function App() {
  const [streamingContent, setStreamingContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [configs, setConfigs] = useState<AIConfig[]>([]);
  const [activeConfigId, setActiveConfigId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Persisted chat history (IndexedDB via Dexie), keyed per config.
  const { messages, persistMessage, clearHistory } = useChatDB(activeConfigId || 'default');

  // Keep a ref to messages so streaming callbacks read the latest value
  const messagesRef = useRef(messages);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const activeConfig = configs.find((c) => c.id === activeConfigId) ?? null;
  const hasKey = Boolean(activeConfig?.apiKey?.trim());
  const visionSupported = activeConfig ? supportsVision(activeConfig.format, activeConfig.model) : false;

  // Load AI configs on mount. Also reloaded whenever the settings window
  // mutates a config so the dropdown stays in sync across windows.
  const reloadConfigs = useCallback(async () => {
    try {
      const ai = await window.chatAPI.getAIConfigs();
      setConfigs(ai.configs);
      setActiveConfigId(ai.activeConfigId || ai.configs[0]?.id || '');
    } catch (error) {
      console.error('Failed to load AI configs:', error);
    }
  }, []);

  useEffect(() => { reloadConfigs(); }, [reloadConfigs]);

  // Listen for config changes from the settings window.
  useEffect(() => {
    window.chatAPI.onConfigsChanged(() => { reloadConfigs(); });
    // No teardown needed — this listener lives for the life of the panel.
  }, [reloadConfigs]);

  // Setup streaming listeners
  useEffect(() => {
    window.chatAPI.onStreamChunk((chunk: string) => {
      setStreamingContent(prev => prev + chunk);
    });

    window.chatAPI.onStreamDone(() => {
      setIsStreaming(false);
      setStreamingContent(prev => {
        if (prev) {
          persistMessage('assistant', prev, Date.now());
        }
        return '';
      });
    });

    window.chatAPI.onStreamError((error: string) => {
      console.error('Stream error:', error);
      setIsStreaming(false);
      setStreamingContent('');
      // Surface the error in the UI instead of silently swallowing it.
      setErrorMsg(error || '请求失败，请检查 AI 配置。');
    });

    return () => {
      window.chatAPI.removeAllListeners('chat-stream-chunk');
      window.chatAPI.removeAllListeners('chat-stream-done');
      window.chatAPI.removeAllListeners('chat-stream-error');
    };
  }, [persistMessage]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const handleConfigChange = (id: string) => {
    setActiveConfigId(id);
    setErrorMsg(null);
    window.chatAPI.setActiveConfig(id);
  };

  const handleSendMessage = async (content: string, images: string[] = []) => {
    if ((!content.trim() && images.length === 0) || isStreaming) return;

    const trimmed = content.trim();
    const timestamp = Date.now();
    const imgs = images.length > 0 ? images : undefined;

    setErrorMsg(null);
    await persistMessage('user', trimmed, timestamp, imgs);
    setIsStreaming(true);
    setStreamingContent('');

    try {
      const allMessages = [
        ...messagesRef.current,
        { role: 'user', content: trimmed, images: imgs },
      ].map(m => ({ role: m.role, content: m.content, images: m.images }));

      const res = await window.chatAPI.sendMessage(allMessages);
      // Main returns { error } synchronously when it can't build a provider.
      if (res?.error) {
        setIsStreaming(false);
        setErrorMsg(res.error);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      setIsStreaming(false);
      setErrorMsg(error instanceof Error ? error.message : '发送失败');
    }
  };

  const handleStopChat = async () => {
    await window.chatAPI.stopChat();
    setIsStreaming(false);
  };

  return (
    <div className="chat-container">
      <ChatHeader
        configs={configs}
        activeConfigId={activeConfigId}
        onConfigChange={handleConfigChange}
        onClearHistory={clearHistory}
        onOpenSettings={() => window.chatAPI.openSettings()}
      />
      <ChatHistory
        messages={messages}
        streamingContent={streamingContent}
        isStreaming={isStreaming}
        messagesEndRef={messagesEndRef}
      />
      {errorMsg && (
        <div className="chat-error">
          <span className="chat-error-text">⚠ {errorMsg}</span>
          <button className="chat-error-action" onClick={() => window.chatAPI.openSettings()}>
            去设置
          </button>
          <button className="chat-error-close" onClick={() => setErrorMsg(null)} aria-label="关闭">
            ✕
          </button>
        </div>
      )}
      {!hasKey && !errorMsg && (
        <div className="chat-error subtle">
          <span className="chat-error-text">当前配置「{activeConfig?.name ?? '—'}」还没填 API Key</span>
          <button className="chat-error-action" onClick={() => window.chatAPI.openSettings()}>
            去配置
          </button>
        </div>
      )}
      <ChatInput
        onSend={handleSendMessage}
        onStop={handleStopChat}
        isStreaming={isStreaming}
        disabled={!hasKey}
        visionSupported={visionSupported}
      />
    </div>
  );
}
