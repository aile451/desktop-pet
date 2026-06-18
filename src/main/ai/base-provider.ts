import type { AIProvider, ChatMessage, ProviderConfig, StreamCallbacks } from './types';
import { parseSSE } from './stream-parser';

/**
 * Shared streaming skeleton for all providers: build request → fetch →
 * parse SSE → extract text chunks. Subclasses supply the provider-specific
 * endpoint, headers, request body, and per-chunk text extraction.
 */
export abstract class BaseProvider implements AIProvider {
  constructor(protected config: ProviderConfig) {}

  protected abstract get endpoint(): string;
  protected abstract buildHeaders(): Record<string, string>;
  protected abstract buildBody(messages: ChatMessage[]): unknown;

  /** Return the text delta from one SSE data payload, or null to skip it. */
  protected abstract extractText(data: string): string | null;

  /** Sentinel marking end of stream (OpenAI-style "[DONE]"). */
  protected isDone(data: string): boolean {
    return data === '[DONE]';
  }

  async streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
    callbacks: StreamCallbacks
  ): Promise<void> {
    try {
      const res = await fetch(this.endpoint, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(this.buildBody(messages)),
        signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        callbacks.onError(this.formatHttpError(res.status, errText));
        return;
      }

      if (!res.body) {
        callbacks.onError('响应没有内容流');
        return;
      }

      for await (const data of parseSSE(res.body, signal)) {
        if (this.isDone(data)) break;
        let text: string | null = null;
        try {
          text = this.extractText(data);
        } catch {
          // Malformed chunk — skip it rather than aborting the stream.
          continue;
        }
        if (text) callbacks.onChunk(text);
      }

      callbacks.onDone();
    } catch (err: unknown) {
      // Aborts are user-initiated stops, not errors.
      if (signal.aborted) {
        callbacks.onDone();
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      callbacks.onError(msg);
    }
  }

  protected formatHttpError(status: number, body: string): string {
    let detail = body;
    try {
      const parsed = JSON.parse(body);
      detail = parsed?.error?.message ?? parsed?.message ?? body;
    } catch {
      // Not JSON — use raw body.
    }
    if (status === 401) return `认证失败 (401)：API Key 无效。${detail}`;
    if (status === 429) return `请求过于频繁 (429)，请稍后再试。${detail}`;
    return `请求失败 (${status})：${detail}`;
  }
}
