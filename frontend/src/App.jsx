import React, { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import ChatPanel from './components/ChatPanel';
import SourcesPanel from './components/SourcesPanel';
import ScorePanel from './components/ScorePanel';
import DocumentsPanel from './components/DocumentsPanel';
import UploadPanel from './components/UploadPanel';
import * as api from './lib/api';

import './index.css';

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('citations');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [modelProvider, setModelProvider] = useState('ollama');
  const [availableProviders, setAvailableProviders] = useState(['ollama', 'openai', 'anthropic', 'huggingface']);
  const [isPersistentDisabled, setIsPersistentDisabled] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [isLeftSidebarCollapsed, setIsLeftSidebarCollapsed] = useState(false);
  const [isRightSidebarCollapsed, setIsRightSidebarCollapsed] = useState(false);
  
  // Custom toast notification system
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [health, providerInfo, documentList, sessionList] = await Promise.all([
          api.fetchRootStatus(),
          api.fetchProviderSettings(),
          api.fetchDocuments(),
          api.fetchSessions(),
        ]);

        setModelProvider(providerInfo.model_provider || health.model_provider || 'ollama');
        setAvailableProviders(providerInfo.available_providers || ['ollama', 'openai', 'anthropic', 'huggingface']);
        setSessions(sessionList);
        setDocuments(documentList || []);

        if (health.environment === 'production') {
          setIsPersistentDisabled(true);
        }

        if (sessionList.length > 0) {
          await handleSelectSession(sessionList[0].id, sessionList);
        } else {
          await handleCreateSession('General Support');
        }
      } catch (err) {
        console.error('Failed to initialize app state', err);
      }
    };

    loadInitialData();
  }, []);

  const triggerToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const handleSelectSession = async (sessionId) => {
    setActiveSessionId(sessionId);
    setSelectedMessageId(null);
    try {
      const data = await api.fetchSession(sessionId);
      setMessages(data.messages || []);
      
      // Auto-select last assistant response if available
      const assistantMsgs = (data.messages || []).filter(m => m.role === 'assistant');
      if (assistantMsgs.length > 0) {
        setSelectedMessageId(assistantMsgs[assistantMsgs.length - 1].id);
      }
    } catch (err) {
      console.error("Failed to load session details", err);
    }
  };

  const handleCreateSession = async (customName = null, type = 'persistent') => {
    try {
      const latestSessions = sessions.length > 0 ? sessions : await api.fetchSessions().catch(() => sessions);
      const name = customName || `Chat ${latestSessions.length + 1}`;
      const newSess = await api.createSession(name, type);
      setSessions(prev => [newSess, ...prev]);
      setActiveSessionId(newSess.id);
      setMessages([]);
      setSelectedMessageId(null);
      triggerToast(`New ${type} chat session created.`);
    } catch (err) {
      console.error("Failed to create session", err);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      await api.deleteSession(sessionId);
      const updated = sessions.filter(s => s.id !== sessionId);
      setSessions(updated);
      setDocuments(await api.fetchDocuments());
      
      if (activeSessionId === sessionId) {
        if (updated.length > 0) {
          handleSelectSession(updated[0].id);
        } else {
          handleCreateSession("General Support");
        }
      }
      triggerToast("Chat session deleted.");
    } catch (err) {
      console.error("Failed to delete session", err);
    }
  };

  const handleProviderChange = async (provider) => {
    try {
      const updated = await api.updateProvider(provider);
      setModelProvider(updated.model_provider || provider);
      setAvailableProviders(updated.available_providers || availableProviders);
      triggerToast(`Provider switched to ${provider.toUpperCase()}.`);
    } catch (err) {
      console.error('Failed to update provider', err);
      triggerToast(err.message || 'Failed to update provider.');
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || !activeSessionId) return;

    const currentInput = inputValue;
    setInputValue('');
    setIsLoading(true);

    // Optimistically add user message to list
    const tempUserMsg = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: currentInput,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const response = await api.sendMessage(activeSessionId, currentInput);
      setMessages(prev => {
        // filter out the temporary user message and add final saved messages
        const cleanPrev = prev.filter(m => !m.id.startsWith('temp-user-'));
        return [...cleanPrev, response];
      });
      
      // Auto-select the assistant response and open the scores/citations dashboard
      setSelectedMessageId(response.id);
      setIsLoading(false);
      
      // Reload sessions list to keep sidebar updated with recent messages/timestamps
      const updatedList = await api.fetchSessions();
      setSessions(updatedList);
    } catch (err) {
      console.error("Failed to send message", err);
      setIsLoading(false);
      // Append error message to chat
      setMessages(prev => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: "Failed to connect to support backend. Please ensure the server is running.",
          accuracy_score: 0.0,
          hallucination_score: 1.0,
          hallucination_details: [
            {
              claim: "System connection",
              issue: "error",
              closest_source_match: "None",
              explanation: err.message || "Network request failed"
            }
          ],
          created_at: new Date().toISOString()
        }
      ]);
    }
  };

  const handleUploadSuccess = (filename, type) => {
    setIsUploadOpen(false);
    triggerToast(`"${filename}" successfully indexed in ${type} mode.`);
    api.fetchDocuments().then(setDocuments).catch((err) => {
      console.error('Failed to refresh documents', err);
    });
    if (activeSessionId) {
      handleSelectSession(activeSessionId);
    }
  };

  // Find currently active session object
  const activeSession = sessions.find(s => s.id === activeSessionId);
  const isTemporarySession = activeSession?.session_type === 'temporary';
  
  // Find selected message object
  const selectedMessage = messages.find(m => m.id === selectedMessageId);
  const visibleDocuments = documents.filter((doc) => !activeSessionId || doc.session_id === activeSessionId || doc.session_id === null);

  return (
    <div className="app-container">
      <Sidebar 
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onCreateSession={() => {
          // Ask if they want temporary session or persistent session
          const persistentChoice = window.confirm("Create a persistent chat session?\n(Click Cancel for a temporary session-only chat)");
          handleCreateSession(null, persistentChoice ? 'persistent' : 'temporary');
        }}
        onDeleteSession={handleDeleteSession}
        currentModelProvider={modelProvider}
        availableProviders={availableProviders}
        onChangeProvider={handleProviderChange}
        isCollapsed={isLeftSidebarCollapsed}
        onToggleCollapse={() => setIsLeftSidebarCollapsed((value) => !value)}
      />

      <main className="main-dashboard">
        {/* Dynamic Temporary Mode Warn Banner */}
        {isTemporarySession && (
          <div className="temp-banner">
            <div className="temp-banner-content">
              <span>⚠️</span>
              <strong>Temporary Session Mode Active:</strong>
              <span>This chat and its uploaded documents are stored in memory and will be permanently deleted upon closing this window.</span>
            </div>
            <button 
              onClick={() => {
                if (window.confirm("Convert this chat to a permanent session?")) {
                  // Simply change session setting in SQLite
                  fetch(`http://localhost:8000/api/sessions/`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: activeSessionId, name: activeSession.name, session_type: 'persistent' })
                  }).then(() => {
                    handleSelectSession(activeSessionId);
                    api.fetchSessions().then(setSessions);
                    triggerToast("Session converted to permanent storage.");
                  });
                }
              }}
              style={{
                background: 'rgba(210, 153, 34, 0.2)',
                color: 'var(--accent-yellow)',
                border: '1px solid rgba(210, 153, 34, 0.4)',
                padding: '4px 10px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 'bold'
              }}
            >
              Make Permanent
            </button>
          </div>
        )}

        {/* Global Toast */}
        {toast && (
          <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            backgroundColor: 'var(--bg-sidebar)',
            border: '1px solid var(--border-color)',
            boxShadow: 'var(--glass-shadow)',
            color: 'var(--accent-blue)',
            padding: '12px 20px',
            borderRadius: '8px',
            zIndex: 1000,
            fontSize: '13px',
            fontWeight: 500,
            animation: 'slideDown 0.3s ease-out',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>✨</span>
            {toast}
          </div>
        )}

        <div className="top-nav">
          <div className="top-nav-title">
            {activeSession ? activeSession.name : "GigaCorp Customer Support"}
          </div>
          <div className="top-nav-actions">
            <label className="provider-control-inline">
              <span>Provider</span>
              <select value={modelProvider} onChange={(e) => handleProviderChange(e.target.value)}>
                {availableProviders.map((provider) => (
                  <option key={provider} value={provider}>{provider.toUpperCase()}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="workspace-grid">
          <ChatPanel 
            messages={messages}
            inputValue={inputValue}
            onChangeInput={setInputValue}
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
            selectedMessageId={selectedMessageId}
            onSelectMessage={setSelectedMessageId}
            onSelectTab={setActiveTab}
            onOpenUpload={() => setIsUploadOpen(true)}
          />

          <section className={`details-sidebar ${isRightSidebarCollapsed ? 'is-collapsed' : ''}`}>
            <div className="details-header">
              <button
                className="details-collapse-btn"
                onClick={() => setIsRightSidebarCollapsed((value) => !value)}
                title={isRightSidebarCollapsed ? 'Expand details panel' : 'Collapse details panel'}
                aria-label={isRightSidebarCollapsed ? 'Expand details panel' : 'Collapse details panel'}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {isRightSidebarCollapsed ? (
                    <polyline points="9 18 15 12 9 6" />
                  ) : (
                    <polyline points="15 18 9 12 15 6" />
                  )}
                </svg>
              </button>
              <button 
                className={`details-tab ${activeTab === 'citations' ? 'active' : ''}`}
                onClick={() => setActiveTab('citations')}
              >
                Citations
              </button>
              <button 
                className={`details-tab ${activeTab === 'scores' ? 'active' : ''}`}
                onClick={() => setActiveTab('scores')}
              >
                Factual Audit
              </button>
              <button 
                className={`details-tab ${activeTab === 'documents' ? 'active' : ''}`}
                onClick={() => setActiveTab('documents')}
              >
                Files
              </button>
            </div>
            
            <div className="details-content">
              {activeTab === 'citations' ? (
                <SourcesPanel selectedMessage={selectedMessage} />
              ) : activeTab === 'scores' ? (
                <ScorePanel selectedMessage={selectedMessage} />
              ) : (
                <DocumentsPanel documents={visibleDocuments} activeSession={activeSession} />
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Upload Document Modal */}
      {isUploadOpen && (
        <UploadPanel 
          sessionId={activeSessionId}
          isPersistentDisabled={isPersistentDisabled}
          onClose={() => setIsUploadOpen(false)}
          onUploadSuccess={handleUploadSuccess}
        />
      )}
    </div>
  );
}
