import React, { useMemo, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Code2,
  Sparkles,
  MessageSquareText,
  FilePenLine,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  FileText,
  ShieldCheck,
  Library,
} from 'lucide-react';
import SourcesPanel from '../SourcesPanel';
import ScorePanel from '../ScorePanel';
import DocumentsPanel from '../DocumentsPanel';

function ThoughtAccordion({ message }) {
  const [open, setOpen] = useState(false);
  const thoughtText = useMemo(() => {
    if (message?.thoughts) return message.thoughts;
    const chunks = message?.citations?.length || 0;
    return [
      'Sub-query rewrite: resolved follow-up into a standalone support intent.',
      `Vector search: retrieved ${chunks} source chunk(s) from the active scope.`,
      'Answer synthesis: generated a concise customer-facing response with citations.',
    ].join('\n');
  }, [message]);

  return (
    <div className="thought-card">
      <button type="button" className="thought-trigger" onClick={() => setOpen((value) => !value)}>
        <div>
          <span className="thought-label">Thought for {message?.thoughtSeconds || 4} sec</span>
          <p>{open ? 'Hide reasoning trace' : 'View reasoning trace'}</p>
        </div>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="thought-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
          >
            <pre>{thoughtText}</pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EmailDraftEditor({ draft }) {
  const [to, setTo] = useState(draft?.to || 'customer@help-harbor.com');
  const [subject, setSubject] = useState(draft?.subject || 'Follow-up from HelpHarbor Support');
  const [body, setBody] = useState(draft?.body || 'Hi there,\n\nThanks for reaching out. Here is the requested follow-up...');

  return (
    <div className="email-draft-card">
      <div className="card-header">
        <div>
          <p className="eyebrow">Action canvas</p>
          <h3>Email Draft</h3>
        </div>
        <FilePenLine size={16} />
      </div>

      <label className="draft-field">
        <span>To</span>
        <input value={to} onChange={(event) => setTo(event.target.value)} />
      </label>

      <label className="draft-field">
        <span>Subject</span>
        <input value={subject} onChange={(event) => setSubject(event.target.value)} />
      </label>

      <label className="draft-field">
        <span>Body</span>
        <textarea rows="10" value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
    </div>
  );
}

function GenericActionCanvas({ message }) {
  if (!message) {
    return (
      <div className="action-empty">
        <Sparkles size={18} />
        <h3>Action canvas</h3>
        <p>Structured outputs like email drafts and summaries will render here.</p>
      </div>
    );
  }

  if (message.response_type === 'structured' && message.structured_response) {
    const draft = message.structured_response;
    if ((draft.kind || draft.type) === 'email' || draft.subject || draft.to) {
      return <EmailDraftEditor draft={draft} />;
    }

    return (
      <div className="action-json-card">
        <div className="card-header">
          <div>
            <p className="eyebrow">Action canvas</p>
            <h3>Structured output</h3>
          </div>
          <Code2 size={16} />
        </div>
        <pre>{JSON.stringify(draft, null, 2)}</pre>
      </div>
    );
  }

  return (
    <div className="action-empty">
      <MessageSquareText size={18} />
      <h3>No structured output</h3>
      <p>This assistant reply was delivered as a normal chat response.</p>
    </div>
  );
}

export default function SplitScreenChat({
  messages = [],
  selectedMessageId,
  onSelectMessage,
  prompt,
  onPromptChange,
  onSubmitPrompt,
  onOpenSources,
  onUploadFiles,
  searchWebEnabled,
  onToggleSearchWeb,
  selectedSourceLabels = [],
  onInsertMention,
  documents = [],
  activeSession,
  isRightSidebarCollapsed,
  setIsRightSidebarCollapsed,
}) {
  const [activeTab, setActiveTab] = useState('citations');

  const selectedMessage = useMemo(() => {
    return messages.find((message) => message.id === selectedMessageId) || messages[messages.length - 1];
  }, [messages, selectedMessageId]);

  const hasStructured = useMemo(() => {
    return selectedMessage?.response_type === 'structured' && selectedMessage?.structured_response;
  }, [selectedMessage]);

  // Sync tab active state based on structured response availability
  useEffect(() => {
    if (hasStructured) {
      setActiveTab('action');
    } else if (activeTab === 'action') {
      setActiveTab('citations');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasStructured]);

  const tabs = useMemo(() => {
    return [
      hasStructured && { id: 'action', label: 'Action', icon: FilePenLine },
      { id: 'citations', label: 'Citations', icon: FileText },
      { id: 'audit', label: 'Factual Audit', icon: ShieldCheck },
      { id: 'files', label: 'Files', icon: Library },
    ].filter(Boolean);
  }, [hasStructured]);

  // Helper to parse citations e.g. [1] or [2] into interactive tags
  const renderMessageContent = (content, citations, msgId) => {
    if (!citations || citations.length === 0) return content;
    
    const parts = content.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const citationIdx = parseInt(match[1]) - 1;
        if (citationIdx >= 0 && citationIdx < citations.length) {
          return (
            <span 
              key={idx} 
              className="citation-ref"
              onClick={(e) => {
                e.stopPropagation();
                onSelectMessage?.(msgId);
                setActiveTab('citations');
                setIsRightSidebarCollapsed(false);
                setTimeout(() => {
                  const el = document.getElementById(`citation-detail-${citationIdx}`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 100);
              }}
            >
              {match[1]}
            </span>
          );
        }
      }
      return part;
    });
  };

  return (
    <div className={`split-screen-layout ${isRightSidebarCollapsed ? 'collapsed' : ''}`}>
      <section className="chat-history-pane">
        <div className="pane-header chat-pane-header">
          <div>
            <p className="eyebrow">Conversation</p>
            <h3>{activeSession ? activeSession.name : 'Support Thread'}</h3>
          </div>
          {isRightSidebarCollapsed && (
            <button
              type="button"
              className="details-floating-toggle-btn"
              onClick={() => setIsRightSidebarCollapsed(false)}
              title="Expand details panel"
            >
              <ChevronLeft size={16} />
            </button>
          )}
        </div>

        <div className="chat-thread">
          {messages.map((message) => {
            const isUser = message.role === 'user';
            return (
              <div
                key={message.id}
                className={`chat-bubble ${message.role} ${message.id === selectedMessageId ? 'selected' : ''}`}
                onClick={() => message.role === 'assistant' && onSelectMessage?.(message.id)}
              >
                <div className="chat-bubble-meta">
                  <strong>{message.role === 'user' ? 'Customer' : 'HelpHarbor Assistant'}</strong>
                  {message.role === 'assistant' && <ThoughtAccordion message={message} />}
                </div>
                <div>
                  {isUser
                    ? message.content
                    : renderMessageContent(message.content, message.citations, message.id)}
                </div>
              </div>
            );
          })}
        </div>

        <form
          className="split-composer"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmitPrompt?.();
          }}
        >
          <div className="split-composer-meta">
            {selectedSourceLabels.length > 0 && (
              <div className="selected-sources-row">
                {selectedSourceLabels.map((label) => (
                  <span key={label} className="source-pill">@{label}</span>
                ))}
              </div>
            )}
          </div>
          <div className="composer-inner split-inner">
            <button type="button" className="composer-action" onClick={onOpenSources}>
              Select Sources
            </button>
            <button type="button" className="composer-action" onClick={onUploadFiles}>
              Upload Files
            </button>
            <label className="composer-toggle">
              <input type="checkbox" checked={searchWebEnabled} onChange={onToggleSearchWeb} />
              <span className="composer-toggle-track">
                <span className="composer-toggle-thumb" />
              </span>
              <span>Search Web</span>
            </label>
            <input
              className="split-input"
              value={prompt}
              onChange={(event) => onPromptChange?.(event.target.value)}
              placeholder="Continue the conversation or tag a file with @filename..."
            />
            <button type="submit" className="composer-submit" disabled={!prompt?.trim()}>Send</button>
          </div>
        </form>
      </section>

      <section className={`action-pane details-sidebar ${isRightSidebarCollapsed ? 'is-collapsed' : ''}`}>
        <div className="details-header">
          <button
            type="button"
            className="details-collapse-btn"
            onClick={() => setIsRightSidebarCollapsed(true)}
            title="Collapse details panel"
          >
            <ChevronRight size={16} />
          </button>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`details-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={14} style={{ marginRight: '6px' }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="details-content">
          {activeTab === 'action' && <GenericActionCanvas message={selectedMessage} />}
          {activeTab === 'citations' && <SourcesPanel selectedMessage={selectedMessage} />}
          {activeTab === 'audit' && <ScorePanel selectedMessage={selectedMessage} />}
          {activeTab === 'files' && <DocumentsPanel documents={documents} activeSession={activeSession} />}
        </div>
      </section>
    </div>
  );
}
