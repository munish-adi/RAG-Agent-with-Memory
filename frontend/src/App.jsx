import React, { useEffect, useMemo, useState } from 'react';
import { MoonStar, SunMedium, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
import WorkspaceShell from './components/workspace/WorkspaceShell';
import ZeroStateDashboard from './components/workspace/ZeroStateDashboard';
import SplitScreenChat from './components/workspace/SplitScreenChat';
import UploadPanel from './components/UploadPanel';
import SourcePickerModal from './components/SourcePickerModal';
import DocumentsPanel from './components/DocumentsPanel';
import * as api from './lib/api';

function uniqueIds(ids) {
  return [...new Set(ids.filter(Boolean))];
}

function normalizeFileName(name = '') {
  return name.toLowerCase().replace(/\.[^.]+$/, '');
}

function resolveTaggedDocumentIds(text, documents) {
  const tagMatches = text.match(/@([\w.-]+)/g) || [];
  if (tagMatches.length === 0) return [];

  const normalizedDocs = documents.map((doc) => ({
    ...doc,
    normalizedName: normalizeFileName(doc.name),
  }));

  const resolvedIds = [];

  tagMatches.forEach((tag) => {
    const rawTag = normalizeFileName(tag.slice(1));
    const exactMatch = normalizedDocs.find((doc) => doc.normalizedName === rawTag);
    if (exactMatch) {
      resolvedIds.push(exactMatch.id);
      return;
    }

    const partialMatch = normalizedDocs.find((doc) => doc.normalizedName.includes(rawTag) || rawTag.includes(doc.normalizedName));
    if (partialMatch) {
      resolvedIds.push(partialMatch.id);
    }
  });

  return uniqueIds(resolvedIds);
}

function detectStructuredIntent(prompt) {
  const lowered = prompt.toLowerCase();
  if (lowered.includes('email') || lowered.includes('draft a response') || lowered.includes('compose reply')) {
    return 'email';
  }
  if (lowered.includes('summary') || lowered.includes('summarize')) {
    return 'summary';
  }
  return undefined;
}

function useTheme() {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = window.localStorage.getItem('helpharbor-theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkMode ? 'dark' : 'light';
    window.localStorage.setItem('helpharbor-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  return [isDarkMode, setIsDarkMode];
}

/* 1. Complaints Log View Panel */
function ComplaintsLogView({ complaints, onStartComplaint, onUpdateStatus }) {
  const [filter, setFilter] = useState('All');
  
  const filtered = useMemo(() => {
    if (filter === 'All') return complaints;
    return complaints.filter((c) => c.status === filter);
  }, [complaints, filter]);

  return (
    <div className="full-view-container">
      <div className="view-header">
        <h2>Customer Complaints Registry</h2>
        <p>Audit, track, and resolve escalated customer billing disputes, plan inquiries, and order delays.</p>
      </div>

      <div className="view-toolbar">
        <div className="filter-tabs">
          {['All', 'Open', 'Investigating', 'Resolved', 'Pending'].map((status) => (
            <button
              key={status}
              type="button"
              className={`filter-tab ${filter === status ? 'active' : ''}`}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="view-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Customer</th>
              <th>Issue Summary</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Date Filed</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id}>
                <td><code>{c.id}</code></td>
                <td><strong>{c.customer_name}</strong></td>
                <td>{c.issue_summary}</td>
                <td>
                  <span className={`priority-pill pill-${c.priority.toLowerCase()}`}>{c.priority}</span>
                </td>
                <td>
                  <select
                    className={`status-select select-${c.status.toLowerCase()}`}
                    value={c.status}
                    onChange={(e) => onUpdateStatus?.(c.id, e.target.value)}
                  >
                    <option value="Open">Open</option>
                    <option value="Investigating">Investigating</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Pending">Pending</option>
                  </select>
                </td>
                <td>{new Date(c.created_at).toLocaleDateString()}</td>
                <td>
                  <button
                    type="button"
                    className="action-btn-primary"
                    onClick={() => onStartComplaint?.(c)}
                  >
                    Investigate &rarr;
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="7" className="table-empty">No complaints match this filter.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* 2. Saved Files Log View Panel */
function FilesLogView({ documents, onUpload }) {
  return (
    <div className="full-view-container">
      <div className="view-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2>Grounding Knowledge Base</h2>
          <p>Index documents to feed the RAG pipeline. Support sources include local sessions and the permanent system library.</p>
        </div>
        <button type="button" className="new-chat-btn" onClick={onUpload}>
          <Upload size={14} style={{ marginRight: '6px' }} />
          <span>Upload Document</span>
        </button>
      </div>
      <div className="view-card" style={{ padding: '24px' }}>
        <DocumentsPanel documents={documents} activeSession={null} />
      </div>
    </div>
  );
}

/* 3. Settings View Panel */
function SettingsView({ activeProvider, availableProviders, onProviderChange }) {
  return (
    <div className="full-view-container">
      <div className="view-header">
        <h2>Workspace Configuration Settings</h2>
        <p>Manage model endpoints, configure default active LLM providers, and view pipeline parameters.</p>
      </div>

      <div className="view-card" style={{ maxWidth: '600px', padding: '28px' }}>
        <h3 style={{ marginBottom: '20px', fontSize: '18px' }}>Model Provider Integration</h3>
        <label className="settings-field">
          <span>Active LLM Orchestrator</span>
          <select value={activeProvider} onChange={(e) => onProviderChange?.(e.target.value)}>
            {availableProviders.map((p) => (
              <option key={p} value={p}>{p.toUpperCase()}</option>
            ))}
          </select>
        </label>
        <p className="settings-help" style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
          The orchestrator model manages pronoun rewriting, FAISS context search embedding alignment, answer generation citations, and factual consistency auditing.
        </p>

        <div className="settings-divider" style={{ margin: '28px 0', height: '1px', backgroundColor: 'var(--border-color)' }}></div>

        <h3 style={{ marginBottom: '16px', fontSize: '16px' }}>System Architecture</h3>
        <div className="settings-info-grid">
          <div className="info-row">
            <strong>Environment:</strong>
            <span>Development Local</span>
          </div>
          <div className="info-row">
            <strong>Vector Database:</strong>
            <span>FAISS CPU Index (1024-dim)</span>
          </div>
          <div className="info-row">
            <strong>Relational Store:</strong>
            <span>SQLite v3 (Local Database)</span>
          </div>
          <div className="info-row">
            <strong>Judge Evaluation:</strong>
            <span>LLM-as-a-Judge (FactAuditor v1)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState('home'); // 'home' | 'chat' | 'complaints' | 'files' | 'settings'
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selectedMessageId, setSelectedMessageId] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [searchWebEnabled, setSearchWebEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isSourcePickerOpen, setIsSourcePickerOpen] = useState(false);
  const [selectedSourceIds, setSelectedSourceIds] = useState([]);
  const [isSecondaryCollapsed, setIsSecondaryCollapsed] = useState(false);
  const [isDarkMode, setIsDarkMode] = useTheme();
  const [toast, setToast] = useState(null);
  const [activeProvider, setActiveProvider] = useState('ollama');
  const [availableProviders, setAvailableProviders] = useState(['ollama', 'openai', 'anthropic', 'huggingface']);
  const [isRightSidebarCollapsed, setIsRightSidebarCollapsed] = useState(false);

  const activeSession = useMemo(() => sessions.find((session) => session.id === activeSessionId) || null, [sessions, activeSessionId]);

  const recentFiles = useMemo(() => documents.slice(0, 4).map((doc, index) => ({
    id: doc.id,
    name: doc.name,
    size: doc.size || 125000 + index * 23000,
    status: doc.status || 'Indexed',
    updatedAt: new Date(doc.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' }),
  })), [documents]);

  const selectedSourceLabels = useMemo(() => selectedSourceIds
    .map((id) => documents.find((doc) => doc.id === id))
    .filter(Boolean)
    .map((doc) => doc.name.replace(/\.[^.]+$/, '')),
  [documents, selectedSourceIds]);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  };

  const refreshDocuments = async () => {
    try {
      const nextDocuments = await api.fetchDocuments();
      setDocuments(nextDocuments || []);
    } catch (error) {
      console.error(error);
    }
  };

  const refreshSessions = async () => {
    try {
      const nextSessions = await api.fetchSessions();
      setSessions(nextSessions || []);
    } catch (error) {
      console.error(error);
    }
  };

  const refreshComplaints = async () => {
    try {
      const nextComplaints = await api.fetchComplaints();
      setComplaints(nextComplaints || []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [health, providerInfo, nextDocuments, nextSessions, nextComplaints] = await Promise.all([
          api.fetchRootStatus().catch(() => ({})),
          api.fetchProviderSettings().catch(() => ({})),
          api.fetchDocuments().catch(() => []),
          api.fetchSessions().catch(() => []),
          api.fetchComplaints().catch(() => []),
        ]);

        setActiveProvider(providerInfo.model_provider || health.model_provider || 'ollama');
        setAvailableProviders(providerInfo.available_providers || ['ollama', 'openai', 'anthropic', 'huggingface']);
        setDocuments(nextDocuments || []);
        setSessions(nextSessions || []);
        setComplaints(nextComplaints || []);
      } catch (error) {
        console.error('Failed to load workspace', error);
      }
    };

    load();
  }, []);

  const handleSelectSession = async (sessionId) => {
    setActiveSessionId(sessionId);
    setSelectedMessageId(null);
    setSelectedSourceIds([]);
    setActiveView('chat');

    try {
      const data = await api.fetchSession(sessionId);
      const nextMessages = data.messages || [];
      setMessages(nextMessages);
      const lastAssistant = [...nextMessages].reverse().find((message) => message.role === 'assistant');
      setSelectedMessageId(lastAssistant?.id || null);
    } catch (error) {
      console.error('Failed to load session', error);
    }
  };

  const handleHome = () => {
    setActiveSessionId(null);
    setMessages([]);
    setSelectedMessageId(null);
    setSelectedSourceIds([]);
    setActiveView('home');
  };

  const handleCreateSession = async (name = 'New Chat', sessionType = 'persistent') => {
    try {
      const newSession = await api.createSession(name, sessionType);
      setSessions((current) => [newSession, ...current]);
      setActiveSessionId(newSession.id);
      setMessages([]);
      setSelectedMessageId(null);
      setSelectedSourceIds([]);
      setActiveView('chat');
      showToast(`Created ${sessionType} session.`);
      return newSession;
    } catch (error) {
      console.error('Failed to create session', error);
      return null;
    }
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      await api.deleteSession(sessionId);
      const nextSessions = sessions.filter((session) => session.id !== sessionId);
      setSessions(nextSessions);
      if (activeSessionId === sessionId) {
        handleHome();
      }
      showToast('Chat session deleted.');
    } catch (error) {
      console.error('Failed to delete session', error);
    }
  };

  const handleNewChat = async () => {
    await handleCreateSession('New Chat', 'persistent');
  };

  const handleProviderChange = async (provider) => {
    try {
      const updated = await api.updateProvider(provider);
      setActiveProvider(updated.model_provider || provider);
      showToast(`Provider switched to ${provider.toUpperCase()}.`);
    } catch (error) {
      console.error('Failed to update provider', error);
      showToast('Failed to update provider.');
    }
  };

  const handleUpdateComplaintStatus = async (complaintId, status) => {
    try {
      const updated = await api.updateComplaintStatus(complaintId, status);
      setComplaints((current) => current.map((c) => c.id === complaintId ? updated : c));
      showToast(`Complaint status set to ${status}.`);
    } catch (error) {
      console.error('Failed to update complaint status', error);
    }
  };

  const handleStartComplaintChat = async (complaint) => {
    const sessionName = `Resolve: ${complaint.customer_name}`;
    const newSession = await handleCreateSession(sessionName, 'persistent');
    if (!newSession) return;
    
    if (complaint.status === 'Open') {
      await handleUpdateComplaintStatus(complaint.id, 'Investigating');
    }
    
    setPrompt(`Investigate customer billing complaint: ${complaint.issue_summary}`);
    setActiveView('chat');
  };

  const openUploadFlow = async () => {
    if (activeView !== 'files' && !activeSessionId) {
      const created = await handleCreateSession('New Chat', 'temporary');
      if (!created) return;
    }
    setIsUploadOpen(true);
  };

  const handleSubmitPrompt = async () => {
    if (!prompt.trim() || isLoading) return;

    let sessionId = activeSessionId;
    if (!sessionId) {
      const created = await handleCreateSession('New Chat', 'persistent');
      if (!created) return;
      sessionId = created.id;
    }

    const currentPrompt = prompt;
    const resolvedIds = uniqueIds([
      ...selectedSourceIds,
      ...resolveTaggedDocumentIds(currentPrompt, documents),
    ]);
    const resolvedNames = resolvedIds
      .map((id) => documents.find((doc) => doc.id === id))
      .filter(Boolean)
      .map((doc) => doc.name);
    const structuredIntent = detectStructuredIntent(currentPrompt);

    setPrompt('');
    setIsLoading(true);

    const tempUserMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: currentPrompt,
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, tempUserMessage]);

    try {
      const response = await api.fetchRAGResponse(sessionId, currentPrompt, {
        sourceDocumentIds: resolvedIds.length > 0 ? resolvedIds : undefined,
        sourceDocumentNames: resolvedNames.length > 0 ? resolvedNames : undefined,
        structuredIntent,
        searchWeb: searchWebEnabled,
      });

      setMessages((current) => {
        const withoutTemp = current.filter((message) => !String(message.id).startsWith('temp-'));
        return [...withoutTemp, response];
      });
      setSelectedMessageId(response.id);
      setActiveSessionId(sessionId);
      // NOTE: Persistent sources fix - removed setSelectedSourceIds([]) to preserve selection
      await refreshSessions();
      await refreshDocuments();
      await refreshComplaints();
    } catch (error) {
      console.error('Failed to send prompt', error);
      setMessages((current) => current.filter((message) => !String(message.id).startsWith('temp-')));
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadSuccess = async () => {
    setIsUploadOpen(false);
    await refreshDocuments();
    await refreshSessions();
    showToast('File indexed successfully.');
  };

  const topBarRight = (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <button
        type="button"
        className="topbar-icon-button"
        onClick={() => setIsSecondaryCollapsed((value) => !value)}
        title={isSecondaryCollapsed ? "Expand left sidebar" : "Collapse left sidebar"}
        style={{
          background: 'transparent',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
          width: '32px',
          height: '32px',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
        }}
      >
        <ChevronRight size={16} style={{ transform: isSecondaryCollapsed ? 'none' : 'rotate(180deg)', transition: 'transform 180ms ease' }} />
      </button>

      {activeView === 'chat' && (
        <button
          type="button"
          className="topbar-icon-button"
          onClick={() => setIsRightSidebarCollapsed((value) => !value)}
          title={isRightSidebarCollapsed ? "Expand right panel" : "Collapse right panel"}
          style={{
            background: 'transparent',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            width: '32px',
            height: '32px',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <ChevronLeft size={16} style={{ transform: isRightSidebarCollapsed ? 'none' : 'rotate(180deg)', transition: 'transform 180ms ease' }} />
        </button>
      )}

      <button
        type="button"
        className="theme-toggle-button"
        onClick={() => setIsDarkMode((value) => !value)}
      >
        {isDarkMode ? <SunMedium size={16} style={{ marginRight: '6px' }} /> : <MoonStar size={16} style={{ marginRight: '6px' }} />}
        {isDarkMode ? 'Light' : 'Dark'}
      </button>
    </div>
  );

  return (
    <WorkspaceShell
      sessions={sessions}
      activeSessionId={activeSessionId}
      activeSession={activeSession}
      isDarkMode={isDarkMode}
      onToggleTheme={() => setIsDarkMode((value) => !value)}
      onCreateSession={handleNewChat}
      onSelectSession={handleSelectSession}
      onDeleteSession={handleDeleteSession}
      onHome={handleHome}
      isSecondaryCollapsed={isSecondaryCollapsed}
      onToggleSecondary={() => setIsSecondaryCollapsed((value) => !value)}
      activeView={activeView}
      onPrimaryAction={(key) => {
        if (key === 'home') handleHome();
        else if (key === 'new-chat') handleNewChat();
        else setActiveView(key);
      }}
      topBarRight={topBarRight}
    >
      {activeView === 'home' && (
        <ZeroStateDashboard
          userName="there"
          recentFiles={recentFiles}
          complaints={complaints}
          prompt={prompt}
          onPromptChange={setPrompt}
          onSubmitPrompt={handleSubmitPrompt}
          onOpenSources={() => setIsSourcePickerOpen(true)}
          onUploadFiles={openUploadFlow}
          searchWebEnabled={searchWebEnabled}
          onToggleSearchWeb={() => setSearchWebEnabled((value) => !value)}
          documents={documents}
          onInsertMention={(mention) => setPrompt((current) => `${current ? `${current} ` : ''}${mention}`)}
          onStartComplaintChat={handleStartComplaintChat}
        />
      )}

      {activeView === 'chat' && (
        <SplitScreenChat
          messages={messages}
          selectedMessageId={selectedMessageId}
          onSelectMessage={setSelectedMessageId}
          prompt={prompt}
          onPromptChange={setPrompt}
          onSubmitPrompt={handleSubmitPrompt}
          onOpenSources={() => setIsSourcePickerOpen(true)}
          onUploadFiles={openUploadFlow}
          searchWebEnabled={searchWebEnabled}
          onToggleSearchWeb={() => setSearchWebEnabled((value) => !value)}
          selectedSourceLabels={selectedSourceLabels}
          onInsertMention={(mention) => setPrompt((current) => `${current ? `${current} ` : ''}${mention}`)}
          documents={documents}
          activeSession={activeSession}
          isRightSidebarCollapsed={isRightSidebarCollapsed}
          setIsRightSidebarCollapsed={setIsRightSidebarCollapsed}
        />
      )}

      {activeView === 'complaints' && (
        <ComplaintsLogView
          complaints={complaints}
          onStartComplaint={handleStartComplaintChat}
          onUpdateStatus={handleUpdateComplaintStatus}
        />
      )}

      {activeView === 'files' && (
        <FilesLogView
          documents={documents}
          onUpload={openUploadFlow}
        />
      )}

      {activeView === 'settings' && (
        <SettingsView
          activeProvider={activeProvider}
          availableProviders={availableProviders}
          onProviderChange={handleProviderChange}
        />
      )}

      {toast && <div className="toast-banner">{toast}</div>}

      {isUploadOpen && (
        <UploadPanel
          sessionId={activeSessionId}
          isPersistentDisabled={false}
          onClose={() => setIsUploadOpen(false)}
          onUploadSuccess={handleUploadSuccess}
        />
      )}

      {isSourcePickerOpen && (
        <SourcePickerModal
          documents={documents}
          selectedSourceIds={selectedSourceIds}
          onToggleSource={(sourceId) => setSelectedSourceIds((current) => (
            current.includes(sourceId)
              ? current.filter((id) => id !== sourceId)
              : [...current, sourceId]
          ))}
          onClose={() => setIsSourcePickerOpen(false)}
          onClearSelection={() => setSelectedSourceIds([])}
        />
      )}
    </WorkspaceShell>
  );
}
