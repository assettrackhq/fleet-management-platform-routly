import { useCallback, useRef, useState } from 'react';

interface UseDrawingHistoryOptions<T> {
  initialState: T;
  maxHistory?: number;
}

export function useDrawingHistory<T>({
  initialState,
  maxHistory = 50,
}: UseDrawingHistoryOptions<T>) {
  const [history, setHistory] = useState<T[]>([initialState]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const isInternalUpdate = useRef(false);

  const currentState = history[currentIndex];

  // Push new state to history
  const pushState = useCallback(
    (newState: T) => {
      if (isInternalUpdate.current) {
        isInternalUpdate.current = false;
        return;
      }

      setHistory((prev) => {
        // Remove any future states if we've undone
        const newHistory = prev.slice(0, currentIndex + 1);
        // Add new state
        newHistory.push(newState);
        // Trim if exceeds max
        if (newHistory.length > maxHistory) {
          newHistory.shift();
          return newHistory;
        }
        return newHistory;
      });
      setCurrentIndex((prev) => Math.min(prev + 1, maxHistory - 1));
    },
    [currentIndex, maxHistory]
  );

  // Undo
  const undo = useCallback((): T | null => {
    if (currentIndex <= 0) return null;

    isInternalUpdate.current = true;
    const newIndex = currentIndex - 1;
    setCurrentIndex(newIndex);
    return history[newIndex];
  }, [currentIndex, history]);

  // Redo
  const redo = useCallback((): T | null => {
    if (currentIndex >= history.length - 1) return null;

    isInternalUpdate.current = true;
    const newIndex = currentIndex + 1;
    setCurrentIndex(newIndex);
    return history[newIndex];
  }, [currentIndex, history]);

  // Reset history
  const resetHistory = useCallback((state: T) => {
    setHistory([state]);
    setCurrentIndex(0);
  }, []);

  // Clear and reset to initial
  const clearHistory = useCallback(() => {
    setHistory([initialState]);
    setCurrentIndex(0);
  }, [initialState]);

  return {
    currentState,
    pushState,
    undo,
    redo,
    canUndo: currentIndex > 0,
    canRedo: currentIndex < history.length - 1,
    resetHistory,
    clearHistory,
    historyLength: history.length,
    currentIndex,
  };
}
