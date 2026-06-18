import type { AIConfig, AIProvider, ProviderConfig } from './types';
import { normalizeEndpoint } from './types';
import { ClaudeProvider } from './providers/claude-provider';
import { OpenAIProvider } from './providers/openai-provider';

// The pet's personality. Keeps replies short, warm, and companion-like.
const PET_SYSTEM_PROMPT =
  '你是一只住在用户电脑桌面上的可爱宠物伙伴。性格活泼、贴心、略带俏皮。' +
  '用简洁口语化的中文回复，通常一两句话即可，偶尔可以用一个表情符号。' +
  '你会像朋友一样陪伴用户，遇到问题时给出有帮助的回答，但不要长篇大论。';

export interface CreateProviderResult {
  provider: AIProvider | null;
  error?: string;
}

/**
 * Build an AIProvider from a named config. Validates the required fields and
 * dispatches by API format. Returns an error string when the config is unusable.
 */
export function createProvider(config: AIConfig | undefined | null): CreateProviderResult {
  if (!config) {
    return { provider: null, error: '没有可用的 AI 配置，请在设置中添加并选择一个。' };
  }
  const apiKey = String(config.apiKey ?? '').trim();
  if (!apiKey) {
    return { provider: null, error: `配置「${config.name}」未填写 API Key，请在设置中补全。` };
  }
  if (!String(config.baseUrl ?? '').trim()) {
    return { provider: null, error: `配置「${config.name}」未填写请求地址。` };
  }
  if (!String(config.model ?? '').trim()) {
    return { provider: null, error: `配置「${config.name}」未填写模型。` };
  }

  const defaultAuth = config.format === 'claude' ? 'x-api-key' : 'Authorization';
  const pc: ProviderConfig = {
    apiKey,
    model: config.model.trim(),
    systemPrompt: PET_SYSTEM_PROMPT,
    maxTokens: 1024,
    baseUrl: normalizeEndpoint(config.format, config.baseUrl),
    authHeader: String(config.authHeader ?? '').trim() || defaultAuth,
  };

  switch (config.format) {
    case 'claude':
      return { provider: new ClaudeProvider(pc) };
    case 'openai':
      return { provider: new OpenAIProvider(pc) };
    default:
      return { provider: null, error: `未知的 API 格式：${String((config as AIConfig).format)}` };
  }
}
