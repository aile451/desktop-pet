import React, { RefObject } from 'react';
import type { Message } from '../App';
import MessageBubble from './MessageBubble';
import StreamingText from './StreamingText';

interface ChatHistoryProps {
  messages: Message[];
  streamingContent: string;
  isStreaming: boolean;
  messagesEndRef: RefObject<HTMLDivElement>;
}

export default function ChatHistory({
  messages,
  streamingContent,
  isStreaming,
  messagesEndRef,
}: ChatHistoryProps) {
  return (
    <div className="chat-history">
      {messages.length === 0 && !isStreaming && (
        <div className="empty-state">
          <span className="empty-icon">🐱</span>
          <p className="empty-text">开始和你的宠物聊天吧！</p>
        </div>
      )}
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      {isStreaming && streamingContent && (
        <StreamingText content={streamingContent} />
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}