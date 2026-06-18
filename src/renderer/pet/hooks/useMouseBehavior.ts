import { useCallback, useRef } from 'react';

interface UseMouseBehaviorOptions {
  onSingleClick: () => void;
  onDoubleClick: () => void;
  clickThreshold?: number;
}

export function useMouseBehavior({
  onSingleClick,
  onDoubleClick,
  clickThreshold = 300,
}: UseMouseBehaviorOptions) {
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const clickCountRef = useRef(0);

  const handleClick = useCallback(() => {
    clickCountRef.current += 1;

    if (clickCountRef.current === 1) {
      // Start timer for single click detection
      clickTimeoutRef.current = setTimeout(() => {
        if (clickCountRef.current === 1) {
          onSingleClick();
        }
        clickCountRef.current = 0;
      }, clickThreshold);
    } else if (clickCountRef.current === 2) {
      // Double click detected
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
        clickTimeoutRef.current = null;
      }
      clickCountRef.current = 0;
      onDoubleClick();
    }
  }, [onSingleClick, onDoubleClick, clickThreshold]);

  const handleDoubleClick = useCallback(() => {
    // This is a backup handler - the main logic is in handleClick
    // But we keep it for explicit double-click events
  }, []);

  const handleContextMenu = useCallback(() => {
    window.petAPI.showContextMenu();
  }, []);

  return {
    handleClick,
    handleDoubleClick,
    handleContextMenu,
  };
}