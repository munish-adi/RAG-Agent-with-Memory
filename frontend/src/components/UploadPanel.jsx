import React, { useState, useRef } from 'react';

export default function UploadPanel({ 
  sessionId, 
  onClose, 
  onUploadSuccess,
  isPersistentDisabled 
}) {
  const [file, setFile] = useState(null);
  const [sessionType, setSessionType] = useState('temporary'); // 'temporary' or 'persistent'
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [isDragActive, setIsDragActive] = useState(false);
  
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile) => {
    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (['txt', 'md', 'pdf'].includes(ext)) {
      setFile(selectedFile);
      setUploadError(null);
    } else {
      setUploadError("Unsupported file format. Please upload .txt, .md, or .pdf files.");
      setFile(null);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current.click();
  };

  const handleSubmit = async () => {
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);
    
    // Import API helper dynamically or pass upload function as prop
    import('../lib/api').then(async (api) => {
      try {
        await api.uploadDocument(file, sessionType, sessionType === 'temporary' ? sessionId : null);
        setIsUploading(false);
        onUploadSuccess(file.name, sessionType);
      } catch (err) {
        setIsUploading(false);
        setUploadError(err.message || "Failed to upload document.");
      }
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Upload Support Documents</h3>
          <button className="modal-close-btn" onClick={onClose}>&times;</button>
        </div>

        {uploadError && (
          <div style={{
            backgroundColor: 'rgba(248, 81, 73, 0.15)',
            border: '1px solid rgba(248, 81, 73, 0.3)',
            color: 'var(--accent-red)',
            padding: '10px 14px',
            borderRadius: '6px',
            fontSize: '13px'
          }}>
            {uploadError}
          </div>
        )}

        <div 
          className={`upload-area ${isDragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={triggerFileSelect}
        >
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".txt,.md,.pdf"
            style={{ display: 'none' }}
          />
          <div className="upload-icon">📂</div>
          {file ? (
            <div>
              <p style={{fontWeight: 600, color: 'var(--accent-blue)'}}>{file.name}</p>
              <p style={{fontSize: '11px', color: 'var(--text-secondary)'}}>{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          ) : (
            <div>
              <p style={{fontWeight: 500}}>Drag & Drop your support document here</p>
              <p style={{fontSize: '12px', color: 'var(--text-secondary)'}}>Supports .txt, .md, and .pdf files</p>
            </div>
          )}
        </div>

        <div className="upload-options">
          <label style={{fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 500}}>Storage Session Mode</label>
          
          <div 
            className={`upload-option-card ${sessionType === 'temporary' ? 'selected' : ''}`}
            onClick={() => setSessionType('temporary')}
          >
            <input 
              type="radio" 
              name="sessionType"
              checked={sessionType === 'temporary'}
              onChange={() => setSessionType('temporary')}
              className="upload-option-radio"
            />
            <div className="upload-option-text">
              <span className="upload-option-title">Temporary Session-Only</span>
              <span className="upload-option-desc">Document and vectors are stored in memory only. Deleted when session closes.</span>
            </div>
          </div>

          <div 
            className={`upload-option-card ${sessionType === 'persistent' ? 'selected' : ''} ${isPersistentDisabled ? 'disabled' : ''}`}
            style={isPersistentDisabled ? {opacity: 0.5, cursor: 'not-allowed'} : {}}
            onClick={() => !isPersistentDisabled && setSessionType('persistent')}
          >
            <input 
              type="radio" 
              name="sessionType"
              checked={sessionType === 'persistent'}
              onChange={() => !isPersistentDisabled && setSessionType('persistent')}
              disabled={isPersistentDisabled}
              className="upload-option-radio"
            />
            <div className="upload-option-text">
              <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                <span className="upload-option-title">Save Permanently</span>
                {isPersistentDisabled && (
                  <span style={{
                    fontSize: '9px',
                    padding: '1px 4px',
                    backgroundColor: 'rgba(248, 81, 73, 0.15)',
                    color: 'var(--accent-red)',
                    borderRadius: '4px',
                    border: '1px solid rgba(248, 81, 73, 0.3)'
                  }}>Disabled</span>
                )}
              </div>
              <span className="upload-option-desc">Indexes permanently to FAISS. Available across all chat sessions and server restarts.</span>
            </div>
          </div>
        </div>

        <button 
          className="upload-submit-btn" 
          onClick={handleSubmit}
          disabled={!file || isUploading}
        >
          {isUploading ? "Processing Document..." : "Upload and Index Document"}
        </button>
      </div>
    </div>
  );
}
