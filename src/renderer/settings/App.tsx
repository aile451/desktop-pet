import React, { useState, useEffect, useCallback } from 'react';

type ApiFormat = 'openai' | 'claude';
type Theme = 'light' | 'dark' | 'system';

interface AIConfig {
  id: string;
  name: string;
  format: ApiFormat;
  baseUrl: string;
  apiKey: string;
  authHeader: string;
  model: string;
}

interface Settings {
  petCharacter: string;
  petScale: number;
  autoHideChat: boolean;
  chatFontSize: number;
  autoStart: boolean;
  startMinimized: boolean;
  theme: Theme;
}

declare global {
  interface Window {
    settingsAPI: {
      getSettings: () => Promise<Settings>;
      updateSettings: (settings: Record<string, unknown>) => Promise<void>;
      getAIConfigs: () => Promise<{ configs: AIConfig[]; activeConfigId: string }>;
      addAIConfig: () => Promise<AIConfig>;
      updateAIConfig: (id: string, partial: Record<string, unknown>) => Promise<void>;
      deleteAIConfig: (id: string) => Promise<{ configs: AIConfig[]; activeConfigId: string }>;
      setActiveConfig: (id: string) => Promise<void>;
      closeWindow: () => Promise<void>;
      quitApp: () => Promise<void>;
    };
  }
}

const PET_CHARACTERS: Array<{ key: string; emoji: string; label: string }> = [
  { key: 'cat', emoji: '🐱', label: '猫' },
  { key: 'dog', emoji: '🐶', label: '狗' },
  { key: 'rabbit', emoji: '🐰', label: '兔' },
  { key: 'panda', emoji: '🐼', label: '熊猫' },
  { key: 'fox', emoji: '🦊', label: '狐狸' },
  { key: 'koala', emoji: '🐨', label: '考拉' },
];

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [configs, setConfigs] = useState<AIConfig[]>([]);
  const [activeConfigId, setActiveConfigId] = useState('');
  const [editingId, setEditingId] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [s, ai] = await Promise.all([
          window.settingsAPI.getSettings(),
          window.settingsAPI.getAIConfigs(),
        ]);
        setSettings(s);
        setConfigs(ai.configs);
        setActiveConfigId(ai.activeConfigId);
        setEditingId(ai.activeConfigId || ai.configs[0]?.id || '');
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    load();
  }, []);

  const flashSaved = useCallback(() => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  }, []);

  const patch = useCallback((partial: Partial<Settings>) => {
    setSettings((prev) => (prev ? { ...prev, ...partial } : prev));
    window.settingsAPI.updateSettings(partial as Record<string, unknown>);
    flashSaved();
  }, [flashSaved]);

  // Update one field of a config: local state immediately, persist to store.
  const patchConfig = useCallback((id: string, field: keyof AIConfig, value: string) => {
    setConfigs((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
    window.settingsAPI.updateAIConfig(id, { [field]: value });
    flashSaved();
  }, [flashSaved]);

  const addConfig = useCallback(async () => {
    const fresh = await window.settingsAPI.addAIConfig();
    setConfigs((prev) => [...prev, fresh]);
    setActiveConfigId(fresh.id);
    setEditingId(fresh.id);
    flashSaved();
  }, [flashSaved]);

  const deleteConfig = useCallback(async (id: string) => {
    const res = await window.settingsAPI.deleteAIConfig(id);
    setConfigs(res.configs);
    setActiveConfigId(res.activeConfigId);
    setEditingId(res.activeConfigId || res.configs[0]?.id || '');
    flashSaved();
  }, [flashSaved]);

  const makeActive = useCallback((id: string) => {
    window.settingsAPI.setActiveConfig(id);
    setActiveConfigId(id);
    flashSaved();
  }, [flashSaved]);

  if (!settings) {
    return (
      <div className="settings-container">
        <div className="settings-loading">加载中…</div>
      </div>
    );
  }

  const editing = configs.find((c) => c.id === editingId) ?? null;

  return (
    <div className="settings-container">
      <div className="settings-titlebar">
        <span className="settings-title">设置</span>
        <button
          className="settings-close"
          onClick={() => window.settingsAPI.closeWindow()}
          aria-label="关闭"
        >
          ✕
        </button>
      </div>

      <div className="settings-body">
        <section className="settings-section">
          <h2 className="section-heading">AI 配置</h2>

          <div className="config-tabs">
            {configs.map((c) => (
              <button
                key={c.id}
                className={`config-tab ${editingId === c.id ? 'editing' : ''}`}
                onClick={() => setEditingId(c.id)}
                title={c.name}
              >
                {c.id === activeConfigId && <span className="config-tab-dot">●</span>}
                {c.name || '未命名'}
              </button>
            ))}
            <button className="config-add" onClick={addConfig} title="新增配置">＋</button>
          </div>

          {editing && (
            <div className="config-form" key={editing.id}>
              <div className="field">
                <label className="field-label">名称</label>
                <input
                  className="field-input"
                  value={editing.name}
                  placeholder="例如：我的 DeepSeek"
                  onChange={(e) => patchConfig(editing.id, 'name', e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label">API 格式</label>
                <select
                  className="field-input"
                  value={editing.format}
                  onChange={(e) => patchConfig(editing.id, 'format', e.target.value)}
                >
                  <option value="openai">OpenAI 兼容</option>
                  <option value="claude">Claude (Anthropic)</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label">
                  请求地址
                  <span className="field-hint">（可填 base 地址，会自动补全路径）</span>
                </label>
                <input
                  className="field-input"
                  value={editing.baseUrl}
                  placeholder={
                    editing.format === 'claude'
                      ? 'https://api.anthropic.com'
                      : 'https://api.deepseek.com'
                  }
                  onChange={(e) => patchConfig(editing.id, 'baseUrl', e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label">API Key</label>
                <input
                  type="password"
                  className="field-input"
                  value={editing.apiKey}
                  placeholder="输入 API Key"
                  onChange={(e) => patchConfig(editing.id, 'apiKey', e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label">
                  认证字段
                  <span className="field-hint">
                    {editing.format === 'claude' ? '（默认 x-api-key）' : '（默认 Authorization，自动加 Bearer）'}
                  </span>
                </label>
                <input
                  className="field-input"
                  value={editing.authHeader}
                  placeholder={editing.format === 'claude' ? 'x-api-key' : 'Authorization'}
                  onChange={(e) => patchConfig(editing.id, 'authHeader', e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label">模型</label>
                <input
                  className="field-input"
                  value={editing.model}
                  placeholder={editing.format === 'claude' ? 'claude-opus-4-8' : 'deepseek-v4-flash'}
                  onChange={(e) => patchConfig(editing.id, 'model', e.target.value)}
                />
              </div>

              <div className="config-actions">
                {editing.id === activeConfigId ? (
                  <span className="config-active-badge">✓ 当前默认</span>
                ) : (
                  <button className="config-btn" onClick={() => makeActive(editing.id)}>
                    设为默认
                  </button>
                )}
                <button
                  className="config-btn danger"
                  onClick={() => deleteConfig(editing.id)}
                  disabled={configs.length <= 1}
                  title={configs.length <= 1 ? '至少保留一个配置' : '删除此配置'}
                >
                  删除
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="settings-section">
          <h2 className="section-heading">宠物形象</h2>
          <div className="character-row">
            {PET_CHARACTERS.map((c) => (
              <button
                key={c.key}
                className={`character-chip ${settings.petCharacter === c.emoji ? 'active' : ''}`}
                onClick={() => patch({ petCharacter: c.emoji })}
                title={c.label}
              >
                {c.emoji}
              </button>
            ))}
          </div>
          <div className="field">
            <label className="field-label">大小 {Math.round(settings.petScale * 100)}%</label>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={settings.petScale}
              onChange={(e) => patch({ petScale: parseFloat(e.target.value) })}
            />
          </div>
        </section>

        <section className="settings-section">
          <h2 className="section-heading">聊天</h2>
          <div className="field-toggle">
            <label className="field-label">失焦自动隐藏聊天面板</label>
            <input
              type="checkbox"
              checked={settings.autoHideChat}
              onChange={(e) => patch({ autoHideChat: e.target.checked })}
            />
          </div>
          <div className="field">
            <label className="field-label">字体大小 {settings.chatFontSize}px</label>
            <input
              type="range"
              min="12"
              max="20"
              step="1"
              value={settings.chatFontSize}
              onChange={(e) => patch({ chatFontSize: parseInt(e.target.value, 10) })}
            />
          </div>
        </section>

        <section className="settings-section">
          <h2 className="section-heading">通用</h2>
          <div className="field-toggle">
            <label className="field-label">开机自启</label>
            <input
              type="checkbox"
              checked={settings.autoStart}
              onChange={(e) => patch({ autoStart: e.target.checked })}
            />
          </div>
          <div className="field-toggle">
            <label className="field-label">启动时最小化到托盘</label>
            <input
              type="checkbox"
              checked={settings.startMinimized}
              onChange={(e) => patch({ startMinimized: e.target.checked })}
            />
          </div>
          <div className="field">
            <label className="field-label">主题</label>
            <select
              className="field-input"
              value={settings.theme}
              onChange={(e) => patch({ theme: e.target.value as Theme })}
            >
              <option value="light">浅色</option>
              <option value="dark">深色</option>
              <option value="system">跟随系统</option>
            </select>
          </div>
        </section>

        <section className="settings-section">
          <button
            className="quit-button"
            onClick={() => window.settingsAPI.quitApp()}
          >
            退出程序
          </button>
        </section>
      </div>

      <div className={`settings-saved ${saved ? 'visible' : ''}`}>已保存</div>
    </div>
  );
}
