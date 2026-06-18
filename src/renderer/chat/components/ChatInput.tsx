import React, { useState, useRef, useEffect } from 'react';
import { fileToCompressedDataUrl, isImageFile } from '../utils/image';

interface ChatInputProps {
  onSend: (content: string, images: string[]) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled: boolean;
  visionSupported: boolean;
}

const MAX_IMAGES = 4;

export default function ChatInput({
  onSend,
  onStop,
  isStreaming,
  disabled,
  visionSupported,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px';
    }
  }, [input]);

  const addFiles = async (files: File[]) => {
    const imgs = files.filter(isImageFile);
    if (imgs.length === 0) return;
    const room = MAX_IMAGES - images.length;
    const toAdd = imgs.slice(0, Math.max(0, room));
    for (const f of toAdd) {
      try {
        const dataUrl = await fileToCompressedDataUrl(f);
        setImages((prev) => (prev.length < MAX_IMAGES ? [...prev, dataUrl] : prev));
      } catch (err) {
        console.error('[ChatInput] image processing failed:', err);
      }
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    const hasText = input.trim().length > 0;
    if ((!hasText && images.length === 0) || isStreaming || disabled) return;
    // Block sending images to a model that can't see them.
    if (images.length > 0 && !visionSupported) return;
    onSend(input.trim(), images);
    setInput('');
    setImages([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f && isImageFile(f)) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      addFiles(files);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) addFiles(files);
  };

  const blockedByVision = images.length > 0 && !visionSupported;
  const atLimit = images.length >= MAX_IMAGES;

  return (
    <div
      className={`chat-input-container ${dragOver ? 'drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {blockedByVision && (
        <div className="input-vision-warn">
          当前模型暂不支持图片，请移除图片或切换到 Claude / gpt-4o 等支持视觉的模型
        </div>
      )}

      {images.length > 0 && (
        <div className="input-thumbs">
          {images.map((src, i) => (
            <div className="input-thumb" key={i}>
              <img src={src} alt={`附件 ${i + 1}`} />
              <button
                className="input-thumb-remove"
                onClick={() => removeImage(i)}
                aria-label="移除图片"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="chat-input-row">
        <button
          className="attach-button"
          title={atLimit ? `最多 ${MAX_IMAGES} 张` : '添加图片'}
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isStreaming || atLimit}
        >
          📎
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <textarea
          ref={textareaRef}
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={disabled ? '请先配置 API Key' : '输入消息，可粘贴/拖拽图片...'}
          disabled={disabled || isStreaming}
          rows={1}
        />
        <div className="chat-actions">
          {isStreaming ? (
            <button className="stop-button" onClick={onStop}>
              ⏹ 停止
            </button>
          ) : (
            <button
              className="send-button"
              onClick={handleSubmit}
              disabled={(!input.trim() && images.length === 0) || disabled || blockedByVision}
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
