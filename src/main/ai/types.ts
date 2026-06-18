// AI provider abstraction — shared types

// The two supported request/stream formats.
export type ApiFormat = 'openai' | 'claude';

// A user-defined, named AI configuration. Everything needed to talk to a
// model service is here, so any compatible endpoint can be wired up.
export interface AIConfig {
  id: string;
  name: string;
  format: ApiFormat;
  baseUrl: string;      // full request URL (请求地址)
  apiKey: string;
  authHeader: string;   // auth header field name (认证字段), e.g. Authorization / x-api-key
  model: string;        // request model (请求模型)
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  // Optional attached images as data URLs (e.g. "data:image/jpeg;base64,...").
  images?: string[];
}

export interface ProviderConfig {
  apiKey: string;
  model: string;
  systemPrompt: string;
  maxTokens: number;
  baseUrl: string;
  authHeader: string;
}

export interface StreamCallbacks {
  onChunk: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export interface AIProvider {
  streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
    callbacks: StreamCallbacks
  ): Promise<void>;
}

// Builds the auth value for a header: "Authorization" implies a Bearer scheme,
// any other header (e.g. x-api-key) gets the raw key.
export function authValueFor(authHeader: string, apiKey: string): string {
  return authHeader.trim().toLowerCase() === 'authorization' ? `Bearer ${apiKey}` : apiKey;
}

// Splits a data URL ("data:image/jpeg;base64,XXXX") into its media type and
// the raw base64 payload. Returns null for anything that isn't a data URL.
export function parseDataUrl(dataUrl: string): { mediaType: string; data: string } | null {
  const m = /^data:([^;,]+)(?:;base64)?,(.*)$/s.exec(dataUrl ?? '');
  if (!m) return null;
  return { mediaType: m[1], data: m[2] };
}

// Whether a config can accept image inputs. Claude (Anthropic) models are all
// multimodal; for OpenAI-compatible endpoints it depends on the model, so we
// match the known vision-capable model families by name.
export function supportsVision(format: ApiFormat, model: string): boolean {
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

// Resolves the full request endpoint from a user-entered URL. Many providers'
// docs present a "base_url" (e.g. DeepSeek's https://api.deepseek.com) rather
// than the full path, and users naturally paste that. If the URL doesn't
// already point at the chat/messages endpoint, append the standard suffix so
// either form works.
export function normalizeEndpoint(format: ApiFormat, baseUrl: string): string {
  const url = baseUrl.trim().replace(/\/+$/, '');
  if (!url) return url;
  if (format === 'claude') {
    // Already a messages endpoint? leave it. Otherwise append /v1/messages.
    return /\/messages$/.test(url) ? url : `${url}/v1/messages`;
  }
  // openai-compatible: leave any *…/completions path alone, else append.
  return /\/completions$/.test(url) ? url : `${url}/chat/completions`;
}
