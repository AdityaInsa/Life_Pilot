import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { DOCUMENT_CATEGORIES, CATEGORY_ICONS, getAvailableLinkTargets, linkDocumentToRecord } from '../../utils/centralDocumentRegistry.js';
import { getCurrentUser, prepareAttachmentForServer } from '../../services/api.js';
import './CentralDocUploadModal.css';

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function CentralDocUploadModal({
  isOpen,
  onClose,
  onSaveDocument,
  collections = {}
}) {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    category: 'Identity',
    documentNumber: '',
    issueDate: '',
    expiryDate: '',
    notes: ''
  });

  const [enableLinking, setEnableLinking] = useState(false);
  const [targetModule, setTargetModule] = useState('Vehicles');
  const [targetRecordId, setTargetRecordId] = useState('');

  const fileInputRef = useRef(null);

  const linkTargets = useMemo(() => {
    if (!isOpen) return { vehicles: [], warranties: [], subscriptions: [], appointments: [], bills: [] };
    return getAvailableLinkTargets(collections);
  }, [isOpen, collections]);

  const resetModal = useCallback(() => {
    setFile(null);
    setIsDragging(false);
    setErrorMsg('');
    setIsProcessing(false);
    setFormData({
      name: '',
      category: 'Identity',
      documentNumber: '',
      issueDate: '',
      expiryDate: '',
      notes: ''
    });
    setEnableLinking(false);
    setTargetModule('Vehicles');
    setTargetRecordId('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleClose = useCallback(() => {
    resetModal();
    onClose();
  }, [resetModal, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  const handleModuleChange = (mod) => {
    setTargetModule(mod);
    const modKey = mod.toLowerCase();
    const items = linkTargets[modKey] || [];
    if (items.length > 0) {
      setTargetRecordId(items[0].id);
    } else {
      setTargetRecordId('');
    }
  };

  const handleFileSelect = (selectedFile) => {
    if (!selectedFile) return;

    const validTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const hasValidExt = /\.(pdf|jpg|jpeg|png|webp)$/i.test(selectedFile.name);

    if (!validTypes.includes(selectedFile.type) && !hasValidExt) {
      setErrorMsg('Please upload a supported file format (PDF, JPG, JPEG, or PNG).');
      return;
    }

    if (selectedFile.size > 2.5 * 1024 * 1024) {
      setErrorMsg('File is larger than 2.5 MB. Browser storage is limited, so smaller files are recommended.');
    } else {
      setErrorMsg('');
    }

    setFile(selectedFile);

    const cleanName = selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
    setFormData(prev => ({
      ...prev,
      name: prev.name || cleanName
    }));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isProcessing) return;
    if (!formData.name.trim()) {
      setErrorMsg('Document Name is required.');
      return;
    }

    const currentUser = getCurrentUser();
    if (!currentUser?.id) {
      setErrorMsg('Authentication required. Please log in again.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg('');

    const finishSave = async (attachmentObj) => {
      const docId = `doc-${Date.now()}`;
      const preparedAttachment = attachmentObj
        ? prepareAttachmentForServer(attachmentObj, docId)
        : null;

      const newDoc = {
        id: docId,
        name: formData.name.trim(),
        type: formData.category,
        category: formData.category,
        documentNumber: formData.documentNumber.trim(),
        issueDate: formData.issueDate,
        expiryDate: formData.expiryDate,
        uploadDate: new Date().toISOString().split('T')[0],
        notes: formData.notes.trim(),
        sourceModule: 'Documents',
        fileAttachment: preparedAttachment
      };

      try {
        await onSaveDocument(newDoc);
        if (enableLinking && targetRecordId) {
          await linkDocumentToRecord(
            docId,
            targetModule,
            targetRecordId,
            preparedAttachment,
            currentUser.id,
            collections
          );
        }
        setIsProcessing(false);
        resetModal();
        onClose();
      } catch (err) {
        setErrorMsg(err.message || 'Unable to save document to JSON Server.');
        setIsProcessing(false);
      }
    };

    if (file) {
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const attachmentObj = {
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: uploadEvent.target.result,
          uploadedAt: new Date().toISOString()
        };
        finishSave(attachmentObj);
      };
      reader.onerror = () => {
        setErrorMsg('Error reading file. Please try again.');
        setIsProcessing(false);
      };
      reader.readAsDataURL(file);
    } else {
      finishSave(null);
    }
  };

  if (!isOpen) return null;

  const currentModuleItems = linkTargets[targetModule.toLowerCase()] || [];

  return (
    <div className="upload-modal-overlay" onClick={handleClose} role="dialog" aria-modal="true">
      <div className="upload-modal-container" onClick={(e) => e.stopPropagation()}>
        <header className="upload-modal-header">
          <div>
            <h2 className="upload-modal-title">Upload to Central Document Library</h2>
            <p className="upload-modal-subtitle">
              Add a document with category tagging and optional cross-module linking.
            </p>
          </div>
          <button type="button" className="upload-modal-close-btn" onClick={handleClose} aria-label="Close">
            ✕
          </button>
        </header>

        <form onSubmit={handleSubmit} className="upload-modal-body">
          
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
            style={{ display: 'none' }}
            onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
          />

          
          <div
            className={`upload-dropzone ${isDragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="upload-dropzone-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
            </div>
            {file ? (
              <div className="upload-selected-file">
                <span className="upload-filename">{file.name}</span>
                <span className="upload-filesize">({formatFileSize(file.size)})</span>
                <button
                  type="button"
                  className="upload-remove-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="upload-dropzone-prompt">
                <p><strong>Click to choose a file</strong> or drag and drop</p>
                <span>Supports PDF, JPG, JPEG, and PNG</span>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="upload-alert-warning" role="alert">
              <span>⚠️ {errorMsg}</span>
            </div>
          )}

          
          <div className="upload-fields-grid">
            <div className="form-group">
              <label>Document Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Passport, Honda RC, Health Policy"
                required
              />
            </div>

            <div className="form-group">
              <label>Document Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              >
                {DOCUMENT_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {CATEGORY_ICONS[cat]} {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Doc / Policy / Reference No.</label>
              <input
                type="text"
                value={formData.documentNumber}
                onChange={(e) => setFormData({ ...formData, documentNumber: e.target.value })}
                placeholder="e.g. DL-04201100234"
              />
            </div>

            <div className="form-group">
              <label>Issue Date</label>
              <input
                type="date"
                value={formData.issueDate}
                onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Expiry Date</label>
              <input
                type="date"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Notes / Details</label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Coverage details, physical location, etc."
              />
            </div>
          </div>

          
          <div className="upload-link-section">
            <label className="upload-link-toggle">
              <input
                type="checkbox"
                checked={enableLinking}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEnableLinking(checked);
                  if (checked && !targetRecordId) {
                    const items = linkTargets[targetModule.toLowerCase()] || [];
                    if (items.length > 0) setTargetRecordId(items[0].id);
                  }
                }}
              />
              <span className="upload-link-toggle-label">
                🔗 <strong>Link this document to an existing record</strong>
              </span>
            </label>

            {enableLinking && (
              <div className="upload-link-controls">
                <div className="form-group">
                  <label>Target Module</label>
                  <select
                    value={targetModule}
                    onChange={(e) => handleModuleChange(e.target.value)}
                  >
                    <option value="Vehicles">🚗 Vehicles</option>
                    <option value="Warranties">🛡️ Warranties</option>
                    <option value="Subscriptions">🔁 Subscriptions</option>
                    <option value="Appointments">🩺 Appointments</option>
                    <option value="Bills">💳 Bills</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Select {targetModule} Record</label>
                  {currentModuleItems.length > 0 ? (
                    <select
                      value={targetRecordId}
                      onChange={(e) => setTargetRecordId(e.target.value)}
                    >
                      {currentModuleItems.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.subtext})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="upload-no-records">
                      No records found in {targetModule}. Create one there first or unlink.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <footer className="upload-modal-footer">
            <button type="button" className="btn-secondary" onClick={handleClose} disabled={isProcessing}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isProcessing}>
              {isProcessing ? 'Saving Document...' : 'Save to Library'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
