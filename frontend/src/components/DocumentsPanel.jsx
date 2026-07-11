import React from 'react';

function DocumentGroup({ title, documents, emptyTitle, emptyDescription, accentClass }) {
  return (
    <section className="document-group">
      <div className="document-group-header">
        <h4>{title}</h4>
        <span className={`document-group-count ${accentClass}`}>{documents.length}</span>
      </div>

      {documents.length > 0 ? (
        <div className="document-list">
          {documents.map((doc) => {
            const isPdf = doc.name.toLowerCase().endsWith('.pdf');
            return (
              <article key={doc.id} className="document-item">
                <div className="document-item-top">
                  <div className="document-icon">{isPdf ? 'PDF' : 'DOC'}</div>
                  <div className="document-meta">
                    <div className="document-name">{doc.name}</div>
                    <div className="document-subtitle">
                      {doc.session_id ? 'Session upload' : 'Permanent library'}
                    </div>
                  </div>
                </div>
                <div className="document-item-footer">
                  <span>{new Date(doc.created_at).toLocaleString()}</span>
                  <span className={`document-status-pill status-${(doc.status || 'indexed').toLowerCase()}`}>{doc.status || 'indexed'}</span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '28px 14px' }}>
          <div className="empty-state-icon">📁</div>
          <h4 className="empty-state-title">{emptyTitle}</h4>
          <p className="empty-state-desc">{emptyDescription}</p>
        </div>
      )}
    </section>
  );
}

export default function DocumentsPanel({ documents, activeSession }) {
  const sessionDocuments = documents.filter((doc) => doc.session_id && doc.session_id === activeSession?.id);
  const permanentDocuments = documents.filter((doc) => !doc.session_id);

  return (
    <div className="documents-panel">
      <div className="documents-panel-header">
        <h3 className="score-details-title" style={{ margin: 0 }}>Uploaded Documents</h3>
        <p className="documents-panel-subtitle">
          Track what has been uploaded into the current session and what is saved in the permanent knowledge base.
        </p>
      </div>

      <DocumentGroup
        title="Current Session"
        documents={sessionDocuments}
        emptyTitle="No session uploads yet"
        emptyDescription="Upload a PDF or text file for this chat, and it will appear here immediately."
        accentClass="session-accent"
      />

      <DocumentGroup
        title="Permanent Library"
        documents={permanentDocuments}
        emptyTitle="No permanent documents yet"
        emptyDescription="Documents saved in permanent mode will show up here for every session."
        accentClass="library-accent"
      />
    </div>
  );
}
