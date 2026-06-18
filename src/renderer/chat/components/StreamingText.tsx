import React from 'react';

interface StreamingTextProps {
  content: string;
}

export default function StreamingText({ content }: StreamingTextProps) {
  return (
    <div className="message-bubble assistant streaming">
      <div className="message-avatar">
        🐱
      </div>
      <div className="message-content">
        {content}
        <span className="cursor">▊</span>
      </div>
    </div>
  );
}