
import { useState, useEffect, useRef, useCallback } from 'react';
import { prepareAttachmentForServer } from '../../services/api.js';
import { extractTextFromPdf } from '../../utils/pdfExtractor.js';
import {
  extractWarrantyInfo,
  calculateWarrantyExpiry,
  parseDurationString,
  getWarrantyDemoPresets,
  getWarrantyDemoForFile
} from '../../utils/warrantyExtractor.js';

export default function WarrantyScannerModal({
  isOpen,
  onClose,
  existingWarranties = [],
  availableVehicles = [],
  onConfirmWarranty
}) {
  const [file, setFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [analysisMode, setAnalysisMode] = useState('');
  const [analysisError, setAnalysisError] = useState('');

  const [reviewForm, setReviewForm] = useState({
    productName: '',
    brand: '',
    purchaseDate: '',
    warrantyStartDate: '',
    warrantyDuration: '',
    warrantyExpiry: '',
    expirySource: 'none',
    expiryExplanation: '',
    serialNumber: '',
    seller: '',
    notes: '',
    linkAction: 'new',
    targetWarrantyId: '',
    linkedVehicleId: '',
    createReminder: true,
    reminderPriority: 'Medium'
  });

  const [formErrors, setFormErrors] = useState({});
  const fileInputRef = useRef(null);

  const resetState = useCallback(() => {
    setFile(null);
    setFilePreviewUrl('');
    setIsDragging(false);
    setIsAnalyzing(false);
    setAnalysisMode('');
    setAnalysisError('');
    setFormErrors({});
    setReviewForm({
      productName: '',
      brand: '',
      purchaseDate: '',
      warrantyStartDate: '',
      warrantyDuration: '',
      warrantyExpiry: '',
      expirySource: 'none',
      expiryExplanation: '',
      serialNumber: '',
      seller: '',
      notes: '',
      linkAction: 'new',
      targetWarrantyId: '',
      linkedVehicleId: '',
      createReminder: true,
      reminderPriority: 'Medium'
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleModalClose = useCallback(() => {
    resetState();
    onClose();
  }, [resetState, onClose]);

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
      if (e.key === 'Escape') handleModalClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleModalClose]);

  const readFileAsDataUrl = (fileObj) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(fileObj);
    });
  };

  const handleFileSelect = async (selectedFile) => {
    if (!selectedFile) return;

    const fileNameLower = selectedFile.name.toLowerCase();
    const isPdf = selectedFile.type === 'application/pdf' || fileNameLower.endsWith('.pdf');
    const isImage = selectedFile.type.startsWith('image/') || /\.(jpe?g|png)$/i.test(fileNameLower);

    if (!isPdf && !isImage) {
      setAnalysisError('Please upload a PDF document or an image file (JPG, JPEG, PNG). Other file formats are not supported.');
      return;
    }

    setFile(selectedFile);
    setAnalysisError('');
    setIsAnalyzing(true);
    setFormErrors({});

    try {
      let dataUrl = '';
      try {
        dataUrl = await readFileAsDataUrl(selectedFile);
        setFilePreviewUrl(dataUrl);
      } catch (readErr) {
        console.warn('Could not read file as DataURL:', readErr);
      }

      if (isPdf) {
        try {
          const rawText = await extractTextFromPdf(selectedFile);
          const extracted = extractWarrantyInfo(rawText, selectedFile.name);

          setAnalysisMode('pdf-text');
          setReviewForm(prev => ({
            ...prev,
            productName: extracted.productName || selectedFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
            brand: extracted.brand || '',
            purchaseDate: extracted.purchaseDate || '',
            warrantyStartDate: extracted.warrantyStartDate || extracted.purchaseDate || '',
            warrantyDuration: extracted.warrantyDuration || '',
            warrantyExpiry: extracted.warrantyExpiry || '',
            expirySource: extracted.expirySource || 'none',
            expiryExplanation: extracted.expiryExplanation || '',
            serialNumber: extracted.serialNumber || '',
            seller: extracted.seller || '',
            notes: extracted.notes || `Attached document: ${selectedFile.name}`
          }));
        } catch (pdfErr) {
          console.info('PDF has no selectable text, using simulated OCR fallback:', pdfErr.message);
          setAnalysisMode('scanned-demo');
          const demo = getWarrantyDemoForFile(selectedFile.name);

          setReviewForm(prev => ({
            ...prev,
            productName: demo.productName,
            brand: demo.brand,
            purchaseDate: demo.purchaseDate,
            warrantyStartDate: demo.warrantyStartDate,
            warrantyDuration: demo.warrantyDuration,
            warrantyExpiry: demo.warrantyExpiry,
            expirySource: demo.expirySource,
            expiryExplanation: demo.expiryExplanation,
            serialNumber: demo.serialNumber,
            seller: demo.seller,
            notes: `Scanned document: ${selectedFile.name}. Verify extracted fields.`
          }));
        }
      } else {
        setAnalysisMode('image-demo');
        const demo = getWarrantyDemoForFile(selectedFile.name);

        setReviewForm(prev => ({
          ...prev,
          productName: demo.productName,
          brand: demo.brand,
          purchaseDate: demo.purchaseDate,
          warrantyStartDate: demo.warrantyStartDate,
          warrantyDuration: demo.warrantyDuration,
          warrantyExpiry: demo.warrantyExpiry,
          expirySource: demo.expirySource,
          expiryExplanation: demo.expiryExplanation,
          serialNumber: demo.serialNumber,
          seller: demo.seller,
          notes: `Warranty card/receipt image: ${selectedFile.name}. Verify extracted fields.`
        }));
      }
    } catch (err) {
      setAnalysisError('Error analyzing file: ' + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadPreset = (preset) => {
    setAnalysisError('');
    setIsAnalyzing(false);
    setAnalysisMode('preset-demo');
    setFormErrors({});

    setFile({
      name: preset.fileName,
      size: preset.fileSize,
      type: preset.fileName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
      isSamplePreset: true
    });
    setFilePreviewUrl('');

    setReviewForm(prev => ({
      ...prev,
      productName: preset.productName,
      brand: preset.brand,
      purchaseDate: preset.purchaseDate,
      warrantyStartDate: preset.warrantyStartDate,
      warrantyDuration: preset.warrantyDuration,
      warrantyExpiry: preset.warrantyExpiry,
      expirySource: preset.expirySource,
      expiryExplanation: preset.expiryExplanation,
      serialNumber: preset.serialNumber,
      seller: preset.seller,
      notes: preset.notes
    }));
  };

  const handleDurationOrStartChange = (field, value) => {
    setReviewForm(prev => {
      const updated = { ...prev, [field]: value };
      const startDate = field === 'warrantyStartDate' ? value : updated.warrantyStartDate;
      const durationStr = field === 'warrantyDuration' ? value : updated.warrantyDuration;

      if (startDate && durationStr) {
        const parsedDur = parseDurationString(durationStr);
        if (parsedDur) {
          const calc = calculateWarrantyExpiry(startDate, parsedDur);
          if (calc) {
            updated.warrantyExpiry = calc.calculatedExpiryDate;
            updated.expirySource = 'calculated';
            updated.expiryExplanation = calc.explanation;
          }
        }
      }
      return updated;
    });
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setReviewForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    if (formErrors[name]) {
      setFormErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const handleTargetWarrantySelect = (e) => {
    const targetId = e.target.value;
    const target = existingWarranties.find(w => String(w.id) === String(targetId));

    setReviewForm(prev => {
      if (target) {
        return {
          ...prev,
          targetWarrantyId: target.id,
          productName: prev.productName || target.productName,
          purchaseDate: prev.purchaseDate || target.purchaseDate,
          warrantyExpiry: prev.warrantyExpiry || target.warrantyExpiry,
          seller: prev.seller || target.seller || '',
          linkedVehicleId: target.vehicleId || prev.linkedVehicleId || ''
        };
      }
      return { ...prev, targetWarrantyId: '' };
    });
  };

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const errors = {};
    if (!reviewForm.productName.trim()) {
      errors.productName = 'Product Name is required';
    }
    if (!reviewForm.purchaseDate.trim()) {
      errors.purchaseDate = 'Purchase Date is required';
    }
    if (!reviewForm.warrantyExpiry.trim()) {
      errors.warrantyExpiry = 'Warranty Expiry Date is required';
    }
    if (reviewForm.linkAction === 'existing' && !reviewForm.targetWarrantyId) {
      errors.targetWarrantyId = 'Please select the existing warranty to update';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const rawAttachmentPayload = file ? {
      name: file.name,
      type: file.type || 'application/pdf',
      size: file.size || 0,
      dataUrl: filePreviewUrl || null,
      uploadedAt: new Date().toISOString(),
      isDemo: analysisMode.includes('demo')
    } : null;

    const attachmentPayload = rawAttachmentPayload
      ? prepareAttachmentForServer(rawAttachmentPayload, 'war')
      : null;

    const warrantyPayload = {
      productName: reviewForm.productName.trim(),
      brand: reviewForm.brand.trim() || null,
      purchaseDate: reviewForm.purchaseDate.trim(),
      warrantyStartDate: reviewForm.warrantyStartDate.trim() || reviewForm.purchaseDate.trim(),
      warrantyDuration: reviewForm.warrantyDuration.trim() || null,
      warrantyExpiry: reviewForm.warrantyExpiry.trim(),
      serialNumber: reviewForm.serialNumber.trim() || null,
      seller: reviewForm.seller.trim() || null,
      notes: reviewForm.notes.trim() || null,
      vehicleId: reviewForm.linkedVehicleId ? parseInt(reviewForm.linkedVehicleId, 10) || reviewForm.linkedVehicleId : null,
      attachment: attachmentPayload
    };

    setIsSaving(true);
    setAnalysisError('');
    try {
      await onConfirmWarranty({
        warrantyData: warrantyPayload,
        linkAction: reviewForm.linkAction,
        targetWarrantyId: reviewForm.targetWarrantyId,
        createReminder: reviewForm.createReminder,
        reminderPriority: reviewForm.reminderPriority
      });
      handleModalClose();
    } catch (err) {
      setAnalysisError(err.message || 'Unable to save warranty to JSON Server.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const presets = getWarrantyDemoPresets();
  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    return (bytes / 1024).toFixed(1) + ' KB';
  };

  return (
    <div className="modal-overlay" onClick={handleModalClose} role="dialog" aria-modal="true">
      <div
        className="modal-card"
        style={{ maxWidth: '780px', width: '94%', maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        
        <div className="modal-header">
          <div>
            <span style={{
              display: 'inline-block',
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--color-accent-gold)',
              marginBottom: '2px'
            }}>
              Smart Warranty Assistant
            </span>
            <h3 className="modal-title" style={{ margin: 0, fontSize: '18px' }}>
              Scan Warranty Document
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              Upload warranty cards, product invoices, or receipts for automated text & expiry extraction.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={handleModalClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        
        <div className="modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          
          <div
            className={`warranty-dropzone ${isDragging ? 'dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0]);
              }
            }}
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
            style={{
              border: isDragging ? '2px dashed var(--color-accent-gold)' : '2px dashed var(--color-border)',
              backgroundColor: isDragging ? '#faf8f0' : 'var(--color-bg-page)',
              borderRadius: 'var(--radius-card)',
              padding: '22px 18px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              marginBottom: '16px'
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />

            <div style={{ fontSize: '32px', marginBottom: '8px' }}>
              {isAnalyzing ? '⏳' : '🛡️'}
            </div>

            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
              {isAnalyzing
                ? 'Extracting product & warranty details...'
                : file
                  ? `Selected: ${file.name}`
                  : 'Click to upload or drag & drop document'}
            </div>

            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              Supports Warranty Cards, Invoices, Receipts (PDF, JPG, JPEG, PNG)
            </div>

            {file && (
              <div style={{
                marginTop: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 12px',
                backgroundColor: 'var(--color-surface)',
                borderRadius: 'var(--radius-badge)',
                fontSize: '11.5px',
                border: '1px solid var(--color-border)'
              }}>
                <span>📎 {file.name}</span>
                {file.size ? <span>({formatFileSize(file.size)})</span> : null}
              </div>
            )}
          </div>

          
          <div style={{ marginBottom: '18px' }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
              🧪 Try Demo Documents (Click to Test)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {presets.map(p => (
                <button
                  key={p.id}
                  type="button"
                  className="warranty-preset-chip"
                  onClick={() => handleLoadPreset(p)}
                  style={{
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface)',
                    color: 'var(--color-text-primary)',
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-btn)',
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <span>📄</span>
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>

          
          {analysisError && (
            <div style={{
              color: 'var(--color-error)',
              backgroundColor: 'var(--color-error-bg)',
              padding: '10px 14px',
              borderRadius: 'var(--radius-btn)',
              fontSize: '12px',
              marginBottom: '16px',
              border: '1px solid #fecaca'
            }}>
              ⚠️ {analysisError}
            </div>
          )}

          {analysisMode && (
            <div style={{
              padding: '10px 14px',
              borderRadius: 'var(--radius-btn)',
              fontSize: '12px',
              marginBottom: '18px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              backgroundColor: analysisMode === 'pdf-text' ? '#f0fdf4' : '#fffbeb',
              border: analysisMode === 'pdf-text' ? '1px solid #bbf7d0' : '1px solid #fef3c7',
              color: analysisMode === 'pdf-text' ? '#166534' : '#92400e'
            }}>
              <span>{analysisMode === 'pdf-text' ? '✅' : 'ℹ️'}</span>
              <div>
                <strong>
                  {analysisMode === 'pdf-text'
                    ? 'Text Extracted from PDF'
                    : analysisMode === 'preset-demo'
                      ? 'Demo Preset Loaded'
                      : 'Simulated OCR Analysis'}
                </strong>
                <div style={{ marginTop: '2px', fontSize: '11.5px' }}>
                  {analysisMode === 'pdf-text'
                    ? 'Details were extracted directly from the selectable text in your PDF.'
                    : 'Genuine text extraction is available for text-based PDFs. Image slips and scanned documents use simulated analysis in this college build. Review all fields below.'}
                </div>
              </div>
            </div>
          )}

          
          <form id="warranty-scanner-form" onSubmit={handleConfirmSubmit}>
            <div style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              marginBottom: '12px',
              borderBottom: '1px solid var(--color-border)',
              paddingBottom: '6px'
            }}>
              📝 Extracted Warranty Details (Review & Edit)
            </div>

            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Product / Asset Name *
                </label>
                <input
                  type="text"
                  name="productName"
                  value={reviewForm.productName}
                  onChange={handleInputChange}
                  placeholder="e.g. MacBook Air M2"
                  style={{
                    borderColor: formErrors.productName ? 'var(--color-error)' : undefined,
                    width: '100%'
                  }}
                />
                {formErrors.productName && (
                  <span style={{ fontSize: '11px', color: 'var(--color-error)' }}>
                    {formErrors.productName}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Brand / Manufacturer
                </label>
                <input
                  type="text"
                  name="brand"
                  value={reviewForm.brand}
                  onChange={handleInputChange}
                  placeholder="e.g. Apple, Samsung, Sony"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Purchase Date *
                </label>
                <input
                  type="text"
                  name="purchaseDate"
                  value={reviewForm.purchaseDate}
                  onChange={(e) => handleDurationOrStartChange('purchaseDate', e.target.value)}
                  placeholder="YYYY-MM-DD (e.g. 2025-09-10)"
                  style={{
                    borderColor: formErrors.purchaseDate ? 'var(--color-error)' : undefined,
                    width: '100%'
                  }}
                />
                {formErrors.purchaseDate && (
                  <span style={{ fontSize: '11px', color: 'var(--color-error)' }}>
                    {formErrors.purchaseDate}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Warranty Duration
                </label>
                <input
                  type="text"
                  name="warrantyDuration"
                  value={reviewForm.warrantyDuration}
                  onChange={(e) => handleDurationOrStartChange('warrantyDuration', e.target.value)}
                  placeholder="e.g. 1 Year, 2 Years, 24 Months"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Warranty Start Date
                </label>
                <input
                  type="text"
                  name="warrantyStartDate"
                  value={reviewForm.warrantyStartDate}
                  onChange={(e) => handleDurationOrStartChange('warrantyStartDate', e.target.value)}
                  placeholder="Defaults to Purchase Date"
                  style={{ width: '100%' }}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Warranty Expiry Date *
                </label>
                <input
                  type="text"
                  name="warrantyExpiry"
                  value={reviewForm.warrantyExpiry}
                  onChange={handleInputChange}
                  placeholder="YYYY-MM-DD (e.g. 2027-09-10)"
                  style={{
                    borderColor: formErrors.warrantyExpiry ? 'var(--color-error)' : undefined,
                    width: '100%'
                  }}
                />
                {formErrors.warrantyExpiry && (
                  <span style={{ fontSize: '11px', color: 'var(--color-error)' }}>
                    {formErrors.warrantyExpiry}
                  </span>
                )}

                
                {reviewForm.expiryExplanation && (
                  <div style={{
                    marginTop: '5px',
                    fontSize: '11px',
                    color: reviewForm.expirySource === 'calculated' ? '#1e40af' : '#15803d',
                    backgroundColor: reviewForm.expirySource === 'calculated' ? '#eff6ff' : '#f0fdf4',
                    padding: '3px 8px',
                    borderRadius: 'var(--radius-badge)',
                    display: 'inline-block'
                  }}>
                    {reviewForm.expirySource === 'calculated' ? '💡 ' : '✓ '}
                    {reviewForm.expiryExplanation}
                  </div>
                )}
              </div>
            </div>

            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Serial Number / Asset Tag
                </label>
                <input
                  type="text"
                  name="serialNumber"
                  value={reviewForm.serialNumber}
                  onChange={handleInputChange}
                  placeholder="e.g. C02G80UYQ05D"
                  style={{ width: '100%', fontFamily: 'monospace' }}
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                  Seller / Store / Vendor
                </label>
                <input
                  type="text"
                  name="seller"
                  value={reviewForm.seller}
                  onChange={handleInputChange}
                  placeholder="e.g. Apple Store, Reliance Digital"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            
            <div className="form-group" style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                Coverage Terms & Notes
              </label>
              <input
                type="text"
                name="notes"
                value={reviewForm.notes}
                onChange={handleInputChange}
                placeholder="e.g. Comprehensive 2-year parts and labor coverage"
                style={{ width: '100%' }}
              />
            </div>

            
            <div style={{
              backgroundColor: 'var(--color-bg-page)',
              padding: '14px 16px',
              borderRadius: 'var(--radius-card)',
              border: '1px solid var(--color-border)',
              marginBottom: '16px'
            }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: '8px' }}>
                🔗 Record Linking
              </div>

              <div style={{ display: 'flex', gap: '16px', marginBottom: '10px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="linkAction"
                    value="new"
                    checked={reviewForm.linkAction === 'new'}
                    onChange={() => setReviewForm(prev => ({ ...prev, linkAction: 'new', targetWarrantyId: '' }))}
                  />
                  <span>Create New Warranty Record</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="linkAction"
                    value="existing"
                    checked={reviewForm.linkAction === 'existing'}
                    onChange={() => setReviewForm(prev => ({ ...prev, linkAction: 'existing' }))}
                  />
                  <span>Link / Update Existing Warranty</span>
                </label>
              </div>

              
              {reviewForm.linkAction === 'existing' && (
                <div style={{ marginTop: '8px' }}>
                  <label style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                    Select existing warranty to update with this document:
                  </label>
                  <select
                    value={reviewForm.targetWarrantyId}
                    onChange={handleTargetWarrantySelect}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-btn)',
                      border: formErrors.targetWarrantyId ? '1px solid var(--color-error)' : '1px solid var(--color-border)',
                      fontSize: '12px',
                      backgroundColor: 'var(--color-surface)'
                    }}
                  >
                    <option value="">-- Choose Existing Warranty --</option>
                    {existingWarranties.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.productName} (Expires: {w.warrantyExpiry})
                      </option>
                    ))}
                  </select>
                  {formErrors.targetWarrantyId && (
                    <span style={{ fontSize: '11px', color: 'var(--color-error)' }}>
                      {formErrors.targetWarrantyId}
                    </span>
                  )}

                  {reviewForm.targetWarrantyId && (
                    <div style={{
                      marginTop: '8px',
                      fontSize: '11px',
                      color: '#b45309',
                      backgroundColor: '#fef3c7',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-badge)'
                    }}>
                      ⚠️ Confirming will update this existing record with the new document, serial number, and warranty terms.
                    </div>
                  )}
                </div>
              )}

              
              {availableVehicles.length > 0 && (
                <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed var(--color-border)' }}>
                  <label style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                    🚗 Link to Vehicle Asset (Optional):
                  </label>
                  <select
                    name="linkedVehicleId"
                    value={reviewForm.linkedVehicleId}
                    onChange={handleInputChange}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-btn)',
                      border: '1px solid var(--color-border)',
                      fontSize: '12px',
                      backgroundColor: 'var(--color-surface)'
                    }}
                  >
                    <option value="">None / Personal Product</option>
                    {availableVehicles.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.vehicleNumber || 'Vehicle'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#faf9f5',
              padding: '12px 16px',
              borderRadius: 'var(--radius-card)',
              border: '1px solid var(--color-border)',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  name="createReminder"
                  checked={reviewForm.createReminder}
                  onChange={handleInputChange}
                />
                <span>🔔 Create warranty expiry reminder in Reminders module</span>
              </label>

              {reviewForm.createReminder && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>Priority:</span>
                  <select
                    name="reminderPriority"
                    value={reviewForm.reminderPriority}
                    onChange={handleInputChange}
                    style={{
                      padding: '3px 8px',
                      borderRadius: 'var(--radius-btn)',
                      border: '1px solid var(--color-border)',
                      fontSize: '11.5px',
                      backgroundColor: 'var(--color-surface)'
                    }}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              )}
            </div>
          </form>
        </div>

        
        <div className="modal-footer" style={{
          padding: '14px 24px',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '10px',
          borderTop: '1px solid var(--color-border)'
        }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleModalClose}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="warranty-scanner-form"
            className="btn-primary"
            disabled={isSaving}
          >
            {isSaving
              ? 'Saving...'
              : reviewForm.linkAction === 'existing'
              ? 'Confirm & Update Warranty'
              : 'Confirm & Save Warranty'}
          </button>
        </div>
      </div>
    </div>
  );
}
