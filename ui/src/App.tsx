import { useState } from 'react';
import AIChatApp from './ai_chat_fork_ui';
import ThreadList from './ThreadList';

function App() {
  const [currentThreadId, setCurrentThreadId] = useState<string | null>(null);

  const handleSelectThread = (threadId: string) => {
    setCurrentThreadId(threadId);
  };

  const handleBackToThreadList = () => {
    setCurrentThreadId(null);
  };

  return (
    <>
      {currentThreadId ? (
        <AIChatApp threadId={currentThreadId} onBack={handleBackToThreadList} />
      ) : (
        <ThreadList onSelectThread={handleSelectThread} />
      )}
    </>
  );
}

export default App;
