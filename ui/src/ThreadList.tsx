import { useState, useEffect } from 'react';
import { Plus, MessageSquare, Calendar, ArrowRight, Trash2, RefreshCw } from 'lucide-react';

interface Thread {
  id: string;
  title: string;
  head: string;
  messages: any[];
}

interface ThreadListProps {
  onSelectThread: (threadId: string) => void;
}

const ThreadList = ({ onSelectThread }: ThreadListProps) => {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load threads from backend on mount
  useEffect(() => {
    loadThreads();
  }, []);

  const loadThreads = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/threads');
      if (response.ok) {
        const threadsData = await response.json();
        console.log('Loaded threads:', threadsData);
        // Threads are already sorted by the backend
        setThreads(threadsData || []);
      } else {
        setError('Failed to load threads');
        console.error('Failed to load threads');
      }
    } catch (error) {
      setError('Error loading threads');
      console.error('Error loading threads:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateThread = async () => {
    if (!newThreadTitle.trim()) return;

    try {
      const response = await fetch('/api/v1/threads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: newThreadTitle,
        })
      });

      if (response.ok) {
        const threadId = await response.text();
        setNewThreadTitle('');
        setIsCreating(false);
        // Reload threads from backend to get the updated list
        await loadThreads();
        onSelectThread(threadId);
      } else {
        alert('Failed to create thread. Please try again.');
      }
    } catch (error) {
      console.error('Error creating thread:', error);
      alert('Error creating thread. Please try again.');
    }
  };

  const handleSelectThread = (threadId: string) => {
    onSelectThread(threadId);
  };

  const handleDeleteThread = async (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this thread? This action cannot be undone.')) {
      try {
        const response = await fetch(`/api/v1/threads/${threadId}`, {
          method: 'DELETE',
        });

        if (response.ok) {
          // Reload threads from backend
          await loadThreads();
        } else {
          alert('Failed to delete thread. Please try again.');
        }
      } catch (error) {
        console.error('Error deleting thread:', error);
        alert('Error deleting thread. Please try again.');
      }
    }
  };

  const getMessageCount = (thread: Thread) => {
    return thread.messages ? thread.messages.length : 0;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent mb-2">
              AI Conversations
            </h1>
            <p className="text-gray-600">Manage your conversation threads with branching support</p>
          </div>
          <button
            onClick={loadThreads}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-all disabled:opacity-50"
            title="Refresh threads"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="text-sm font-medium">Refresh</span>
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Create New Thread Button */}
        <div className="mb-6">
          {!isCreating ? (
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 font-medium shadow-md hover:shadow-lg transition-all"
            >
              <Plus className="w-5 h-5" />
              New Conversation
            </button>
          ) : (
            <div className="bg-white rounded-xl shadow-md p-4 border border-gray-200">
              <input
                type="text"
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateThread()}
                placeholder="Enter conversation title..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-3"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleCreateThread}
                  disabled={!newThreadTitle.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create
                </button>
                <button
                  onClick={() => {
                    setIsCreating(false);
                    setNewThreadTitle('');
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Thread List */}
        {loading && threads.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center border border-gray-200">
            <RefreshCw className="w-16 h-16 mx-auto mb-4 text-gray-300 animate-spin" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">Loading conversations...</h3>
          </div>
        ) : threads.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center border border-gray-200">
            <MessageSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No conversations yet</h3>
            <p className="text-gray-500 mb-4">Create your first conversation to get started</p>
            <button
              onClick={() => setIsCreating(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-all"
            >
              <Plus className="w-5 h-5" />
              Create Conversation
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {threads.map((thread) => (
              <div
                key={thread.id}
                onClick={() => handleSelectThread(thread.id)}
                className="bg-white rounded-xl shadow-md p-5 border border-gray-200 hover:border-blue-300 hover:shadow-lg transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors mb-2">
                      {thread.title}
                    </h3>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <MessageSquare className="w-4 h-4" />
                        <span>{getMessageCount(thread)} messages</span>
                      </div>
                      <span className="text-xs text-gray-400">ID: {thread.id.substring(0, 8)}...</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => handleDeleteThread(thread.id, e)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                      title="Delete thread"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                    <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 text-center text-sm text-gray-500">
          <p>Threads are stored in the backend database</p>
        </div>
      </div>
    </div>
  );
};

export default ThreadList;
