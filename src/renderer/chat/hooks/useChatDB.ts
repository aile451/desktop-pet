import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getOrCreateActiveConversation,
  loadMessages,
  addMessage,
  clearConversation,
  type DBMessage,
} from '../db/chat-db';
import type { Message } from '../App';

function toMessage(db: DBMessage): Message {
  return {
    id: String(db.id),
    role: db.role,
    content: db.content,
    images: db.images,
    timestamp: db.timestamp,
  };
}

/**
 * Manages chat persistence: loads history on mount, exposes persist/clear.
 */
export function useChatDB(provider: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const conversationIdRef = useRef<number | null>(null);

  // Initialize: get active conversation + load its messages
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const convId = await getOrCreateActiveConversation(provider);
        if (cancelled) return;
        conversationIdRef.current = convId;
        const history = await loadMessages(convId);
        if (cancelled) return;
        setMessages(history.map(toMessage));
      } catch (err) {
        console.error('[useChatDB] init failed:', err);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
    // provider intentionally excluded — conversation persists across provider switches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist a message to DB and append to local state. Returns the saved Message.
  const persistMessage = useCallback(
    async (
      role: 'user' | 'assistant',
      content: string,
      timestamp: number,
      images?: string[]
    ): Promise<Message> => {
      const convId = conversationIdRef.current;
      let savedId: number | undefined;
      if (convId != null) {
        try {
          savedId = await addMessage({ conversationId: convId, role, content, timestamp, images });
        } catch (err) {
          console.error('[useChatDB] persist failed:', err);
        }
      }
      const msg: Message = {
        id: savedId != null ? String(savedId) : `${timestamp}`,
        role,
        content,
        images,
        timestamp,
      };
      setMessages(prev => [...prev, msg]);
      return msg;
    },
    []
  );

  const clearHistory = useCallback(async () => {
    const convId = conversationIdRef.current;
    if (convId != null) {
      try {
        await clearConversation(convId);
      } catch (err) {
        console.error('[useChatDB] clear failed:', err);
      }
    }
    setMessages([]);
  }, []);

  return { messages, setMessages, loaded, persistMessage, clearHistory };
}
