import React from 'react';
import type { Message } from '../App';

interface MessageBubbleProps {
  message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
      <div className="message-avatar">
        {isUser ? '👤' : '🐱'}
      </div>
      <div className="message-content">
        {message.images && message.images.length > 0 && (
          <div className="message-images">
            {message.images.map((src, i) => (
              <img key={i} className="message-image" src={src} alt={`图片 ${i + 1}`} />
            ))}
          </div>
        )}
        {message.content}
      </div>
    </div>
  );
}