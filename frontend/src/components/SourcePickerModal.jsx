import React, { useMemo, useState } from 'react';

function statusLabel(status) {
  if (status === 'queued') return { text: 'Queued', className: 'status-queued' };
  if (status === 'embedding') return { text: 'Embedding', className: 'status-embedding' };
  return { text: 'Indexed', className: 'status-indexed' };
}

export default function SourcePickerModal({
  documents,
  selectedSourceIds,
  onToggleSource,
  onClose,
  onClearSelection,
}) {
  const [query, setQuery] = useState('');

  const filteredDocuments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return documents;
    return documents.filter((doc) => {
      const haystack = [doc.name, doc.status, doc.session_id ? 'session' : 'library'].join(' ').toLowerCase();
      return haystack.includes(normalized);
    });
  }, [documents, query]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content source-picker-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Scope Sources</h3>
            <p className="modal-subtitle">Choose which documents this reply should search. Leave all unselected to search everything.</p>
          </div>
          <button className="modal-close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="source-picker-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by filename, status, or session"
          />
        </div>

        <div className="source-picker-toolbar">
          <span>{selectedSourceIds.length} selected</span>
          <button type="button" onClick={onClearSelection}>Clear</button>
        </div>

        <div className="source-picker-list">
          {filteredDocuments.map((doc) => {
            const selected = selectedSourceIds.includes(doc.id);
            const status = statusLabel(doc.status);
            return (
              <button
                type="button"
                key={doc.id}
                className={`source-picker-item ${selected ? 'selected' : ''}`}
                onClick={() => onToggleSource(doc.id)}
              >
                <div className="source-picker-item-main">
                  <div className="source-picker-item-title-row">
                    <span className="source-picker-item-title">{doc.name}</span>
                    <span className={`source-status-pill ${status.className}`}>{status.text}</span>
                  </div>
                  <div className="source-picker-item-meta">
                    <span>{doc.session_id ? 'Session source' : 'Permanent source'}</span>
                    <span>{doc.file_path ? 'On disk' : 'In memory'}</span>
                  </div>
                </div>
                <div className="source-picker-item-check">{selected ? '✓' : '+'}</div>
              </button>
            );
          })}

          {filteredDocuments.length === 0 && (
            <div className="empty-state" style={{ padding: '32px 14px' }}>
              <div className="empty-state-icon">🔎</div>
              <h4 className="empty-state-title">No matching sources</h4>
              <p className="empty-state-desc">Try a different filename or clear the search field.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
