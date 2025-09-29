import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, Menu, Plus, Search, Settings, MessageSquare, Trash2, Upload, FileText } from 'lucide-react';
import { groqApi, GroqMessage } from './services/groqApi';
import { StreamingMessage } from './components/StreamingMessage';
import { useStreamingResponse } from './hooks/useStreamingResponse';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  attachments?: File[];
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: Date;
}

function App() {
  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: '1',
      title: 'Conversație nouă',
      messages: [
        {
          id: '1',
          content: 'Bună! Sunt aici să te ajut cu orice întrebări sau sarcini ai. Poți să îmi trimiți mesaje sau să încarci fișiere pentru analiză.',
          sender: 'ai',
          timestamp: new Date()
        }
      ],
      updatedAt: new Date()
    }
  ]);

  const [currentConversationId, setCurrentConversationId] = useState('1');
  const [inputMessage, setInputMessage] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const { streamingMessageId, startStreaming, stopStreaming, isStreaming } = useStreamingResponse();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const currentConversation = conversations.find(c => c.id === currentConversationId);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [currentConversation?.messages]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() && selectedFiles.length === 0) return;

    setError(null);
    const newMessage: Message = {
      id: Date.now().toString(),
      content: inputMessage,
      sender: 'user',
      timestamp: new Date(),
      attachments: selectedFiles.length > 0 ? [...selectedFiles] : undefined
    };

    const updatedConversations = conversations.map(conv => {
      if (conv.id === currentConversationId) {
        return {
          ...conv,
          messages: [...conv.messages, newMessage],
          updatedAt: new Date()
        };
      }
      return conv;
    });

    setConversations(updatedConversations);
    setInputMessage('');
    setSelectedFiles([]);
    
    // Create AI response message immediately for streaming
    const aiResponseId = (Date.now() + 1).toString();
    const aiResponse: Message = {
      id: aiResponseId,
      content: '',
      sender: 'ai',
      timestamp: new Date()
    };

    setConversations(prev => prev.map(conv => {
      if (conv.id === currentConversationId) {
        return {
          ...conv,
          messages: [...conv.messages, aiResponse],
          updatedAt: new Date()
        };
      }
      return conv;
    }));

    startStreaming(aiResponseId);
    setIsTyping(true);

    try {
      let aiResponseContent: string;

      if (selectedFiles.length > 0) {
        // Analizează fișierele împreună cu mesajul
        aiResponseContent = await groqApi.analyzeFiles(selectedFiles, inputMessage);
      } else {
        // Convertește istoricul conversației pentru Groq API
        const conversationHistory: GroqMessage[] = currentConversation?.messages
          .slice(-10) // Limitează la ultimele 10 mesaje pentru context
          .map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.content
          })) || [];

        // Adaugă mesajul curent
        conversationHistory.push({
          role: 'user',
          content: inputMessage
        });

        aiResponseContent = await groqApi.sendMessage(conversationHistory);
      }

      // Update the AI response with the actual content
      setConversations(prev => prev.map(conv => {
        if (conv.id === currentConversationId) {
          const updatedMessages = conv.messages.map(msg => 
            msg.id === aiResponseId 
              ? { ...msg, content: aiResponseContent }
              : msg
          );
          
          const updatedConv = {
            ...conv,
            messages: updatedMessages,
            updatedAt: new Date()
          };
          
          // Dacă este primul răspuns AI și titlul este încă "Conversație nouă", generează un titlu
          if (conv.title === 'Conversație nouă' && conv.messages.length <= 2) {
            updatedConv.title = generateConversationTitle(aiResponseContent);
          }
          
          return updatedConv;
        }
        return conv;
      }));
    } catch (error) {
      console.error('Error getting AI response:', error);
      setError(error instanceof Error ? error.message : 'A apărut o eroare la comunicarea cu AI-ul');
      
      // Update the AI response with error message
      setConversations(prev => prev.map(conv => {
        if (conv.id === currentConversationId) {
          const updatedMessages = conv.messages.map(msg => 
            msg.id === aiResponseId 
              ? { ...msg, content: 'Ne pare rău, a apărut o eroare la procesarea mesajului tău. Te rog încearcă din nou.' }
              : msg
          );
          
          return {
            ...conv,
            messages: updatedMessages,
            updatedAt: new Date()
          };
        }
        return conv;
      }));
    } finally {
      setIsTyping(false);
      setTimeout(() => stopStreaming(), 100);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handlePDFSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).filter(file => 
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      );
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files) {
      const newFiles = Array.from(e.dataTransfer.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const createNewConversation = () => {
    const newConversation: Conversation = {
      id: Date.now().toString(),
      title: 'Conversație nouă',
      messages: [
        {
          id: Date.now().toString(),
          content: 'Bună! Cu ce te pot ajuta astăzi?',
          sender: 'ai',
          timestamp: new Date()
        }
      ],
      updatedAt: new Date()
    };

    setConversations(prev => [newConversation, ...prev]);
    setCurrentConversationId(newConversation.id);
  };

  const generateConversationTitle = (aiResponse: string): string => {
    // Extrage și rezumă în 2-3 cuvinte relevante
    const cleanResponse = aiResponse
      .replace(/[•\-*→▪▫‣]/g, '') // Elimină bullet points
      .replace(/#+\s*/g, '') // Elimină markdown headers
      .replace(/\n+/g, ' ') // Înlocuiește newlines cu spații
      .replace(/[.!?,:;]/g, ' ') // Elimină punctuația
      .toLowerCase()
      .trim();
    
    // Extrage cuvintele importante (elimină cuvintele comune)
    const commonWords = ['să', 'de', 'la', 'în', 'cu', 'pe', 'pentru', 'din', 'ca', 'și', 'este', 'sunt', 'ai', 'am', 'avea', 'face', 'pot', 'poți', 'poate', 'vom', 'veți', 'vor', 'un', 'o', 'unei', 'unor', 'acest', 'această', 'aceste', 'acești', 'te', 'mă', 'se', 'ne', 'vă', 'îți', 'îmi', 'își', 'ne-', 'v-', 't-', 'm-', 's-'];
    
    const words = cleanResponse
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.includes(word))
      .slice(0, 10); // Ia primele 10 cuvinte relevante
    
    // Selectează 2-3 cuvinte reprezentative
    let title = '';
    if (words.length >= 3) {
      title = words.slice(0, 3).join(' ');
    } else if (words.length >= 2) {
      title = words.slice(0, 2).join(' ');
    } else if (words.length >= 1) {
      title = words[0];
    } else {
      title = 'Conversație';
    }
    
    // Capitalizează prima literă
    title = title.charAt(0).toUpperCase() + title.slice(1);
    
    return title;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className={`bg-gray-900 text-white transition-all duration-300 ${sidebarOpen ? 'w-80' : 'w-0 overflow-hidden'}`}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b border-gray-700">
            <button
              onClick={createNewConversation}
              className="w-full flex items-center gap-3 p-3 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Plus className="w-5 h-5" />
              <span>Conversație nouă</span>
            </button>
          </div>

          {/* Search */}
          <div className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Caută conversații..."
                className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                onClick={() => setCurrentConversationId(conversation.id)}
                className={`p-4 border-b border-gray-800 cursor-pointer hover:bg-gray-800 transition-colors ${
                  currentConversationId === conversation.id ? 'bg-gray-800' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <MessageSquare className="w-5 h-5 mt-0.5 text-gray-400" />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm truncate">{conversation.title}</h3>
                    <p className="text-xs text-gray-400 mt-1">
                      {conversation.messages[conversation.messages.length - 1]?.content.substring(0, 50)}...
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Settings */}
          <div className="p-4 border-t border-gray-700">
            <button className="w-full flex items-center gap-3 p-3 hover:bg-gray-800 rounded-lg transition-colors">
              <Settings className="w-5 h-5" />
              <span>Setări</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Bar */}
        <div className="bg-white border-b border-gray-200 p-4 flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span>ClauseCraft</span>
          <h1 className="font-semibold text-gray-800">
            {currentConversation?.title || 'Chat AI'}
          </h1>
        </div>

        {/* Messages */}
        <div 
          className={`flex-1 overflow-y-auto p-6 ${dragOver ? 'bg-blue-50' : 'bg-gray-50'}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {dragOver && (
            <div className="fixed inset-0 bg-blue-500/10 flex items-center justify-center z-10">
              <div className="bg-white rounded-lg shadow-lg p-8 text-center">
                <Upload className="w-12 h-12 text-blue-500 mx-auto mb-4" />
                <p className="text-gray-600">Eliberează pentru a încărca fișierele</p>
              </div>
            </div>
          )}

          <div className="max-w-4xl mx-auto space-y-8">
            {currentConversation?.messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-center'}`}
              >
                {message.sender === 'user' ? (
                  <div className="max-w-xs lg:max-w-md xl:max-w-lg px-4 py-3 rounded-2xl bg-blue-500 text-white">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                    {message.attachments && (
                      <div className="mt-3 space-y-2">
                        {message.attachments.map((file, index) => (
                          <div
                            key={index}
                            className="p-2 rounded-lg text-xs bg-blue-400/30"
                          >
                            <div className="flex items-center gap-2">
                              {file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf') ? (
                                <FileText className="w-3 h-3 text-red-500" />
                              ) : (
                                <Paperclip className="w-3 h-3" />
                              )}
                              <span className="truncate">{file.name}</span>
                              <span className="text-xs opacity-70">
                                ({formatFileSize(file.size)})
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-xs mt-2 opacity-70">
                      {message.timestamp.toLocaleTimeString('ro-RO', { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </p>
                  </div>
                ) : (
                  <div className="max-w-3xl w-full">
                    <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100">
                      <StreamingMessage 
                        content={message.content}
                        isStreaming={isStreaming(message.id)}
                        onStreamComplete={() => stopStreaming()}
                      />
                      {message.attachments && (
                        <div className="mt-3 space-y-2">
                          {message.attachments.map((file, index) => (
                            <div
                              key={index}
                              className="p-2 rounded-lg text-xs bg-gray-100"
                            >
                              <div className="flex items-center gap-2">
                                {file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf') ? (
                                  <FileText className="w-3 h-3 text-red-500" />
                                ) : (
                                  <Paperclip className="w-3 h-3" />
                                )}
                                <span className="truncate">{file.name}</span>
                                <span className="text-xs opacity-70">
                                  ({formatFileSize(file.size)})
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <p className="text-xs mt-2 text-gray-500">
                        {message.timestamp.toLocaleTimeString('ro-RO', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-center">
                <div className="max-w-3xl w-full">
                  <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-100">
                    <div className="flex items-center gap-1">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className="text-sm text-gray-500 ml-2">AI scrie...</span>
                  </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="bg-white border-t border-gray-200 p-6">
          <div className="max-w-4xl mx-auto">
            {/* Error Message */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
                <button
                  onClick={() => setError(null)}
                  className="text-xs text-red-500 hover:text-red-700 mt-1"
                >
                  Închide
                </button>
              </div>
            )}

            {/* Selected Files */}
            {selectedFiles.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2"
                  >
                    {file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf') ? (
                      <FileText className="w-4 h-4 text-red-500" />
                    ) : (
                      <Paperclip className="w-4 h-4 text-blue-500" />
                    )}
                    <span className="text-sm text-blue-700">{file.name}</span>
                    <span className="text-xs text-blue-500">({formatFileSize(file.size)})</span>
                    <button
                      onClick={() => setSelectedFiles(files => files.filter((_, i) => i !== index))}
                      className="text-blue-500 hover:text-blue-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-3">
              <div className="flex-1 relative">
                <textarea
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Scrie un mesaj..."
                  className="w-full p-3 pr-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  rows={1}
                  style={{ minHeight: '44px', maxHeight: '120px' }}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".txt,.md,.doc,.docx,image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <input
                  ref={pdfInputRef}
                  type="file"
                  multiple
                  accept=".pdf"
                  onChange={handlePDFSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute right-12 top-2 p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  title="Încarcă fișiere"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <button
                  onClick={() => pdfInputRef.current?.click()}
                  className="absolute right-2 top-2 p-2 text-red-400 hover:text-red-600 transition-colors"
                  title="Încarcă PDF"
                >
                  <FileText className="w-5 h-5" />
                </button>
              </div>
              <button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() && selectedFiles.length === 0}
                className="p-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;