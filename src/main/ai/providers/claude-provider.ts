import { BaseProvider } from '../base-provider';
import { authValueFor, parseDataUrl, type ChatMessage } from '../types';

/**
 * Anthropic Claude provider (Messages API, streaming).
 *
 * - Endpoint + auth header come from config (default x-api-key)
 * - System prompt is a top-level param, NOT a message role
 * - On Opus 4.8: no temperature / top_p / budget_tokens (would 400)
 * - SSE text arrives as content_block_delta events with delta.type "text_delta"
 */
export class ClaudeProvider extends BaseProvider {
  protected get endpoint(): string {
    return this.config.baseUrl;
  }

  protected buildHeaders(): Record<string, string> {
    const header = this.config.authHeader || 'x-api-key';
    return {
      'content-type': 'application/json',
      [header]: authValueFor(header, this.config.apiKey),
      'anthropic-version': '2023-06-01',
    };
  }

  protected buildBody(messages: ChatMessage[]): unknown {
    // Claude accepts only user/assistant in messages; system goes top-level.
    const chat = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => {
        const images = m.images ?? [];
        if (images.length === 0) {
          return { role: m.role, content: m.content };
        }
        // Multimodal: images first, then the text block.
        const blocks: unknown[] = [];
        for (const dataUrl of images) {
          const parsed = parseDataUrl(dataUrl);
          if (parsed) {
            blocks.push({
              type: 'image',
              source: { type: 'base64', media_type: parsed.mediaType, data: parsed.data },
            });
          }
        }
        if (m.content) blocks.push({ type: 'text', text: m.content });
        return { role: m.role, content: blocks };
      });

    return {
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      stream: true,
      system: this.config.systemPrompt,
      messages: chat,
    };
  }

  protected extractText(data: string): string | null {
    const event = JSON.parse(data);
    if (
      event?.type === 'content_block_delta' &&
      event?.delta?.type === 'text_delta'
    ) {
      return event.delta.text ?? null;
    }
    return null;
  }

  // Claude signals completion with a message_stop event, not "[DONE]".
  protected isDone(data: string): boolean {
    try {
      return JSON.parse(data)?.type === 'message_stop';
    } catch {
      return false;
    }
  }
}
