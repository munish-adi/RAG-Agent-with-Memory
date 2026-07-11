import React, { useRef, useEffect } from 'react';
import StructuredResponseCard from './StructuredResponseCard';

export default function ChatPanel({ 
  messages, 
  inputValue, 
  onChangeInput, 
  onSendMessage, 
  isLoading, 
  selectedMessageId, 
  onSelectMessage,
  onSelectTab,
  onOpenUpload,
  onOpenSourcePicker,
  suggestedPrompts,
  selectedSourceLabels,
  onPickSuggestedPrompt,
  activeSessionTitle,
}) {
  const listEndRef = useRef(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSendMessage();
    }
  };

  // Helper to parse citations e.g. [1] or [2] into interactive tags
  const renderMessageContent = (content, citations, msgId) => {
    if (!citations || citations.length === 0) return content;
    
    // Split by citation format e.g. [1]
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
                // Select this message and focus Citations tab
                onSelectMessage(msgId);
                onSelectTab('citations');
                // Scroll to citation in detail side panel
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
    <section className="chat-section">
      <div className="chat-message-list">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const isSelected = msg.id === selectedMessageId;
          const isStructured = !isUser && msg.response_type === 'structured' && msg.structured_response;
          
          return (
            <div 
              key={msg.id} 
              className={`message-wrapper ${isUser ? 'user' : 'assistant'} ${isSelected ? 'selected' : ''}`}
              onClick={() => !isUser && onSelectMessage(msg.id)}
            >
              <span className="message-sender">
                {isUser ? 'Customer' : 'HelpHarbor Assistant'}
              </span>
              <div className="message-bubble">
                {isUser ? msg.content : isStructured ? <StructuredResponseCard response={msg.structured_response} /> : <div>{renderMessageContent(msg.content, msg.citations, msg.id)}</div>}
              </div>
              
              {!isUser && msg.accuracy_score !== undefined && (
                <div className="message-scores-quick">
                  <div className="score-tag">
                    <span className={`score-dot ${
                      msg.accuracy_score >= 0.8 ? 'dot-green' : msg.accuracy_score >= 0.5 ? 'dot-yellow' : 'dot-red'
                    }`}></span>
                    <span>Accuracy: {Math.round(msg.accuracy_score * 100)}%</span>
                  </div>
                  <div className="score-tag">
                    <span className={`score-dot ${
                      msg.hallucination_score < 0.2 ? 'dot-green' : msg.hallucination_score < 0.5 ? 'dot-yellow' : 'dot-red'
                    }`}></span>
                    <span>Hallucination: {Math.round(msg.hallucination_score * 100)}%</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {isLoading && (
          <div className="message-wrapper assistant">
            <span className="message-sender">GigaCorp Assistant</span>
            <div className="message-bubble" style={{display: 'flex', gap: '6px', alignItems: 'center'}}>
              <span style={{width: '6px', height: '6px', backgroundColor: 'var(--text-secondary)', borderRadius: '50%', animation: 'fadeIn 1s infinite alternate'}}></span>
              <span style={{width: '6px', height: '6px', backgroundColor: 'var(--text-secondary)', borderRadius: '50%', animation: 'fadeIn 1s infinite alternate 0.2s'}}></span>
              <span style={{width: '6px', height: '6px', backgroundColor: 'var(--text-secondary)', borderRadius: '50%', animation: 'fadeIn 1s infinite alternate 0.4s'}}></span>
            </div>
          </div>
        )}
        {messages.length === 0 && !isLoading && (
          <div className="empty-state empty-chat-state">
            <div className="empty-state-icon">💬</div>
            <h3 className="empty-state-title">Welcome to HelpHarbor</h3>
            <p className="empty-state-desc">
              Ask about shipping, returns, service tiers, order tracking, billing complaints, or anything else your customer needs.
            </p>
            <div className="suggested-prompt-grid">
              {suggestedPrompts.map((prompt) => (
                <button key={prompt} type="button" className="suggested-prompt-chip" onClick={() => onPickSuggestedPrompt(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      <div className="chat-input-container">
        {selectedSourceLabels.length > 0 && (
          <div className="source-selection-summary">
            <span>Scoped to:</span>
            <div className="source-selection-chip-row">
              {selectedSourceLabels.map((label) => (
                <span key={label} className="source-selection-chip">@{label}</span>
              ))}
            </div>
          </div>
        )}
        <form className="chat-input-form" onSubmit={(e) => { e.preventDefault(); onSendMessage(); }}>
          <button
            type="button"
            className="chat-attach-btn"
            onClick={onOpenUpload}
            title="Upload document"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </button>
          <textarea
            className="chat-input"
            rows="1"
            placeholder={`Ask HelpHarbor about ${activeSessionTitle || 'customer support'} or tag sources with @filename...`}
            value={inputValue}
            onChange={(e) => onChangeInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
          />
          <button
            type="button"
            className="chat-source-btn"
            onClick={onOpenSourcePicker}
            title="Scope sources"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16" />
              <path d="M4 12h10" />
              <path d="M4 18h7" />
            </svg>
          </button>
          <button 
            type="submit" 
            className="chat-send-btn"
            disabled={isLoading || !inputValue.trim()}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13"></line>
              <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>
          </button>
        </form>
      </div>
    </section>
  );
}
