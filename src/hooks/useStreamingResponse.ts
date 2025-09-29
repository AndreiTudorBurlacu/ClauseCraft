import { useState, useCallback } from 'react';

export const useStreamingResponse = () => {
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);

  const startStreaming = useCallback((messageId: string) => {
    setStreamingMessageId(messageId);
  }, []);

  const stopStreaming = useCallback(() => {
    setStreamingMessageId(null);
  }, []);

  return {
    streamingMessageId,
    startStreaming,
    stopStreaming,
    isStreaming: (messageId: string) => streamingMessageId === messageId
  };
};