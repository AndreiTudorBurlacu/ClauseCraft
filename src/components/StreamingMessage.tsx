import React, { useState, useEffect } from 'react';
import { marked } from 'marked';
import Prism from 'prismjs';
import 'prismjs/themes/prism.css';

// Load languages you need
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-markup'; // for HTML/XML
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-css';

interface StreamingMessageProps {
  content: string;
  isStreaming?: boolean;
  onStreamComplete?: () => void;
}

export const StreamingMessage: React.FC<StreamingMessageProps> = ({
  content,
  isStreaming = false,
  onStreamComplete
}) => {
  const [displayedContent, setDisplayedContent] = useState('');
  const [isComplete, setIsComplete] = useState(!isStreaming);

  useEffect(() => {
    if (!isStreaming) {
      setDisplayedContent(content);
      setIsComplete(true);
      return;
    }

    let currentIndex = 0;
    const streamingSpeed = 20; // milliseconds per character

    const streamText = () => {
      if (currentIndex < content.length) {
        setDisplayedContent(content.slice(0, currentIndex + 1));
        currentIndex++;
        setTimeout(streamText, streamingSpeed);
      } else {
        setIsComplete(true);
        onStreamComplete?.();
      }
    };

    streamText();
  }, [content, isStreaming, onStreamComplete]);

  useEffect(() => {
    if (isComplete) {
      // Highlight code blocks after streaming is complete
      setTimeout(() => {
        Prism.highlightAll();
      }, 100);
    }
  }, [isComplete]);

  // Configure marked options
  marked.setOptions({
    breaks: true,
    gfm: true,
  });

  const formatContent = (text: string) => {
    try {
      // Convert markdown to HTML
      const html = marked(text);
      return html;
    } catch (error) {
      // Fallback to plain text if markdown parsing fails
      return text.replace(/\n/g, '<br>');
    }
  };

  return (
    <div className="streaming-message">
      <div 
        className="prose prose-gray max-w-none"
        dangerouslySetInnerHTML={{ 
          __html: formatContent(displayedContent) 
        }}
      />
      {isStreaming && !isComplete && (
        <span className="inline-block w-2 h-5 bg-blue-500 animate-pulse ml-1" />
      )}
    </div>
  );
};