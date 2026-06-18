import React from 'react';

interface ConfigOption {
  id: string;
  name: string;
}

interface ChatHeaderProps {
  configs: ConfigOption[];
  activeConfigId: string;
  onConfigChange: (id: string) => void;
  onClearHistory: () => void;
  onOpenSettings: () => void;
}

export default function ChatHeader({
  configs,
  activeConfigId,
  onConfigChange,
  onClearHistory,
  onOpenSettings,
}: ChatHeaderProps) {
  return (
    <div className="chat-header">
      <div className="header-title">
        <span className="header-icon">💬</span>
        <span className="header-text">AI 聊天</span>
      </div>
      <div className="header-actions">
        <select
          value={activeConfigId}
          onChange={(e) => onConfigChange(e.target.value)}
          className="provider-select"
          title="选择 AI 配置"
        >
          {configs.length === 0 && <option value="">无配置</option>}
          {configs.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name || '未命名'}
            </option>
          ))}
        </select>
        <button
          className="header-clear-btn"
          title="AI 配置 / 设置"
          onClick={onOpenSettings}
        >
          ⚙️
        </button>
        <button
          className="header-clear-btn"
          title="清空对话历史"
          onClick={onClearHistory}
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
