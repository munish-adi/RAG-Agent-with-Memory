import React, { useMemo } from 'react';

function groupSessionsByDate(sessions) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const groups = {
    Today: [],
    Yesterday: [],
    Older: [],
  };

  sessions.forEach((session) => {
    const sessionDate = new Date(session.created_at);
    if (sessionDate >= today) {
      groups.Today.push(session);
    } else if (sessionDate >= yesterday) {
      groups.Yesterday.push(session);
    } else {
      groups.Older.push(session);
    }
  });

  return groups;
}

export default function Sidebar({ 
  sessions, 
  activeSessionId, 
  onSelectSession, 
  onCreateSession, 
  onDeleteSession,
  currentModelProvider,
  isCollapsed,
  onToggleCollapse
}) {
  const groupedSessions = useMemo(() => groupSessionsByDate(sessions), [sessions]);

  const renderSessionItem = (sess) => (
    <div 
      key={sess.id} 
      className={`session-item ${sess.id === activeSessionId ? 'active' : ''}`}
      onClick={() => onSelectSession(sess.id)}
    >
      <div className="session-item-content">
        <span className="session-title">{sess.name}</span>
        <div className="session-meta">
          <span className={sess.session_type === 'temporary' ? 'badge-temp' : 'badge-persist'}>
            {sess.session_type === 'temporary' ? 'Session' : 'Permanent'}
          </span>
          <span>{new Date(sess.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
      <button 
        className="delete-session-btn" 
        onClick={(e) => {
          e.stopPropagation();
          onDeleteSession(sess.id);
        }}
        title="Delete session"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    </div>
  );

  return (
    <aside className={`sidebar ${isCollapsed ? 'is-collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-header-row">
          <div className="logo">
            <div className="logo-icon">H</div>
            <span className="logo-text">HelpHarbor</span>
          </div>
          <button
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {isCollapsed ? (
                <polyline points="9 18 15 12 9 6" />
              ) : (
                <polyline points="15 18 9 12 15 6" />
              )}
            </svg>
          </button>
        </div>
        <button className="new-chat-btn" onClick={() => onCreateSession()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          New Chat
        </button>
      </div>

      <div className="session-list">
        {sessions.length === 0 && (
          <div className="empty-state" style={{ padding: '20px 10px' }}>
            <span className="empty-state-desc">No active chats. Start a new support thread above.</span>
          </div>
        )}

        {sessions.length > 0 && Object.entries(groupedSessions).map(([groupName, groupSessions]) => (
          groupSessions.length > 0 && (
            <section key={groupName} className="session-group">
              <div className="session-group-title">{groupName}</div>
              <div className="session-group-list">
                {groupSessions.map(renderSessionItem)}
              </div>
            </section>
          )
        ))}
      </div>

      <div className="sidebar-footer">
        <div className="model-info">
          <span className="model-info-label">Active Provider</span>
          <span className="model-info-value">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{color: 'var(--accent-green)'}}>
              <circle cx="12" cy="12" r="10"></circle>
            </svg>
            {currentModelProvider ? currentModelProvider.toUpperCase() : 'OLLAMA'}
          </span>
        </div>
      </div>
    </aside>
  );
}
