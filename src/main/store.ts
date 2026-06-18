import Store from 'electron-store';
import fs from 'fs';
import type { AIConfig } from './ai/types';

interface AppSettings {
  petPosition: { x: number; y: number };
  petCharacter: string;
  petScale: number;
  activeProvider: 'claude' | 'openai' | 'doubao' | 'deepseek';
  autoHideChat: boolean;
  chatFontSize: number;
  claudeApiKey: string;
  openaiApiKey: string;
  doubaoApiKey: string;
  deepseekApiKey: string;
  aiConfigs: AIConfig[];
  activeConfigId: string;
  autoStart: boolean;
  startMinimized: boolean;
  theme: 'light' | 'dark' | 'system';
}

const storeDefaults = {
  petPosition: { x: 0, y: 0 },
  petCharacter: '🐱',
  petScale: 1.0,
  activeProvider: 'claude' as const,
  autoHideChat: true,
  chatFontSize: 14,
  claudeApiKey: '',
  openaiApiKey: '',
  doubaoApiKey: '',
  deepseekApiKey: '',
  aiConfigs: [] as AIConfig[],
  activeConfigId: '',
  autoStart: false,
  startMinimized: false,
  theme: 'dark' as const,
};

let store: Store<AppSettings> | null = null;

function createStore(): Store<AppSettings> {
  try {
    return new Store<AppSettings>({
      defaults: storeDefaults,
      encryptionKey: 'desktop-pet-v1-enc-key',
    });
  } catch (err: unknown) {
    const msg = (err instanceof Error ? err.message : String(err));
    console.warn('[store] Failed to initialize store (likely corrupted config):', msg);

    // Delete corrupted config and retry
    try {
      const conf = new Store<AppSettings>({ defaults: storeDefaults });
      const configPath = (conf as any).path;
      if (configPath && fs.existsSync(configPath)) {
        fs.unlinkSync(configPath);
        console.log('[store] Deleted corrupted config file:', configPath);
      }
    } catch {
      // Ignore cleanup errors
    }

    // Retry without encryption
    return new Store<AppSettings>({
      defaults: storeDefaults,
    });
  }
}

// Seed the named-config list from the legacy single-key-per-provider settings,
// so a user who already configured a key doesn't have to re-enter it.
function seedConfigsFromLegacy(s: Store<AppSettings>): void {
  const existing = s.get('aiConfigs');
  if (Array.isArray(existing) && existing.length > 0) return;

  const seeded: AIConfig[] = [
    {
      id: 'preset-claude',
      name: 'Claude',
      format: 'claude',
      baseUrl: 'https://api.anthropic.com/v1/messages',
      apiKey: String(s.get('claudeApiKey') ?? ''),
      authHeader: 'x-api-key',
      model: 'claude-opus-4-8',
    },
    {
      id: 'preset-openai',
      name: 'OpenAI',
      format: 'openai',
      baseUrl: 'https://api.openai.com/v1/chat/completions',
      apiKey: String(s.get('openaiApiKey') ?? ''),
      authHeader: 'Authorization',
      model: 'gpt-4o',
    },
    {
      id: 'preset-doubao',
      name: '豆包',
      format: 'openai',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
      apiKey: String(s.get('doubaoApiKey') ?? ''),
      authHeader: 'Authorization',
      model: 'doubao-pro-32k',
    },
    {
      id: 'preset-deepseek',
      name: 'DeepSeek',
      format: 'openai',
      baseUrl: 'https://api.deepseek.com/chat/completions',
      apiKey: String(s.get('deepseekApiKey') ?? ''),
      authHeader: 'Authorization',
      model: 'deepseek-v4-pro',
    },
  ];
  s.set('aiConfigs', seeded);

  const activeMap: Record<string, string> = {
    claude: 'preset-claude',
    openai: 'preset-openai',
    doubao: 'preset-doubao',
    deepseek: 'preset-deepseek',
  };
  s.set('activeConfigId', activeMap[String(s.get('activeProvider'))] ?? 'preset-claude');
}

export function getStore(): Store<AppSettings> {
  if (!store) {
    store = createStore();
    seedConfigsFromLegacy(store);
  }
  return store;
}
