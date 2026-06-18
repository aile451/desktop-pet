import Dexie, { Table } from 'dexie';

export interface DBMessage {
  id?: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  images?: string[];
  timestamp: number;
}

export interface DBConversation {
  id?: number;
  title: string;
  provider: string;
  createdAt: number;
  updatedAt: number;
}

class ChatDatabase extends Dexie {
  conversations!: Table<DBConversation, number>;
  messages!: Table<DBMessage, number>;

  constructor() {
    super('DesktopPetChat');
    this.version(1).stores({
      // Indexes: ++ = auto-increment PK
      conversations: '++id, updatedAt',
      messages: '++id, conversationId, timestamp',
    });
  }
}

export const db = new ChatDatabase();

/**
 * Get the active conversation, creating a default one if none exists.
 * For now we keep a single rolling conversation; schema supports many.
 */
export async function getOrCreateActiveConversation(provider: string): Promise<number> {
  const latest = await db.conversations.orderBy('updatedAt').last();
  if (latest?.id) return latest.id;

  const now = Date.now();
  const id = await db.conversations.add({
    title: '新对话',
    provider,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function loadMessages(conversationId: number): Promise<DBMessage[]> {
  return db.messages.where('conversationId').equals(conversationId).sortBy('timestamp');
}

export async function addMessage(msg: DBMessage): Promise<number> {
  const id = await db.messages.add(msg);
  // Touch the conversation's updatedAt
  await db.conversations.update(msg.conversationId, { updatedAt: msg.timestamp });
  return id;
}

export async function clearConversation(conversationId: number): Promise<void> {
  await db.messages.where('conversationId').equals(conversationId).delete();
}
