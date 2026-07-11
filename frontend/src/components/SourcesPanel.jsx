import React from 'react';

export default function SourcesPanel({ selectedMessage }) {
  if (!selectedMessage) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon" style={{transform: 'scale(1.2)'}}>🔍</div>
        <h4 className="empty-state-title">No Message Selected</h4>
        <p className="empty-state-desc">
          Select any response from the chat assistant to view the ground-truth sources and cited context.
        </p>
      </div>
    );
  }

  const citations = selectedMessage.citations || [];

  return (
    <div className="sources-container">
      <h3 className="score-details-title" style={{margin: '0 0 16px 0'}}>Cited Ground Truth Sources</h3>
      
      {citations.map((cit, idx) => (
        <div 
          key={idx} 
          id={`citation-detail-${idx}`}
          className="citation-item"
        >
          <div className="citation-header">
            <span className="citation-source">[{idx + 1}] {cit.source}</span>
            <span className="citation-lines">Lines {cit.lines}</span>
          </div>
          <div className="citation-section">
            Section: <strong>{cit.section}</strong>
          </div>
          <blockquote className="citation-text">
            {cit.text}
          </blockquote>
        </div>
      ))}

      {citations.length === 0 && (
        <div className="empty-state" style={{padding: '40px 10px'}}>
          <div className="empty-state-icon">ℹ️</div>
          <h4 className="empty-state-title">No Citations Found</h4>
          <p className="empty-state-desc">
            This response did not cite any specific lines from the GigaCorp knowledge base documents.
          </p>
        </div>
      )}
    </div>
  );
}
