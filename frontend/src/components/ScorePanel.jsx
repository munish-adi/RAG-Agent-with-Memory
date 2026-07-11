import React from 'react';

function ScoreRing({ score, color }) {
  const pct = Math.round(score * 100);
  return (
    <div className="score-ring-container">
      <svg width="80" height="80" viewBox="0 0 36 36">
        {/* Background track */}
        <path
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke="var(--border-color)"
          strokeWidth="3.2"
        />
        {/* Animated value stroke */}
        <path
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke={color}
          strokeWidth="3.2"
          strokeDasharray={`${pct}, 100`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 0.5s ease-in-out' }}
        />
      </svg>
      <div className="score-ring-val">{pct}%</div>
    </div>
  );
}

export default function ScorePanel({ selectedMessage }) {
  if (!selectedMessage) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon" style={{transform: 'scale(1.2)'}}>📊</div>
        <h4 className="empty-state-title">No Audit Data</h4>
        <p className="empty-state-desc">
          Select an assistant response from the chat list to view its real-time accuracy and hallucination analysis.
        </p>
      </div>
    );
  }

  const accuracy = selectedMessage.accuracy_score ?? 0.0;
  const hallucination = selectedMessage.hallucination_score ?? 0.0;
  const details = selectedMessage.hallucination_details || [];

  // Determine indicator colors
  const accuracyColor = accuracy >= 0.8 ? 'var(--accent-green)' : accuracy >= 0.5 ? 'var(--accent-yellow)' : 'var(--accent-red)';
  const hallucinationColor = hallucination < 0.2 ? 'var(--accent-green)' : hallucination < 0.5 ? 'var(--accent-yellow)' : 'var(--accent-red)';

  return (
    <div className="score-panel-container">
      <h3 className="score-details-title" style={{margin: '0 0 16px 0'}}>Factual Audit Analytics</h3>
      
      <div className="scores-summary">
        <div className="score-card">
          <div className="score-card-glow glow-blue" style={{backgroundColor: accuracyColor}}></div>
          <span className="score-card-title">Accuracy Score</span>
          <ScoreRing score={accuracy} color={accuracyColor} />
          <span style={{fontSize: '11px', color: 'var(--text-secondary)'}}>
            {accuracy >= 0.8 ? 'High Confidence' : accuracy >= 0.5 ? 'Partial Matches' : 'Unreliable'}
          </span>
        </div>
        
        <div className="score-card">
          <div className="score-card-glow glow-purple" style={{backgroundColor: hallucinationColor}}></div>
          <span className="score-card-title">Hallucination Risk</span>
          <ScoreRing score={hallucination} color={hallucinationColor} />
          <span style={{fontSize: '11px', color: 'var(--text-secondary)'}}>
            {hallucination < 0.2 ? 'Clean Response' : hallucination < 0.5 ? 'Minor Hallucination' : 'High Risk'}
          </span>
        </div>
      </div>

      <h4 className="score-details-title">Audited Claims Details</h4>
      
      <div className="score-details-list">
        {details.map((issue, idx) => {
          const isPartial = issue.issue.includes('partial');
          const isContradiction = issue.issue.includes('contradict');
          
          let statusBadgeClass = 'status-unsupported';
          if (isPartial) statusBadgeClass = 'status-partial';
          if (isContradiction) statusBadgeClass = 'status-contradicted';
          
          return (
            <div 
              key={idx} 
              className={`hallucination-item ${isPartial ? 'partially-supported' : ''}`}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px'}}>
                <span className={`hallucination-claim-status ${statusBadgeClass}`}>
                  {issue.issue}
                </span>
              </div>
              
              <div className="hallucination-claim">
                Claim: "{issue.claim}"
              </div>
              
              <div className="hallucination-field">
                <div className="hallucination-field-label">Audit Explanation</div>
                <div className="hallucination-field-value">{issue.explanation}</div>
              </div>
              
              {issue.closest_source_match && issue.closest_source_match !== 'None' && (
                <div className="hallucination-field">
                  <div className="hallucination-field-label">Closest Ground Truth Match</div>
                  <div className="hallucination-field-value" style={{fontStyle: 'italic', borderLeft: '2px solid var(--border-color)', paddingLeft: '8px'}}>
                    "{issue.closest_source_match}"
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {details.length === 0 && (
          <div className="empty-state" style={{padding: '30px 10px', border: '1px dashed var(--border-color)', borderRadius: '8px'}}>
            <div className="empty-state-icon" style={{color: 'var(--accent-green)'}}>✅</div>
            <h4 className="empty-state-title" style={{color: 'var(--accent-green)'}}>No Discrepancies Found</h4>
            <p className="empty-state-desc">
              All claims in this response are backed by the HelpHarbor knowledge base.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
