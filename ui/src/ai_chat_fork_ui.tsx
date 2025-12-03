import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Edit2, Check, X, GitBranch, FileText, ChevronDown, ChevronRight, Upload, Paperclip, ExternalLink, ArrowLeft } from 'lucide-react';

interface Message {
  id: string;
  threadId: string;
  content: string;
  role: string;
  inputDocuments?: string[];
  artifacts?: string[];
  parentId: string | null;
  children: string[];
}

interface MessagesMap {
  [key: string]: Message;
}

interface AIChatAppProps {
  threadId: string;
  onBack: () => void;
}

const AIChatApp = ({ threadId, onBack }: AIChatAppProps) => {
  const THREAD_ID = threadId;
  const [messages, setMessages] = useState<MessagesMap>({});
  const [head, setHead] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editFiles, setEditFiles] = useState<File[]>([]);
  const [showGraph, setShowGraph] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [threadTitle, setThreadTitle] = useState('New Conversation');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const loadThread = useCallback(async () => {
    try {
      const response = await fetch(`/api/v1/threads/${THREAD_ID}`);
      if (response.ok) {
        const thread = await response.json();

        console.log('Loaded thread:', thread);

        // Convert messages array to object keyed by ID
        const messagesObj: MessagesMap = {};
        if (thread.messages && Array.isArray(thread.messages)) {
          thread.messages.forEach((msg: Message) => {
            messagesObj[msg.id] = msg;
          });
        }

        setMessages(messagesObj);
        setHead(thread.head);
        setThreadTitle(thread.title || 'Conversation');

        console.log('Messages set:', messagesObj);
        console.log('Head set:', thread.head);
      } else {
        console.error('Thread not found, starting fresh');
        setThreadTitle('New Conversation');
      }
    } catch (error) {
      console.error('Error loading thread:', error);
      setThreadTitle('Error Loading Thread');
    }
  }, [THREAD_ID]);

  // Load thread data on mount or when threadId changes
  useEffect(() => {
    // Clear previous thread data
    setMessages({});
    setHead(null);
    setThreadTitle('Loading...');
    setInput('');
    setEditingId(null);
    setEditContent('');
    setEditFiles([]);
    setShowGraph(false);
    setSelectedFiles([]);

    // Load new thread
    loadThread();
  }, [THREAD_ID, loadThread]);

  // Helper to convert File to base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const base64 = reader.result.split(',')[1];
          resolve(base64);
        } else {
          reject(new Error('Failed to read file'));
        }
      };
      reader.onerror = error => reject(error);
    });
  };

  // Get the current conversation path from root to HEAD
  const getConversationPath = (): string[] => {
    const path: string[] = [];
    let currentId: string | null = head;
    while (currentId) {
      path.unshift(currentId);
      currentId = messages[currentId]?.parentId || null;
    }
    return path;
  };

  const conversationPath = getConversationPath();

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationPath]);

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Send a new message
  const sendMessage = async () => {
    if (!input.trim() && selectedFiles.length === 0) return;

    setLoading(true);

    try {
      // Convert files to base64
      const inputFiles = await Promise.all(
        selectedFiles.map(async (file) => ({
          fileName: file.name,
          contents: await fileToBase64(file)
        }))
      );

      // Call backend API
      const response = await fetch(`/api/v1/threads/${THREAD_ID}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: input,
          parentId: head || '',
          inputFiles: inputFiles
        })
      });

      if (response.ok) {
        const thread = await response.json();

        // Update messages from response
        const messagesObj: MessagesMap = {};
        if (thread.messages && Array.isArray(thread.messages)) {
          thread.messages.forEach((msg: Message) => {
            messagesObj[msg.id] = msg;
          });
        }

        setMessages(messagesObj);
        setHead(thread.head);
        setInput('');
        setSelectedFiles([]);
      } else {
        console.error('Failed to send message');
        alert('Failed to send message. Please try again.');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Start editing a message
  const startEdit = (messageId: string) => {
    setEditingId(messageId);
    setEditContent(messages[messageId].content);
    setEditFiles([]);
  };

  // Handle edit file selection
  const handleEditFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setEditFiles(prev => [...prev, ...files]);
  };

  const removeEditFile = (index: number) => {
    setEditFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Save edited message (creates a fork)
  const saveEdit = async () => {
    if (!editingId || (!editContent.trim() && editFiles.length === 0)) {
      setEditingId(null);
      return;
    }

    setLoading(true);

    try {
      const originalMessage = messages[editingId];

      // Convert files to base64
      const inputFiles = await Promise.all(
        editFiles.map(async (file) => ({
          fileName: file.name,
          contents: await fileToBase64(file)
        }))
      );

      // Send the edited message to backend
      const response = await fetch(`/api/v1/threads/${THREAD_ID}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: editContent || 'Uploaded documents',
          parentId: originalMessage.parentId || '',
          inputFiles: inputFiles
        })
      });

      if (response.ok) {
        const thread = await response.json();

        // Update messages from response
        const messagesObj: MessagesMap = {};
        if (thread.messages && Array.isArray(thread.messages)) {
          thread.messages.forEach((msg: Message) => {
            messagesObj[msg.id] = msg;
          });
        }

        setMessages(messagesObj);
        setHead(thread.head);
        setEditingId(null);
        setEditFiles([]);
      } else {
        console.error('Failed to save edit');
        alert('Failed to save edit. Please try again.');
      }
    } catch (error) {
      console.error('Error saving edit:', error);
      alert('Error saving edit. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Switch to a different conversation branch
  const switchBranch = (messageId: string) => {
    setHead(messageId);
    setShowGraph(false);
  };

  // Download file handler
  const handleDownloadFile = async (messageId: string, fileName: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();

    try {
      const response = await fetch(`/api/v1/threads/${THREAD_ID}/messages/${messageId}/documents/${fileName}`, {
        method: 'POST',
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        console.error('Failed to download file');
        alert('Failed to download file. Please try again.');
      }
    } catch (error) {
      console.error('Error downloading file:', error);
      alert('Error downloading file. Please try again.');
    }
  };

  // Render conversation graph
  const renderGraph = () => {
    const rendered = new Set<string>();

    const renderNode = (messageId: string, depth: number = 0): React.ReactElement | null => {
      if (rendered.has(messageId) || !messages[messageId]) return null;
      rendered.add(messageId);

      const msg = messages[messageId];
      const isInCurrentPath = conversationPath.includes(messageId);
      const isHead = messageId === head;
      const hasBranches = msg.children && msg.children.length > 1;

      return (
        <div key={messageId} style={{ marginLeft: `${depth * 20}px` }}>
          <div
            onClick={() => switchBranch(messageId)}
            className={`p-2.5 mb-1.5 rounded-lg cursor-pointer text-sm transition-all ${
              isHead
                ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-md'
                : isInCurrentPath
                ? 'bg-blue-50 text-blue-900 border border-blue-200'
                : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${msg.role === 'user' ? 'bg-emerald-500' : 'bg-violet-500'}`} />
              <span className="font-medium capitalize">{msg.role}</span>
              {hasBranches && (
                <span className="text-xs bg-amber-500 text-white px-1.5 py-0.5 rounded-full">
                  {msg.children.length} branches
                </span>
              )}
              {isHead && <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded-full">HEAD</span>}
            </div>
            <div className="ml-4 truncate mt-1">{msg.content.substring(0, 60)}...</div>
          </div>
          {msg.children && msg.children.length > 0 && (
            <div className="border-l-2 border-gray-300 ml-2">
              {msg.children.map((childId: string) => renderNode(childId, depth + 1))}
            </div>
          )}
        </div>
      );
    };

    // Find root messages (those with no parent or empty parent string)
    const roots = Object.values(messages).filter(m => !m.parentId || m.parentId === '');
    console.log('Graph roots:', roots);

    if (roots.length === 0) {
      return <div className="text-gray-500 text-sm">No messages to display</div>;
    }

    return <>{roots.map(root => renderNode(root.id))}</>;
  };

  // Get artifacts and input docs for current conversation
  const currentArtifacts: Array<{ id: string; title: string; url: string; createdAt: string; messageId: string }> = [];
  const currentInputDocs: Array<{ id: string; title: string; url: string; uploadedAt: string; messageId: string }> = [];

  conversationPath.forEach(msgId => {
    const msg = messages[msgId];
    if (msg?.artifacts) {
      msg.artifacts.forEach((artifactName: string) => {
        currentArtifacts.push({
          id: artifactName,
          title: artifactName,
          url: `/api/v1/threads/${THREAD_ID}/artifacts/${artifactName}`,
          createdAt: new Date().toISOString(),
          messageId: msgId
        });
      });
    }
    if (msg?.inputDocuments) {
      msg.inputDocuments.forEach((docName: string) => {
        currentInputDocs.push({
          id: docName,
          title: docName,
          url: `/api/v1/threads/${THREAD_ID}/documents/${docName}`,
          uploadedAt: new Date().toISOString(),
          messageId: msgId
        });
      });
    }
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-4 flex-1">
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-lg transition-all"
              title="Back to thread list"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-semibold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">{threadTitle}</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                {loading ? 'Processing...' : 'Intelligent conversation with forking'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowGraph(!showGraph)}
            className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-all shadow-sm hover:shadow"
            disabled={loading}
          >
            <GitBranch className="w-4 h-4" />
            <span className="font-medium">Branches</span>
            {showGraph ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        {/* Conversation Graph */}
        {showGraph && (
          <div className="bg-white border-b border-gray-200 p-6 max-h-96 overflow-y-auto shadow-inner">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <GitBranch className="w-4 h-4" />
                Conversation Branches
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-gray-600">User</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-violet-500"></span>
                  <span className="text-gray-600">AI</span>
                </div>
              </div>
            </div>
            <div className="text-xs text-gray-500 mb-4 bg-blue-50 p-3 rounded-lg border border-blue-100 flex items-start gap-2">
              <span className="text-blue-600 font-semibold">💡</span>
              <div>
                <div className="font-medium mb-1">How to use:</div>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Click any message to jump to that point in the conversation</li>
                  <li>Messages with <span className="bg-amber-500 text-white px-1 rounded text-[10px]">N branches</span> have multiple responses</li>
                  <li>The blue highlighted path shows your current conversation</li>
                </ul>
              </div>
            </div>
            <div className="space-y-1">
              {renderGraph()}
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {conversationPath.length === 0 && (
            <div className="text-center text-gray-500 mt-10">
              <p>No messages yet. Send a message to start the conversation!</p>
              <p className="text-sm mt-2">Debug info:</p>
              <pre className="text-xs mt-2 bg-gray-100 p-2 rounded">
                {JSON.stringify({ head, messageCount: Object.keys(messages).length }, null, 2)}
              </pre>
            </div>
          )}
          {conversationPath.map((messageId) => {
            const msg = messages[messageId];
            if (!msg) return null;

            const isEditing = editingId === messageId;
            const hasSiblings = msg.parentId && messages[msg.parentId]?.children?.length > 1;

            const msgInputDocs = (msg.inputDocuments || []).map((docName: string) => ({
              id: docName,
              title: docName,
              url: `/api/v1/threads/${THREAD_ID}/documents/${docName}`
            }));

            const msgArtifacts = (msg.artifacts || []).map((artifactName: string) => ({
              id: artifactName,
              title: artifactName,
              url: `/api/v1/threads/${THREAD_ID}/artifacts/${artifactName}`
            }));

            return (
              <div key={messageId} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-3xl ${msg.role === 'user' ? 'w-full' : 'w-full'}`}>
                  {hasSiblings && msg.parentId && (
                    <div className="flex items-center gap-2 mb-2 text-xs text-gray-500 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200 w-fit">
                      <GitBranch className="w-3 h-3" />
                      <span className="font-medium">{messages[msg.parentId].children.length} branches available</span>
                    </div>
                  )}
                  
                  <div className={`rounded-2xl p-4 shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white'
                      : 'bg-white border border-gray-200'
                  }`}>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          msg.role === 'user' ? 'bg-blue-500' : 'bg-gradient-to-br from-violet-500 to-purple-600'
                        }`}>
                          <span className="text-white text-sm font-semibold">
                            {msg.role === 'user' ? 'U' : 'AI'}
                          </span>
                        </div>
                        <span className="font-semibold text-sm">
                          {msg.role === 'user' ? 'You' : 'AI Assistant'}
                        </span>
                      </div>
                      {msg.role === 'user' && !isEditing && !loading && (
                        <button
                          onClick={() => startEdit(messageId)}
                          className="hover:bg-blue-600 p-1.5 rounded-lg transition-colors"
                          title="Edit message (creates new branch)"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="space-y-3">
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full p-3 border border-gray-300 rounded-xl text-gray-900 min-h-24 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                          autoFocus
                          disabled={loading}
                          placeholder="Edit your message or add documents..."
                        />

                        {/* File Upload for Edit */}
                        <div className="space-y-2">
                          <input
                            ref={editFileInputRef}
                            type="file"
                            multiple
                            onChange={handleEditFileSelect}
                            className="hidden"
                            accept=".pdf,.doc,.docx,.txt"
                          />
                          <button
                            onClick={() => editFileInputRef.current?.click()}
                            disabled={loading}
                            className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Upload className="w-4 h-4" />
                            Add Documents
                          </button>

                          {/* Selected Files Display */}
                          {editFiles.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {editFiles.map((file, idx) => (
                                <div key={idx} className="flex items-center gap-2 bg-blue-50 text-blue-900 px-3 py-2 rounded-lg text-sm border border-blue-200">
                                  <Paperclip className="w-4 h-4" />
                                  <span className="truncate max-w-xs">{file.name}</span>
                                  <button
                                    onClick={() => removeEditFile(idx)}
                                    className="hover:bg-blue-200 rounded p-0.5"
                                    disabled={loading}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={saveEdit}
                            disabled={loading || (!editContent.trim() && editFiles.length === 0)}
                            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Check className="w-4 h-4" />
                            {loading ? 'Saving...' : 'Save as new branch'}
                          </button>
                          <button
                            onClick={() => {
                              setEditingId(null);
                              setEditFiles([]);
                            }}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <X className="w-4 h-4" /> Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>

                        {/* Input Documents */}
                        {msgInputDocs.length > 0 && (
                          <div className="mt-4 pt-4 border-t border-blue-400/20">
                            <div className="text-sm opacity-90 mb-2 font-medium">📎 Attached documents:</div>
                            <div className="space-y-1.5">
                              {msgInputDocs.map((doc: { id: string; title: string; url: string }) => (
                                <a
                                  key={doc.id}
                                  href="#"
                                  onClick={(e) => handleDownloadFile(messageId, doc.title, e)}
                                  className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                                    msg.role === 'user'
                                      ? 'bg-blue-500 hover:bg-blue-400'
                                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                                  }`}
                                >
                                  <FileText className="w-4 h-4 flex-shrink-0" />
                                  <span className="truncate">{doc.title}</span>
                                  <ExternalLink className="w-3 h-3 ml-auto flex-shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Generated Artifacts */}
                        {msgArtifacts.length > 0 && (
                          <div className="mt-4 pt-4 border-t border-gray-200">
                            <div className="text-sm text-gray-600 mb-2 font-medium">✨ Generated {msgArtifacts.length} document{msgArtifacts.length > 1 ? 's' : ''}</div>
                            <div className="space-y-1.5">
                              {msgArtifacts.map((art: { id: string; title: string; url: string }) => (
                                <a
                                  key={art.id}
                                  href="#"
                                  onClick={(e) => handleDownloadFile(messageId, art.title, e)}
                                  className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-900 border border-violet-200 transition-colors cursor-pointer"
                                >
                                  <FileText className="w-4 h-4 flex-shrink-0" />
                                  <span className="truncate">{art.title}</span>
                                  <ExternalLink className="w-3 h-3 ml-auto flex-shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-white/80 backdrop-blur-sm border-t border-gray-200 px-6 py-4 shadow-lg">
          {/* Selected Files Preview */}
          {selectedFiles.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {selectedFiles.map((file, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-blue-50 text-blue-900 px-3 py-2 rounded-lg text-sm border border-blue-200">
                  <Paperclip className="w-4 h-4" />
                  <span className="truncate max-w-xs">{file.name}</span>
                  <button onClick={() => removeFile(idx)} className="hover:bg-blue-200 rounded p-0.5">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileSelect}
              className="hidden"
              accept=".pdf,.doc,.docx,.txt"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              title="Upload documents"
              disabled={loading}
            >
              <Upload className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !loading && sendMessage()}
              placeholder="Type your message..."
              className="flex-1 px-5 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm disabled:opacity-50"
              disabled={loading}
            />
            <button
              onClick={sendMessage}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 font-medium shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              <Send className="w-5 h-5" />
              {loading ? 'Sending...' : 'Send'}
            </button>
          </div>
        </div>
      </div>

      {/* Documents Panel */}
      <div className="w-96 bg-white border-l border-gray-200 flex flex-col shadow-xl">
        <div className="px-5 py-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
          <h2 className="text-lg font-semibold text-gray-900">Documents</h2>
          <p className="text-sm text-gray-500 mt-1">Generated & uploaded files</p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Generated Documents */}
          <div className="border-b border-gray-200">
            <div className="px-5 py-4 bg-gradient-to-r from-violet-50 to-purple-50 border-b border-violet-100">
              <h3 className="text-sm font-semibold text-violet-900 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-violet-500"></div>
                Generated Documents
                <span className="ml-auto text-xs bg-violet-200 text-violet-900 px-2 py-0.5 rounded-full">{currentArtifacts.length}</span>
              </h3>
            </div>
            {currentArtifacts.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No documents generated yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {currentArtifacts.map((artifact: { id: string; title: string; url: string; createdAt: string; messageId: string }) => (
                  <a
                    key={artifact.id}
                    href="#"
                    onClick={(e) => handleDownloadFile(artifact.messageId, artifact.title, e)}
                    className="block px-5 py-4 hover:bg-violet-50 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-violet-600 mt-1 flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-gray-900 group-hover:text-violet-700 mb-1 break-words transition-colors">
                          {artifact.title}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatDate(artifact.createdAt)}
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-violet-600 flex-shrink-0 mt-1 transition-colors" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Uploaded Documents */}
          <div>
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-100">
              <h3 className="text-sm font-semibold text-emerald-900 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                Uploaded Documents
                <span className="ml-auto text-xs bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full">{currentInputDocs.length}</span>
              </h3>
            </div>
            {currentInputDocs.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Upload className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No documents uploaded yet</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {currentInputDocs.map((doc: { id: string; title: string; url: string; uploadedAt: string; messageId: string }) => (
                  <a
                    key={doc.id}
                    href="#"
                    onClick={(e) => handleDownloadFile(doc.messageId, doc.title, e)}
                    className="block px-5 py-4 hover:bg-emerald-50 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-emerald-600 mt-1 flex-shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-gray-900 group-hover:text-emerald-700 mb-1 break-words transition-colors">
                          {doc.title}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatDate(doc.uploadedAt)}
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-emerald-600 flex-shrink-0 mt-1 transition-colors" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIChatApp;