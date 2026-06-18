/**
 * Minimal SSE parser for streaming HTTP responses.
 *
 * Reads a web ReadableStream (Electron/Node global fetch returns one on
 * `response.body`), buffers across chunk boundaries, and yields the payload
 * of each `data:` line. Comment lines (`:`) and event/id lines are ignored —
 * each provider's `data:` payload is self-describing JSON.
 */
export async function* parseSSE(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      if (signal.aborted) return;

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete lines; keep the trailing partial in the buffer.
      let newlineIdx: number;
      while ((newlineIdx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newlineIdx).replace(/\r$/, '');
        buffer = buffer.slice(newlineIdx + 1);

        if (line.startsWith('data:')) {
          yield line.slice(5).trimStart();
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Already released — ignore.
    }
  }
}
