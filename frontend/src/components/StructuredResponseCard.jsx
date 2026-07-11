import React, { useMemo, useState } from 'react';

export default function StructuredResponseCard({ response }) {
  const [subject, setSubject] = useState(response?.subject || '');
  const [body, setBody] = useState(response?.body || '');
  const sections = useMemo(() => response?.sections || [], [response]);

  const handleCopy = async () => {
    const sectionText = sections.map((section) => `${section.heading || 'Section'}\n${section.content || ''}`).join('\n\n');
    const text = [`Subject: ${subject}`, `Body: ${body}`, sectionText].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Best-effort copy; the draft remains editable even if clipboard access is blocked.
    }
  };

  return (
    <div className="structured-card">
      <div className="structured-card-header">
        <div>
          <span className="structured-card-kicker">Structured Draft</span>
          <h4>{subject || 'Untitled draft'}</h4>
        </div>
        <button type="button" className="structured-card-copy" onClick={handleCopy}>Copy</button>
      </div>

      <label className="structured-field">
        <span>Subject</span>
        <input value={subject} onChange={(event) => setSubject(event.target.value)} />
      </label>

      <label className="structured-field">
        <span>Body</span>
        <textarea rows="6" value={body} onChange={(event) => setBody(event.target.value)} />
      </label>

      {sections.length > 0 && (
        <div className="structured-sections">
          {sections.map((section, index) => (
            <div key={`${section.heading || 'section'}-${index}`} className="structured-section-card">
              <div className="structured-section-heading">{section.heading || `Section ${index + 1}`}</div>
              <textarea
                rows="4"
                defaultValue={section.content || ''}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
