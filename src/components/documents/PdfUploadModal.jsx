import { useState, useEffect, useRef, useCallback } from 'react';
import { uploadAndExtractDocument, validateDocumentFile } from '../../services/extractionService.js';
import { parseDocumentInfo, generateSuggestedTask } from '../../utils/pdfExtractor.js';
import { getCurrentUser, createUserRecord } from '../../services/api.js';
import './PdfUploadModal.css';


function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function PdfUploadModal({
  isOpen,
  onClose,
  onSaveDocument,
  onAddTask,
  autoTriggerPicker = false
}) {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [extractSuccess, setExtractSuccess] = useState(false);
  const [extractedResult, setExtractedResult] = useState(null);
  const [copiedText, setCopiedText] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  const [docForm, setDocForm] = useState({
    name: '',
    type: 'Identity',
    documentNumber: '',
    holderName: '',
    vehicleDetails: '',
    issueDate: '',
    expiryDate: '',
    notes: ''
  });

  const [taskForm, setTaskForm] = useState({
    title: '',
    dueDate: '',
    category: 'College',
    priority: 'High',
    isPast: false
  });
  const [taskCreated, setTaskCreated] = useState(false);
  const [taskNotice, setTaskNotice] = useState('');

  const fileInputRef = useRef(null);

  const resetState = () => {
    setFile(null);
    setIsDragging(false);
    setIsExtracting(false);
    setExtractError('');
    setExtractSuccess(false);
    setExtractedResult(null);
    setCopiedText(false);
    setSaveError('');
    setDocForm({
      name: '',
      type: 'Identity',
      documentNumber: '',
      holderName: '',
      vehicleDetails: '',
      issueDate: '',
      expiryDate: '',
      notes: ''
    });
    setTaskForm({
      title: '',
      dueDate: '',
      category: 'College',
      priority: 'High',
      isPast: false
    });
    setTaskCreated(false);
    setTaskNotice('');
  };

  const handleModalClose = useCallback(() => {
    resetState();
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      if (autoTriggerPicker && !file) {
        const timer = setTimeout(() => {
          fileInputRef.current?.click();
        }, 120);
        return () => clearTimeout(timer);
      }
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, autoTriggerPicker, file]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleModalClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleModalClose]);

  const handleFileSelection = (selectedFile) => {
    if (!selectedFile) return;

    const validation = validateDocumentFile(selectedFile);
    if (!validation.valid) {
      setExtractError(validation.error);
      setFile(null);
      setExtractedResult(null);
      setExtractSuccess(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setFile(selectedFile);
    setExtractError('');
    setExtractSuccess(false);
    setExtractedResult(null);
    setSaveError('');
    setTaskCreated(false);
    setTaskNotice('');

    const friendlyName = selectedFile.name.replace(/\.[^.]+$/i, '').replace(/[_-]/g, ' ');
    setDocForm(prev => ({
      ...prev,
      name: prev.name || friendlyName
    }));
  };

  const handleFileInputChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      handleFileSelection(selected);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleFileSelection(droppedFile);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setExtractError('');
    setExtractSuccess(false);
    setExtractedResult(null);
    setTaskCreated(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCopyExtractedText = () => {
    if (!extractedResult?.text) return;
    navigator.clipboard.writeText(extractedResult.text).then(() => {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    }).catch((err) => {
      console.warn('Clipboard copy failed:', err);
    });
  };

  const handleExtractInformation = async () => {
    if (!file) {
      setExtractError('Please choose a supported document first.');
      return;
    }

    setIsExtracting(true);
    setExtractError('');
    setExtractSuccess(false);
    setSaveError('');

    try {
      const result = await uploadAndExtractDocument(file);
      if (!result.success) {
        setExtractError(result.error || 'Failed to extract text from document.');
        setExtractedResult(null);
        setExtractSuccess(false);
        return;
      }

      setExtractedResult(result);
      setExtractSuccess(true);

      const parsed = parseDocumentInfo(result.text);

      setDocForm(prev => {
        const updated = {
          ...prev,
          name: parsed.name || prev.name || file.name.replace(/\.[^.]+$/i, ''),
          type: parsed.type || prev.type || 'Other',
          documentNumber: parsed.documentNumber || prev.documentNumber || '',
          holderName: parsed.holderName || prev.holderName || '',
          vehicleDetails: parsed.vehicleDetails || prev.vehicleDetails || '',
          issueDate: parsed.issueDate || prev.issueDate || '',
          expiryDate: parsed.expiryDate || prev.expiryDate || '',
          notes: parsed.notes || prev.notes || ''
        };
        return updated;
      });

      if (parsed.expiryDate) {
        const suggested = generateSuggestedTask(
          parsed.name,
          parsed.type,
          parsed.expiryDate,
          parsed.vehicleDetails
        );
        if (suggested) {
          setTaskForm({
            title: suggested.title,
            dueDate: suggested.dueDate,
            category: suggested.category,
            priority: suggested.priority,
            isPast: suggested.isPast
          });
        }
      }
    } catch (err) {
      console.error('Document extraction failed:', err);
      setExtractError(err.message || 'Could not extract text from this document.');
      setExtractedResult(null);
      setExtractSuccess(false);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleDocFormChange = (e) => {
    const { name, value } = e.target;
    setDocForm(prev => {
      const updated = { ...prev, [name]: value };

      if (name === 'expiryDate' && !taskCreated) {
        if (value) {
          const suggested = generateSuggestedTask(
            updated.name,
            updated.type,
            value,
            updated.vehicleDetails
          );
          if (suggested) {
            setTaskForm(prevTask => ({
              ...prevTask,
              title: prevTask.title || suggested.title,
              dueDate: suggested.dueDate,
              category: prevTask.category || suggested.category,
              isPast: suggested.isPast
            }));
          }
        }
      }

      if (name === 'name' && !taskCreated && !taskForm.title) {
        setTaskForm(prevTask => ({
          ...prevTask,
          title: `Renew ${value || 'document'}`
        }));
      }

      return updated;
    });
  };

  const handleTaskFormChange = (e) => {
    const { name, value } = e.target;
    setTaskForm(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'dueDate') {
        const selectedDate = new Date(value);
        selectedDate.setHours(0, 0, 0, 0);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        updated.isPast = selectedDate < today;
      }
      return updated;
    });
  };

  const handleCreateTask = async () => {
    if (isCreatingTask) return;
    if (!taskForm.title.trim() || !taskForm.dueDate) {
      setTaskNotice('Please specify both a task title and a valid due date.');
      return;
    }

    const nowIso = new Date().toISOString();
    const newTask = {
      id: Date.now(),
      title: taskForm.title.trim(),
      category: taskForm.category || 'College',
      priority: taskForm.priority || 'High',
      dueDate: taskForm.dueDate,
      completed: false,
      createdAt: nowIso,
      completedAt: null
    };

    setIsCreatingTask(true);
    setTaskNotice('');
    try {
      if (onAddTask) {
        await onAddTask(newTask);
      } else {
        const currentUser = getCurrentUser();
        if (!currentUser?.id) {
          throw new Error('Authentication required. Please log in again.');
        }
        await createUserRecord('tasks', newTask, currentUser.id);
      }

      setTaskCreated(true);
      setTaskNotice('Renewal reminder task created successfully! It is now visible on your Tasks page.');
    } catch (err) {
      setTaskNotice(err.message || 'Failed to save renewal task to JSON Server.');
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleSaveDocument = async (e) => {
    e.preventDefault();
    if (isSavingDoc) return;
    if (!docForm.name.trim() || !docForm.expiryDate) {
      setSaveError('Document Name and Expiry Date are required.');
      return;
    }

    const newDoc = {
      id: Date.now(),
      name: docForm.name.trim(),
      type: docForm.type || 'Other',
      documentNumber: docForm.documentNumber.trim(),
      holderName: docForm.holderName.trim(),
      vehicleDetails: docForm.vehicleDetails.trim(),
      issueDate: docForm.issueDate,
      expiryDate: docForm.expiryDate,
      notes: docForm.notes.trim()
    };

    setIsSavingDoc(true);
    setSaveError('');
    try {
      if (onSaveDocument) {
        await onSaveDocument(newDoc);
      }
      onClose();
    } catch (err) {
      setSaveError(err.message || 'Unable to save document to JSON Server.');
    } finally {
      setIsSavingDoc(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="pdf-modal-overlay" onClick={handleModalClose} role="dialog" aria-modal="true">
      <div className="pdf-modal-container" onClick={(e) => e.stopPropagation()}>
        
        <header className="pdf-modal-header">
          <div>
            <h2 className="pdf-modal-title">Document Upload & Information Extraction</h2>
            <p className="pdf-modal-subtitle">
              Upload an official or ChatGPT-generated document in PDF, Word (.docx), Plain Text (.txt), or Markdown (.md) to automatically extract text, parse details, and schedule renewal reminders.
            </p>
          </div>
          <button
            type="button"
            className="pdf-modal-close-btn"
            onClick={handleModalClose}
            aria-label="Close dialog"
            disabled={isExtracting}
          >
            ✕
          </button>
        </header>

        <div className="pdf-modal-body">
          
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
            style={{ display: 'none' }}
            onChange={handleFileInputChange}
            disabled={isExtracting}
          />

          
          <div
            className={`pdf-dropzone ${isDragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isExtracting && fileInputRef.current?.click()}
          >
            <div className="pdf-dropzone-icon">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="12" y1="18" x2="12" y2="12"></line>
                <polyline points="9 15 12 12 15 15"></polyline>
              </svg>
            </div>

            {file ? (
              <div className="pdf-file-details" onClick={(e) => e.stopPropagation()}>
                <div className="pdf-file-chip">
                  <div className="pdf-file-info">
                    <span className="pdf-file-name">{file.name}</span>
                    <span className="pdf-file-size">({formatFileSize(file.size)})</span>
                  </div>
                  <div className="pdf-file-actions">
                    <button
                      type="button"
                      className="pdf-btn-link"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isExtracting}
                    >
                      Change file
                    </button>
                    <button
                      type="button"
                      className="pdf-btn-link danger"
                      onClick={handleRemoveFile}
                      disabled={isExtracting}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pdf-dropzone-prompt">
                <p className="pdf-prompt-main">
                  <strong>Click to select a document</strong> or drag and drop your file here
                </p>
                <p className="pdf-prompt-sub">Supports PDF (.pdf), Word (.docx), Plain Text (.txt), and Markdown (.md)</p>
              </div>
            )}
          </div>

          
          {file && (
            <div className="pdf-extract-bar">
              <button
                type="button"
                className="btn-primary pdf-extract-btn"
                disabled={isExtracting}
                onClick={handleExtractInformation}
              >
                {isExtracting ? (
                  <>
                    <span className="pdf-spinner" aria-hidden="true"></span>
                    Extracting document text via backend...
                  </>
                ) : (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                    </svg>
                    Extract Information
                  </>
                )}
              </button>
            </div>
          )}

          
          {extractError && (
            <div className="pdf-alert pdf-alert-error" role="alert">
              <span className="pdf-alert-icon">⚠️</span>
              <div>
                <strong>Extraction Notice:</strong>
                <p>{extractError}</p>
              </div>
            </div>
          )}

          
          {extractSuccess && extractedResult?.text && (
            <div className="pdf-extracted-section">
              <div className="pdf-extracted-header">
                <div className="pdf-extracted-meta-group">
                  <span className="pdf-section-title" style={{ margin: 0 }}>
                    Extracted Document Content
                  </span>
                  <span className="pdf-format-chip">
                    {extractedResult.metadata?.format || 'TEXT'}
                  </span>
                  <span className="pdf-count-chip">
                    {extractedResult.metadata?.characterCount || extractedResult.text.length} chars
                  </span>
                  {extractedResult.metadata?.pageCount ? (
                    <span className="pdf-count-chip">
                      {extractedResult.metadata.pageCount} {extractedResult.metadata.pageCount === 1 ? 'page' : 'pages'}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  className={`pdf-copy-btn ${copiedText ? 'copied' : ''}`}
                  onClick={handleCopyExtractedText}
                  title="Copy extracted text to clipboard"
                >
                  {copiedText ? '✓ Copied!' : '📋 Copy Text'}
                </button>
              </div>

              <div className="pdf-extracted-preview-box" tabIndex={0} aria-label="Extracted text preview">
                {extractedResult.text}
              </div>
            </div>
          )}

          {extractSuccess && (
            <div className="pdf-alert pdf-alert-success" role="status">
              <span className="pdf-alert-icon">✓</span>
              <div>
                <strong>Information Extracted Successfully!</strong>
                <p>Verify and adjust the document details below before saving.</p>
              </div>
            </div>
          )}

          
          {saveError && (
            <div className="pdf-alert pdf-alert-error" role="alert">
              <span className="pdf-alert-icon">⚠️</span>
              <div>
                <strong>Validation Error:</strong>
                <p>{saveError}</p>
              </div>
            </div>
          )}

          
          <div className="pdf-form-section">
            <h3 className="pdf-section-title">Document Details</h3>
            <p className="pdf-section-desc">Review extracted fields and make any necessary corrections before saving.</p>

            <div className="pdf-fields-grid">
              <div className="form-group">
                <label>Document Name *</label>
                <input
                  type="text"
                  name="name"
                  value={docForm.name}
                  onChange={handleDocFormChange}
                  placeholder="e.g. Vehicle Insurance"
                  required
                />
              </div>

              <div className="form-group">
                <label>Document Type</label>
                <select
                  name="type"
                  value={docForm.type}
                  onChange={handleDocFormChange}
                >
                  <option value="Identity">Identity</option>
                  <option value="Insurance">Insurance</option>
                  <option value="Travel">Travel</option>
                  <option value="Education">Education</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label>Document / Policy Number</label>
                <input
                  type="text"
                  name="documentNumber"
                  value={docForm.documentNumber}
                  onChange={handleDocFormChange}
                  placeholder="e.g. POL-98234-X"
                />
              </div>

              <div className="form-group">
                <label>Holder Name</label>
                <input
                  type="text"
                  name="holderName"
                  value={docForm.holderName}
                  onChange={handleDocFormChange}
                  placeholder="e.g. Aditya Singla"
                />
              </div>

              <div className="form-group">
                <label>Issue Date</label>
                <input
                  type="date"
                  name="issueDate"
                  value={docForm.issueDate}
                  onChange={handleDocFormChange}
                />
              </div>

              <div className="form-group">
                <label>Expiry Date *</label>
                <input
                  type="date"
                  name="expiryDate"
                  value={docForm.expiryDate}
                  onChange={handleDocFormChange}
                  required
                />
              </div>

              <div className="form-group pdf-full-width">
                <label>Vehicle or Identifying Details (Optional)</label>
                <input
                  type="text"
                  name="vehicleDetails"
                  value={docForm.vehicleDetails}
                  onChange={handleDocFormChange}
                  placeholder="e.g. Honda City (KA-01-AB-1234)"
                />
              </div>

              <div className="form-group pdf-full-width">
                <label>Notes</label>
                <input
                  type="text"
                  name="notes"
                  value={docForm.notes}
                  onChange={handleDocFormChange}
                  placeholder="Additional document summary or coverage details"
                />
              </div>
            </div>
          </div>

          
          <div className="pdf-task-section">
            <div className="pdf-task-header">
              <div>
                <span className="task-badge priority-medium">Automatic Task Suggestion</span>
                <h3 className="pdf-section-title" style={{ marginTop: '6px' }}>Suggested Renewal Task</h3>
              </div>
              <span className="pdf-badge-offset">30 days before expiry</span>
            </div>

            {docForm.expiryDate ? (
              <div className="pdf-task-card">
                <p className="pdf-task-explanation">
                  Based on your document expiry date of <strong>{docForm.expiryDate}</strong>, LifePilot recommends creating a renewal reminder 30 days prior.
                </p>

                {taskForm.isPast && (
                  <div className="pdf-alert pdf-alert-warning" role="alert">
                    <span className="pdf-alert-icon">⚠️</span>
                    <div>
                      <strong>Date Notice:</strong>
                      <p>The calculated reminder date ({taskForm.dueDate}) is in the past. Please select an upcoming date below.</p>
                    </div>
                  </div>
                )}

                <div className="pdf-fields-grid" style={{ marginTop: '12px' }}>
                  <div className="form-group pdf-full-width">
                    <label>Task Title</label>
                    <input
                      type="text"
                      name="title"
                      value={taskForm.title}
                      onChange={handleTaskFormChange}
                      placeholder="e.g. Renew vehicle insurance"
                      disabled={taskCreated}
                    />
                  </div>

                  <div className="form-group">
                    <label>Suggested Due Date</label>
                    <input
                      type="date"
                      name="dueDate"
                      value={taskForm.dueDate}
                      onChange={handleTaskFormChange}
                      disabled={taskCreated}
                    />
                  </div>

                  <div className="form-group">
                    <label>Category</label>
                    <select
                      name="category"
                      value={taskForm.category}
                      onChange={handleTaskFormChange}
                      disabled={taskCreated}
                    >
                      <option value="Vehicles">Vehicles</option>
                      <option value="College">College</option>
                      <option value="Bills">Bills</option>
                      <option value="Appointments">Appointments</option>
                    </select>
                  </div>
                </div>

                <div className="pdf-task-action-row">
                  {taskCreated ? (
                    <div className="pdf-task-created-badge">
                      ✓ Renewal task successfully scheduled for {taskForm.dueDate}!
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleCreateTask}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                      Create Task
                    </button>
                  )}
                </div>

                {taskNotice && !taskCreated && (
                  <p className="pdf-task-notice-text">{taskNotice}</p>
                )}
              </div>
            ) : (
              <div className="pdf-task-empty">
                <p>Enter or extract a valid <strong>Expiry Date</strong> above to automatically calculate and schedule a 30-day renewal task.</p>
              </div>
            )}
          </div>
        </div>

        
        <footer className="pdf-modal-footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={handleModalClose}
            disabled={isSavingDoc}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleSaveDocument}
            disabled={isSavingDoc}
          >
            {isSavingDoc ? 'Saving...' : 'Save Document'}
          </button>
        </footer>
      </div>
    </div>
  );
}
