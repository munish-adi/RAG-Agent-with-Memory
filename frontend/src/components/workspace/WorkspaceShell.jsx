import React, { useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Home,
  Plus,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  MessageSquareText,
  ShieldAlert,
} from 'lucide-react';

const PRIMARY_ACTIONS = [
  { key: 'home', icon: Home, label: 'Home' },
  { key: 'new-chat', icon: Plus, label: 'New Chat' },
  { key: 'complaints', icon: ShieldAlert, label: 'Complaints' },
  { key: 'files', icon: FileText, label: 'Saved Files' },
  { key: 'settings', icon: Settings, label: 'Settings' },
];

function groupSessionsByDate(sessions = []) {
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
    const createdAt = new Date(session.created_at);
    if (createdAt >= today) {
      groups.Today.push(session);
    } else if (createdAt >= yesterday) {
      groups.Yesterday.push(session);
    } else {
      groups.Older.push(session);
    }
  });

  return groups;
}

function SidebarButton({ icon: Icon, label, onClick, active = false }) {
  return (
    <button
      type="button"
      className={`primary-rail-btn ${active ? 'active' : ''}`}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <Icon size={18} />
    </button>
  );
}

export default function WorkspaceShell({
  sessions = [],
  activeSessionId,
  activeSession,
  isDarkMode,
  onToggleTheme,
  onCreateSession,
  onSelectSession,
  onDeleteSession,
  onHome,
  isSecondaryCollapsed,
  onToggleSecondary,
  onPrimaryAction,
  activeView = 'home',
  topBarRight,
  children,
}) {
  const groupedSessions = useMemo(() => groupSessionsByDate(sessions), [sessions]);

  return (
    <div className={`workspace-shell ${isDarkMode ? 'theme-dark' : 'theme-light'} ${isSecondaryCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="primary-rail">
        <div className="primary-rail-top">
          <div className="brand-mark">H</div>
          <div className="primary-rail-actions">
            {PRIMARY_ACTIONS.map((action) => (
              <SidebarButton
                key={action.key}
                icon={action.icon}
                label={action.label}
                active={action.key === activeView || (action.key === 'new-chat' && activeView === 'chat')}
                onClick={() => {
                  if (action.key === 'home') onHome?.();
                  if (action.key === 'new-chat') onCreateSession?.();
                  onPrimaryAction?.(action.key);
                }}
              />
            ))}
          </div>
        </div>
      </aside>

      <aside className={`secondary-sidebar ${isSecondaryCollapsed ? 'collapsed' : ''}`}>
        {isSecondaryCollapsed && (
          <button
            type="button"
            className="sidebar-floating-toggle-btn"
            onClick={onToggleSecondary}
            title="Expand sidebar"
          >
            <ChevronRight size={16} />
          </button>
        )}
        <div className="secondary-sidebar-header">
          <div>
            <p className="eyebrow">Workspace</p>
            <h2>{activeSession ? activeSession.name : 'Home'}</h2>
          </div>
          <button type="button" className="sidebar-toggle-btn" onClick={onToggleSecondary} title="Collapse sidebar">
            {isSecondaryCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <div className="secondary-sidebar-scroll">
          {Object.entries(groupedSessions).map(([groupName, groupSessions]) => (
            groupSessions.length > 0 && (
              <section key={groupName} className="session-group">
                <div className="session-group-label">{groupName}</div>
                <div className="session-group-list">
                  {groupSessions.map((session) => (
                    <button
                      key={session.id}
                      type="button"
                      className={`session-tab ${session.id === activeSessionId ? 'active' : ''}`}
                      onClick={() => onSelectSession(session.id)}
                    >
                      <MessageSquareText size={14} />
                      <span>{session.name}</span>
                      <span className="session-time">
                        {new Date(session.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span
                        className="session-delete"
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                      >
                        ×
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )
          ))}

          {sessions.length === 0 && (
            <div className="secondary-empty">
              <h3>No conversations yet</h3>
              <p>Start a new support thread from the rail on the left.</p>
            </div>
          )}
        </div>
      </aside>

      <main className="workspace-main">
        <div className="workspace-topbar">
          <div>
            <p className="eyebrow">HelpHarbor Support</p>
            <h1>{activeSession ? activeSession.name : 'Command your workspace'}</h1>
          </div>
          <div className="workspace-topbar-right">
            {topBarRight}
          </div>
        </div>

        <div className="workspace-canvas">
          <AnimatePresence mode="wait">
            {children}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
