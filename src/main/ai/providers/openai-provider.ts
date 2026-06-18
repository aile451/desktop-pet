import { BaseProvider } from '../base-provider';
import { authValueFor, type ChatMessage } from '../types';

/**
 * OpenAI-compatible Chat Completions provider (streaming).
 *
 * Endpoint, auth header, and model all come from the config, so this one class
 * serves OpenAI, DeepSeek, Doubao/Ark, Moonshot, local proxies, etc.
 * - System prompt is a message with role "system"
 * - SSE text arrives as choices[0].delta.content; stream ends with "[DONE]"
 */
export class OpenAIProvider extends BaseProvider {
  protected get endpoint(): string {
    return this.config.baseUrl;
  }

  protected buildHeaders(): Record<string, string> {
    const header = this.config.authHeader || 'Authorization';
    return {
      'content-type': 'application/json',
      [header]: authValueFor(header, this.config.apiKey),
    };
  }

  protected buildBody(messages: ChatMessage[]): unknown {
    const chat: unknown[] = [];
    if (this.config.systemPrompt) {
      chat.push({ role: 'system', content: this.config.systemPrompt });
    }
    for (const m of messages) {
      if (m.role === 'system') continue;
      const images = m.images ?? [];
      if (images.length === 0) {
        chat.push({ role: m.role, content: m.content });
        continue;
      }
      // Multimodal: array of content parts (text + image_url with data URLs).
      const parts: unknown[] = [];
      if (m.content) parts.push({ type: 'text', text: m.content });
      for (const dataUrl of images) {
        parts.push({ type: 'image_url', image_url: { url: dataUrl } });
      }
      chat.push({ role: m.role, content: parts });
    }

    return {
      model: this.config.model,
      stream: true,
      max_tokens: this.config.maxTokens,
      messages: chat,
    };
  }

  protected extractText(data: string): string | null {
    const chunk = JSON.parse(data);
    return chunk?.choices?.[0]?.delta?.content ?? null;
  }
}
