import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FileText,
  FileSpreadsheet,
  FileImage,
  Upload,
  Search,
  SlidersHorizontal,
  Inbox,
  AlertCircle,
  Clock,
} from 'lucide-react';

function fileIcon(name = '') {
  const lowered = name.toLowerCase();
  if (lowered.endsWith('.pdf') || lowered.endsWith('.doc') || lowered.endsWith('.docx') || lowered.endsWith('.txt')) return FileText;
  if (lowered.endsWith('.csv') || lowered.endsWith('.xlsx')) return FileSpreadsheet;
  if (lowered.endsWith('.png') || lowered.endsWith('.jpg') || lowered.endsWith('.jpeg') || lowered.endsWith('.webp')) return FileImage;
  return Inbox;
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ZeroStateDashboard({
  userName = 'there',
  recentFiles = [],
  complaints = [],
  prompt,
  onPromptChange,
  onSubmitPrompt,
  onOpenSources,
  onUploadFiles,
  searchWebEnabled,
  onToggleSearchWeb,
  documents = [],
  onInsertMention,
  onStartComplaintChat,
}) {
  const [isMentionOpen, setIsMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');

  const filteredDocuments = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((doc) => doc.name.toLowerCase().includes(q));
  }, [documents, mentionQuery]);

  const activeComplaints = useMemo(() => {
    return complaints.filter((c) => c.status === 'Open' || c.status === 'Investigating');
  }, [complaints]);

  const handlePromptChange = (value) => {
    onPromptChange?.(value);
    const atIndex = value.lastIndexOf('@');
    if (atIndex >= 0 && atIndex === value.length - 1) {
      setIsMentionOpen(true);
      setMentionQuery('');
      return;
    }

    if (atIndex >= 0) {
      const query = value.slice(atIndex + 1).split(/\s/)[0];
      setMentionQuery(query);
      setIsMentionOpen(true);
      return;
    }

    setIsMentionOpen(false);
  };

  const handlePickMention = (doc) => {
    onInsertMention?.(`@${doc.name.replace(/\.[^.]+$/, '')}`);
    setIsMentionOpen(false);
    setMentionQuery('');
  };

  return (
    <motion.div
      className="zero-state-dashboard"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
    >
      <div className="zero-state-centered-content">
        <div className="zero-state-header-centered">
          <div className="logo-icon-large">H</div>
          <h2>How can I help you today?</h2>
          <p className="zero-state-copy">
            Ask about customer billing, policies, or search standard documents. Ground answers by tagging files with @filename.
          </p>
        </div>

        <form
          className="centered-composer"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmitPrompt?.();
          }}
        >
          <div className="composer-inner centered-composer-inner">
            <button type="button" className="composer-action" onClick={onOpenSources} title="Select sources">
              <SlidersHorizontal size={14} />
              <span>Select Sources</span>
            </button>
            <button type="button" className="composer-action" onClick={onUploadFiles} title="Upload files">
              <Upload size={14} />
              <span>Upload Files</span>
            </button>

            <label className="composer-toggle">
              <input type="checkbox" checked={searchWebEnabled} onChange={onToggleSearchWeb} />
              <span className="composer-toggle-track">
                <span className="composer-toggle-thumb" />
              </span>
              <span>Search Web</span>
            </label>

            <div className="composer-input-wrap">
              <Search size={16} />
              <input
                value={prompt}
                onChange={(event) => handlePromptChange(event.target.value)}
                placeholder="Ask HelpHarbor or tag a file with @filename..."
              />
            </div>

            <button type="submit" className="composer-submit" disabled={!prompt?.trim()}>
              Ask
            </button>
          </div>

          <AnimatePresence>
            {isMentionOpen && filteredDocuments.length > 0 && (
              <motion.div
                className="mention-popover popover-centered"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
              >
                <div className="mention-popover-header">
                  <strong>Tag a source</strong>
                  <span>Choose a file to scope this question</span>
                </div>
                <div className="mention-popover-list">
                  {filteredDocuments.slice(0, 6).map((doc) => {
                    const Icon = fileIcon(doc.name);
                    return (
                      <button key={doc.id} type="button" className="mention-item" onClick={() => handlePickMention(doc)}>
                        <Icon size={14} />
                        <span>{doc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <div className="suggested-prompts-row">
          {['Track my order', 'Return policy', 'Compare plans', 'File a billing complaint'].map((item) => (
            <button key={item} type="button" className="prompt-chip" onClick={() => onPromptChange?.(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="zero-state-lower-panels">
        {/* Active Complaints Log */}
        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Support Queue</p>
              <h4>Active Complaints</h4>
            </div>
            <span className="panel-count">{activeComplaints.length}</span>
          </div>
          <div className="complaints-small-list">
            {activeComplaints.slice(0, 4).map((c) => (
              <article key={c.id} className="complaint-small-item" onClick={() => onStartComplaintChat?.(c)}>
                <div className="complaint-small-meta">
                  <span className={`complaint-priority-badge badge-${c.priority.toLowerCase()}`}>
                    {c.priority}
                  </span>
                  <span className="complaint-date">
                    <Clock size={11} style={{ marginRight: '4px' }} />
                    {new Date(c.created_at).toLocaleDateString()}
                  </span>
                </div>
                <strong>{c.customer_name}</strong>
                <p>{c.issue_summary}</p>
                <div className="complaint-action-link">Investigate with RAG &rarr;</div>
              </article>
            ))}
            {activeComplaints.length === 0 && (
              <div className="panel-empty">
                <AlertCircle size={16} />
                <p>No active complaints in queue.</p>
              </div>
            )}
          </div>
        </section>

        {/* Recent Files Panel */}
        <section className="dashboard-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Knowledge Library</p>
              <h4>Recent Files</h4>
            </div>
            <button type="button" className="panel-header-action-btn" onClick={onUploadFiles}>
              <Upload size={12} />
              <span>Upload</span>
            </button>
          </div>
          <div className="recent-file-list">
            {recentFiles.slice(0, 4).map((file) => {
              const Icon = fileIcon(file.name);
              return (
                <article key={file.id} className="recent-file-item">
                  <div className="recent-file-icon">
                    <Icon size={16} />
                  </div>
                  <div className="recent-file-copy">
                    <strong>{file.name}</strong>
                    <span>{file.status || 'Indexed'} · {formatBytes(file.size)}</span>
                  </div>
                </article>
              );
            })}
            {recentFiles.length === 0 && (
              <div className="panel-empty">
                <Inbox size={16} />
                <p>No files uploaded. Ground your search by uploading Markdown, Text, or PDF documents.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
}
