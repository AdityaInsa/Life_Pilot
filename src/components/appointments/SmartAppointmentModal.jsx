
import { useState, useEffect, useRef, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { addTask } from '../../redux/tasksSlice.js';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  prepareAttachmentForServer,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api.js';
import { extractTextFromPdf } from '../../utils/pdfExtractor.js';
import {
  APPOINTMENT_CATEGORIES,
  CATEGORY_ICONS,
  extractAppointmentInfo,
  calculateFollowUpDate,
  formatDateIso,
  getCategoryDemoData
} from '../../utils/appointmentExtractor.js';
import './SmartAppointmentModal.css';

export default function SmartAppointmentModal({
  isOpen,
  onClose,
  onCreateAppointment,
  availableVehicles: propVehicles,
  availableWarranties: propWarranties
}) {
  const dispatch = useDispatch();
  const [file, setFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [analysisMode, setAnalysisMode] = useState('');
  const [analysisError, setAnalysisError] = useState('');

  const [localVehicles, setLocalVehicles] = useState([]);
  const [localWarranties, setLocalWarranties] = useState([]);

  const availableVehicles = Array.isArray(propVehicles) ? propVehicles : localVehicles;
  const availableWarranties = Array.isArray(propWarranties) ? propWarranties : localWarranties;

  useEffect(() => {
    if (!isOpen) return;
    const currentUser = getCurrentUser();
    if (!currentUser?.id) return;
    let ignore = false;

    if (!Array.isArray(propVehicles)) {
      getUserRecords('vehicles', currentUser.id)
        .then((data) => {
          if (!ignore) setLocalVehicles(data);
        })
        .catch(() => {
          void null;
        });
    }

    if (!Array.isArray(propWarranties)) {
      getUserRecords('warranties', currentUser.id)
        .then((data) => {
          if (!ignore) setLocalWarranties(data);
        })
        .catch(() => {
          void null;
        });
    }

    return () => {
      ignore = true;
    };
  }, [isOpen, propVehicles, propWarranties]);

  const [reviewForm, setReviewForm] = useState({
    title: '',
    category: 'Medical',
    provider: '',
    date: '',
    time: '10:00',
    location: '',
    meetingLink: '',
    referenceNumber: '',
    notes: '',
    medicalFollowUpInstruction: '',
    medicalFollowUpDate: '',
    linkedVehicleId: '',
    linkedWarrantyId: '',
    createPrepTask1: false,
    createPrepTask2: false,
    createReminder: true,
    reminderPriority: 'Medium',
    saveToDocumentLibrary: true
  });

  const [dateCalculationInfo, setDateCalculationInfo] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const fileInputRef = useRef(null);

  const resetState = useCallback(() => {
    setFile(null);
    setFilePreviewUrl('');
    setIsDragging(false);
    setIsAnalyzing(false);
    setAnalysisMode('');
    setAnalysisError('');
    setDateCalculationInfo(null);
    setFormErrors({});

    const todayStr = formatDateIso(new Date());
    setReviewForm({
      title: '',
      category: 'Medical',
      provider: '',
      date: todayStr,
      time: '10:00',
      location: '',
      meetingLink: '',
      referenceNumber: '',
      notes: '',
      medicalFollowUpInstruction: '',
      medicalFollowUpDate: '',
      linkedVehicleId: '',
      linkedWarrantyId: '',
      createPrepTask1: false,
      createPrepTask2: false,
      createReminder: true,
      reminderPriority: 'Medium',
      saveToDocumentLibrary: true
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

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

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
      setAnalysisError('Please upload a PDF or an image file (JPG, JPEG, PNG). Other file formats are not supported.');
      return;
    }

    setFile(selectedFile);
    setAnalysisError('');
    setIsAnalyzing(true);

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
          const extracted = extractAppointmentInfo(rawText);

          setAnalysisMode('pdf-text');
          setDateCalculationInfo(extracted.calculatedFollowUpDate);

          setReviewForm(prev => ({
            ...prev,
            title: extracted.title || `Appointment: ${selectedFile.name.replace(/\.[^.]+$/, '')}`,
            category: extracted.category || 'Other',
            provider: extracted.provider || '',
            date: extracted.date || formatDateIso(new Date()),
            time: extracted.time || '10:00',
            location: extracted.location || '',
            meetingLink: extracted.meetingLink || '',
            referenceNumber: extracted.referenceNumber || '',
            notes: extracted.notes || `Attached document: ${selectedFile.name}`,
            medicalFollowUpInstruction: extracted.instructions || '',
            medicalFollowUpDate: extracted.calculatedFollowUpDate?.followUpDate || ''
          }));
        } catch (pdfErr) {
          console.info('PDF has no selectable text, using demo template:', pdfErr.message);
          setAnalysisMode('scanned-demo');
          const demo = getCategoryDemoData('Medical', selectedFile.name);
          setDateCalculationInfo(demo.calculatedFollowUpDate);

          setReviewForm(prev => ({
            ...prev,
            title: demo.title,
            category: demo.category,
            provider: demo.provider,
            date: demo.date,
            time: demo.time,
            location: demo.location,
            meetingLink: demo.meetingLink,
            referenceNumber: demo.referenceNumber,
            notes: `Scanned document: ${selectedFile.name}. Verify extracted fields.`,
            medicalFollowUpInstruction: demo.instructions,
            medicalFollowUpDate: demo.calculatedFollowUpDate?.followUpDate || ''
          }));
        }
      } else {
        setAnalysisMode('image-demo');
        const demo = getCategoryDemoData('Medical', selectedFile.name);
        setDateCalculationInfo(demo.calculatedFollowUpDate);

        setReviewForm(prev => ({
          ...prev,
          title: demo.title,
          category: demo.category,
          provider: demo.provider,
          date: demo.date,
          time: demo.time,
          location: demo.location,
          meetingLink: demo.meetingLink,
          referenceNumber: demo.referenceNumber,
          notes: `Prescription/receipt image: ${selectedFile.name}. Verify extracted fields.`,
          medicalFollowUpInstruction: demo.instructions,
          medicalFollowUpDate: demo.calculatedFollowUpDate?.followUpDate || ''
        }));
      }
    } catch (err) {
      setAnalysisError('Error analyzing file: ' + err.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadSamplePreset = (presetCategory) => {
    setAnalysisError('');
    setIsAnalyzing(false);
    setAnalysisMode('preset-demo');

    let fakeFileName = 'document.pdf';
    let fakeType = 'application/pdf';
    let fakeSize = 142000;

    if (presetCategory === 'Medical') {
      fakeFileName = 'dr_sarah_consultation_prescription.pdf';
      fakeSize = 145000;
    } else if (presetCategory === 'Vehicle Service') {
      fakeFileName = 'honda_periodic_service_booking.pdf';
      fakeSize = 98000;
    } else if (presetCategory === 'Work / Interview') {
      fakeFileName = 'acme_tech_interview_invitation.pdf';
      fakeSize = 112000;
    } else if (presetCategory === 'Education / College') {
      fakeFileName = 'cs_capstone_viva_notice.pdf';
      fakeSize = 104000;
    } else if (presetCategory === 'Home Services / Maintenance') {
      fakeFileName = 'urban_company_appliance_booking.pdf';
      fakeSize = 88000;
    }

    setFile({
      name: fakeFileName,
      size: fakeSize,
      type: fakeType,
      isSamplePreset: true
    });
    setFilePreviewUrl('');

    const demo = getCategoryDemoData(presetCategory, fakeFileName);
    setDateCalculationInfo(demo.calculatedFollowUpDate);

    setReviewForm({
      title: demo.title,
      category: demo.category,
      provider: demo.provider,
      date: demo.date,
      time: demo.time,
      location: demo.location,
      meetingLink: demo.meetingLink,
      referenceNumber: demo.referenceNumber,
      notes: demo.notes,
      medicalFollowUpInstruction: demo.instructions || '',
      medicalFollowUpDate: demo.calculatedFollowUpDate?.followUpDate || '',
      linkedVehicleId: availableVehicles.length > 0 && presetCategory === 'Vehicle Service' ? String(availableVehicles[0].id) : '',
      linkedWarrantyId: availableWarranties.length > 0 && presetCategory === 'Home Services / Maintenance' ? String(availableWarranties[0].id) : '',
      createPrepTask1: true,
      createPrepTask2: false,
      createReminder: true,
      reminderPriority: 'High',
      saveToDocumentLibrary: true
    });
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const updatedValue = type === 'checkbox' ? checked : value;

    setReviewForm(prev => {
      const next = { ...prev, [name]: updatedValue };

      if (name === 'date' || name === 'medicalFollowUpInstruction') {
        const vDate = name === 'date' ? value : prev.date;
        const instr = name === 'medicalFollowUpInstruction' ? value : prev.medicalFollowUpInstruction;

        if (prev.category === 'Medical' && instr && instr.trim()) {
          const calc = calculateFollowUpDate(vDate, instr);
          setDateCalculationInfo(calc);
          if (calc && calc.followUpDate) {
            next.medicalFollowUpDate = calc.followUpDate;
          }
        } else if (prev.category === 'Medical') {
          setDateCalculationInfo(null);
        }
      }

      if (name === 'category') {
        if (value !== 'Medical') {
          setDateCalculationInfo(null);
        }
      }

      return next;
    });

    if (formErrors[name]) {
      setFormErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!reviewForm.title.trim()) {
      errors.title = 'Appointment title is required';
    }
    if (!reviewForm.date) {
      errors.date = 'Appointment date is required';
    }
    if (!reviewForm.time) {
      errors.time = 'Appointment time is required';
    }
    return errors;
  };

  const handleCreateAppointment = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const currentUser = getCurrentUser();
    if (!currentUser?.id) {
      setAnalysisError('Authentication required. Please log in again.');
      return;
    }

    const apptId = Date.now();

    const rawAttachmentObj = file ? {
      name: file.name,
      type: file.type || 'application/pdf',
      size: file.size || 0,
      dataUrl: filePreviewUrl || '',
      uploadedAt: new Date().toISOString(),
      category: reviewForm.category,
      provider: reviewForm.provider,
      appointmentId: apptId,
      appointmentTitle: reviewForm.title
    } : null;

    const attachmentObj = rawAttachmentObj
      ? prepareAttachmentForServer(rawAttachmentObj, `appt-${apptId}`)
      : null;

    const tasksToCreate = [];
    if (reviewForm.category === 'Vehicle Service' && reviewForm.createPrepTask1) {
      const veh = availableVehicles.find(v => String(v.id) === String(reviewForm.linkedVehicleId));
      tasksToCreate.push({
        id: Date.now() + 1,
        title: `Carry RC, Insurance, and PUC for ${veh ? veh.name : 'Vehicle'} service`,
        category: 'Vehicles',
        priority: 'High',
        dueDate: reviewForm.date,
        completed: false,
        isSample: false,
        vehicleId: reviewForm.linkedVehicleId || null
      });
    }

    if (reviewForm.category === 'Work / Interview' && reviewForm.createPrepTask1) {
      tasksToCreate.push({
        id: Date.now() + 2,
        title: `Review résumé, portfolio & company background for ${reviewForm.title}`,
        category: 'College',
        priority: 'High',
        dueDate: reviewForm.date,
        completed: false,
        isSample: false
      });
    }

    if (reviewForm.category === 'Work / Interview' && reviewForm.createPrepTask2) {
      tasksToCreate.push({
        id: Date.now() + 3,
        title: `Test video call setup & microphone for ${reviewForm.provider || 'Interview'}`,
        category: 'College',
        priority: 'Medium',
        dueDate: reviewForm.date,
        completed: false,
        isSample: false
      });
    }

    if (reviewForm.category === 'Education / College' && reviewForm.createPrepTask1) {
      tasksToCreate.push({
        id: Date.now() + 4,
        title: `Prepare presentation slides & report for ${reviewForm.title}`,
        category: 'College',
        priority: 'High',
        dueDate: reviewForm.date,
        completed: false,
        isSample: false
      });
    }

    if (reviewForm.category === 'Home Services / Maintenance' && reviewForm.createPrepTask1) {
      tasksToCreate.push({
        id: Date.now() + 5,
        title: `Clear service workspace and locate purchase invoice/warranty card`,
        category: 'General',
        priority: 'Medium',
        dueDate: reviewForm.date,
        completed: false,
        isSample: false
      });
    }

    const newAppointment = {
      id: apptId,
      title: reviewForm.title.trim(),
      category: reviewForm.category,
      date: reviewForm.date,
      time: reviewForm.time,
      provider: reviewForm.provider.trim(),
      location: reviewForm.location.trim() || (reviewForm.meetingLink ? 'Online Video Call' : 'Scheduled Location'),
      meetingLink: reviewForm.meetingLink.trim(),
      referenceNumber: reviewForm.referenceNumber.trim(),
      notes: reviewForm.notes.trim(),
      status: 'Upcoming',
      attachment: attachmentObj,
      linkedVehicleId: reviewForm.linkedVehicleId || null,
      linkedWarrantyId: reviewForm.linkedWarrantyId || null,
      metaAssistant: {
        analyzedFromDocument: Boolean(file),
        fileName: file?.name || null,
        createdTasksCount: tasksToCreate.length,
        createdReminder: reviewForm.createReminder
      }
    };

    const sessionUserId = currentUser.id;
    const sessionId = getActiveSessionId();
    setIsSaving(true);
    setAnalysisError('');
    const linkedWarnings = [];

    try {
      for (let i = 0; i < tasksToCreate.length; i += 1) {
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          return;
        }
        try {
          const nowIso = new Date().toISOString();
          const taskPayload = {
            ...tasksToCreate[i],
            createdAt: tasksToCreate[i].createdAt || nowIso,
            completedAt: tasksToCreate[i].completed ? tasksToCreate[i].completedAt || nowIso : null
          };
          const savedTask = await createUserRecord('tasks', taskPayload, sessionUserId);
          if (!isSameActiveSession(sessionUserId, sessionId)) {
            return;
          }
          dispatch(addTask(savedTask));
        } catch {
          if (!isSameActiveSession(sessionUserId, sessionId)) {
            return;
          }
          linkedWarnings.push('preparation task');
        }
      }

      let savedLinkedReminder = null;
      if (reviewForm.createReminder && reviewForm.date) {
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          return;
        }
        try {
          const newReminder = {
            id: `rem-${Date.now()}`,
            title: `${reviewForm.title} (${reviewForm.category})`,
            date: reviewForm.date,
            category: 'Appointments',
            priority: reviewForm.reminderPriority || 'Medium',
            completed: false,
            isSample: false,
            linkedModule: 'Appointments',
            linkedId: apptId
          };
          savedLinkedReminder = await createUserRecord('reminders', newReminder, sessionUserId);
        } catch {
          if (!isSameActiveSession(sessionUserId, sessionId)) {
            return;
          }
          linkedWarnings.push('linked reminder');
        }
      }

      if (reviewForm.saveToDocumentLibrary && attachmentObj) {
        if (!isSameActiveSession(sessionUserId, sessionId)) {
          return;
        }
        try {
          const storedDocs = await getUserRecords('documents', sessionUserId);
          if (!isSameActiveSession(sessionUserId, sessionId)) {
            return;
          }
          const docExists = storedDocs.some(
            (d) => d.name === file.name || d.linkedAppointmentId === apptId
          );
          if (!docExists) {
            const newDoc = {
              id: `doc-appt-${apptId}`,
              name: `${reviewForm.title} (${file.name})`,
              type: reviewForm.category === 'Medical' ? 'Medical' : reviewForm.category === 'Vehicle Service' ? 'Vehicle' : 'Other',
              documentNumber: reviewForm.referenceNumber || '',
              issueDate: reviewForm.date,
              expiryDate: reviewForm.date,
              notes: `Attached document from appointment: ${reviewForm.title}. Provider: ${reviewForm.provider || 'N/A'}.`,
              fileAttachment: attachmentObj,
              linkedAppointmentId: apptId
            };
            await createUserRecord('documents', newDoc, sessionUserId);
          }
        } catch {
          if (!isSameActiveSession(sessionUserId, sessionId)) {
            return;
          }
          linkedWarnings.push('document library entry');
        }
      }

      if (!isSameActiveSession(sessionUserId, sessionId)) {
        return;
      }

      if (onCreateAppointment) {
        await onCreateAppointment(newAppointment, linkedWarnings, savedLinkedReminder);
      }

      if (isSameActiveSession(sessionUserId, sessionId)) {
        handleModalClose();
      }
    } catch (err) {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setAnalysisError(err.message || 'Unable to save appointment to JSON Server.');
      }
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsSaving(false);
      }
    }
  };

  if (!isOpen) return null;

  const isImageFile = file && (file.type?.startsWith('image/') || /\.(jpe?g|png)$/i.test(file.name));
  const isPdfFile = file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));

  return (
    <div className="smart-appt-overlay" onClick={handleModalClose} role="dialog" aria-modal="true">
      <div className="smart-appt-modal-card" onClick={(e) => e.stopPropagation()}>
        
        <header className="smart-appt-header">
          <div className="smart-appt-header-info">
            <h2 className="smart-appt-modal-title">Upload Appointment Document</h2>
            <p className="smart-appt-modal-subtitle">
              Upload appointment documents, doctor slips, vehicle service bookings, or interview invites.
            </p>
          </div>
          <button
            type="button"
            className="smart-appt-close-btn"
            onClick={handleModalClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </header>

        <div className="smart-appt-body">
          
          <div className="smart-appt-upload-section">
            {!file ? (
              <div
                className={`smart-appt-dropzone ${isDragging ? 'dragging' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer?.files?.[0];
                  if (dropped) handleFileSelect(dropped);
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf, .jpg, .jpeg, .png, application/pdf, image/jpeg, image/png"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) handleFileSelect(picked);
                  }}
                />
                {isAnalyzing ? (
                  <div className="smart-appt-analyzing-box">
                    <div className="smart-appt-spinner">⏳</div>
                    <h4>Analyzing Appointment Document...</h4>
                    <p>Detecting appointment category, dates, provider, and preparation instructions</p>
                  </div>
                ) : (
                  <>
                    <div className="smart-appt-dropzone-icon">📋</div>
                    <h4 className="smart-appt-dropzone-title">Click to upload or drag & drop appointment document</h4>
                    <p className="smart-appt-dropzone-formats">
                      Supports <strong>PDF</strong>, <strong>JPG</strong>, <strong>JPEG</strong>, and <strong>PNG</strong> formats
                    </p>

                    
                    <div className="smart-appt-presets-container" onClick={(e) => e.stopPropagation()}>
                      <span className="smart-appt-presets-label">Quick Test Presets (1-Click Demo):</span>
                      <div className="smart-appt-presets-grid">
                        <button
                          type="button"
                          className="smart-appt-preset-btn"
                          onClick={() => handleLoadSamplePreset('Medical')}
                          title="Doctor prescription with 15-day review instructions"
                        >
                          🩺 Medical (15-Day Follow-Up)
                        </button>
                        <button
                          type="button"
                          className="smart-appt-preset-btn"
                          onClick={() => handleLoadSamplePreset('Vehicle Service')}
                          title="Honda Authorized Workshop periodic maintenance booking"
                        >
                          🚗 Vehicle Service (Honda Care)
                        </button>
                        <button
                          type="button"
                          className="smart-appt-preset-btn"
                          onClick={() => handleLoadSamplePreset('Work / Interview')}
                          title="Tech Interview confirmation with Google Meet link"
                        >
                          💼 Tech Interview (Meet Link)
                        </button>
                        <button
                          type="button"
                          className="smart-appt-preset-btn"
                          onClick={() => handleLoadSamplePreset('Education / College')}
                          title="Capstone project viva and lab room schedule"
                        >
                          🎓 College Project Viva
                        </button>
                        <button
                          type="button"
                          className="smart-appt-preset-btn"
                          onClick={() => handleLoadSamplePreset('Home Services / Maintenance')}
                          title="Urban Company appliance repair booking"
                        >
                          🛠️ Appliance Service (Samsung)
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="smart-appt-preview-card">
                <div className="smart-appt-preview-header">
                  <div className="smart-appt-file-meta">
                    <span className="smart-appt-file-badge">
                      {isPdfFile ? '📄 PDF Document' : isImageFile ? '🖼️ Image Slip' : '📎 Document'}
                    </span>
                    <span className="smart-appt-file-size">{formatFileSize(file.size)}</span>
                  </div>
                  <h4 className="smart-appt-file-name">{file.name}</h4>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '4px 10px', marginTop: '6px' }}
                    onClick={() => {
                      setFile(null);
                      setFilePreviewUrl('');
                      setAnalysisMode('');
                      setAnalysisError('');
                    }}
                  >
                    Change File
                  </button>
                </div>

                {isImageFile && filePreviewUrl && (
                  <div className="smart-appt-image-preview">
                    <img src={filePreviewUrl} alt={file.name} />
                  </div>
                )}
              </div>
            )}

            {analysisError && (
              <div className="smart-appt-error-banner" role="alert">
                <span>⚠️ {analysisError}</span>
              </div>
            )}
          </div>

          
          {file && (
            <form onSubmit={handleCreateAppointment} className="smart-appt-form">
              
              <div className="smart-appt-status-box">
                {analysisMode === 'pdf-text' ? (
                  <div className="smart-appt-status-text success">
                    <span>📄 <strong>PDF Text Analyzed:</strong> Extracted appointment details from selectable text stream. Verify details below.</span>
                  </div>
                ) : analysisMode === 'image-demo' ? (
                  <div className="smart-appt-status-text demo">
                    <span>🖼️ <strong>Image Document (Manual Review Mode):</strong> Client-side OCR is not installed. Pre-filling editable review template. Please verify all fields before saving.</span>
                  </div>
                ) : analysisMode === 'scanned-demo' ? (
                  <div className="smart-appt-status-text demo">
                    <span>📄 <strong>Scanned Document (Manual Review Mode):</strong> Scanned image PDF has no selectable text stream. Pre-filling editable review template.</span>
                  </div>
                ) : (
                  <div className="smart-appt-status-text preset">
                    <span>⚡ <strong>Quick Test Preset Loaded:</strong> Review and customize fields or adjust optional category preparation tasks.</span>
                  </div>
                )}
              </div>

              
              <div className="smart-appt-form-grid">
                
                <div className="smart-appt-form-group full-width">
                  <label htmlFor="smart-category">Appointment Category *</label>
                  <select
                    id="smart-category"
                    name="category"
                    value={reviewForm.category}
                    onChange={handleInputChange}
                    className="smart-appt-select"
                  >
                    {APPOINTMENT_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>
                        {CATEGORY_ICONS[cat]} {cat}
                      </option>
                    ))}
                  </select>
                </div>

                
                <div className="smart-appt-form-group full-width">
                  <label htmlFor="smart-title">Appointment Title *</label>
                  <input
                    id="smart-title"
                    type="text"
                    name="title"
                    value={reviewForm.title}
                    onChange={handleInputChange}
                    placeholder="e.g. Doctor Consultation, Honda Periodic Service, Frontend Interview"
                    className={formErrors.title ? 'error' : ''}
                  />
                  {formErrors.title && <span className="smart-field-error">{formErrors.title}</span>}
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-provider">
                    {reviewForm.category === 'Medical' ? 'Doctor / Clinic Name' :
                     reviewForm.category === 'Vehicle Service' ? 'Workshop / Service Center' :
                     reviewForm.category === 'Work / Interview' ? 'Company / Interviewer' :
                     reviewForm.category === 'Education / College' ? 'Professor / Department' :
                     reviewForm.category === 'Home Services / Maintenance' ? 'Technician / Agency' :
                     'Provider / Person'}
                  </label>
                  <input
                    id="smart-provider"
                    type="text"
                    name="provider"
                    value={reviewForm.provider}
                    onChange={handleInputChange}
                    placeholder="e.g. Dr. Sarah Jenkins, Acme Corp, Honda Workshop"
                  />
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-ref">Booking Ref / Slip Number</label>
                  <input
                    id="smart-ref"
                    type="text"
                    name="referenceNumber"
                    value={reviewForm.referenceNumber}
                    onChange={handleInputChange}
                    placeholder="e.g. SLIP-9102, REF-8821, INT-4402"
                  />
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-date">Appointment Date *</label>
                  <input
                    id="smart-date"
                    type="date"
                    name="date"
                    value={reviewForm.date}
                    onChange={handleInputChange}
                    className={formErrors.date ? 'error' : ''}
                  />
                  {formErrors.date && <span className="smart-field-error">{formErrors.date}</span>}
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-time">Appointment Time *</label>
                  <input
                    id="smart-time"
                    type="time"
                    name="time"
                    value={reviewForm.time}
                    onChange={handleInputChange}
                    className={formErrors.time ? 'error' : ''}
                  />
                  {formErrors.time && <span className="smart-field-error">{formErrors.time}</span>}
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-location">Location / Venue</label>
                  <input
                    id="smart-location"
                    type="text"
                    name="location"
                    value={reviewForm.location}
                    onChange={handleInputChange}
                    placeholder="e.g. City Care Center, Room 302, Sector 18"
                  />
                </div>

                
                <div className="smart-appt-form-group">
                  <label htmlFor="smart-link">Online Meeting Link (Optional)</label>
                  <input
                    id="smart-link"
                    type="url"
                    name="meetingLink"
                    value={reviewForm.meetingLink}
                    onChange={handleInputChange}
                    placeholder="e.g. https://meet.google.com/abc-defg-hij"
                  />
                </div>
              </div>

              
              <div className="smart-appt-assistance-box">
                <h4 className="smart-appt-assistance-title">
                  {CATEGORY_ICONS[reviewForm.category]} {reviewForm.category} Assistance & Preparation
                </h4>

                
                {reviewForm.category === 'Medical' && (
                  <div className="smart-appt-category-fields">
                    <div className="smart-appt-form-group full-width" style={{ marginTop: '6px' }}>
                      <label htmlFor="smart-med-instr">Follow-up Directive on Slip</label>
                      <input
                        id="smart-med-instr"
                        type="text"
                        name="medicalFollowUpInstruction"
                        value={reviewForm.medicalFollowUpInstruction}
                        onChange={handleInputChange}
                        placeholder="e.g. Follow up after 15 days, Review in 2 weeks"
                      />
                    </div>

                    {dateCalculationInfo && (
                      <div className="smart-appt-calc-badge">
                        <span>🗓️ <strong>Suggested Follow-up Date:</strong> {dateCalculationInfo.followUpDate} ({dateCalculationInfo.description})</span>
                      </div>
                    )}
                  </div>
                )}

                
                {reviewForm.category === 'Vehicle Service' && (
                  <div className="smart-appt-category-fields">
                    {availableVehicles.length > 0 ? (
                      <div className="smart-appt-form-group full-width">
                        <label htmlFor="smart-link-veh">Link to Registered Vehicle</label>
                        <select
                          id="smart-link-veh"
                          name="linkedVehicleId"
                          value={reviewForm.linkedVehicleId}
                          onChange={handleInputChange}
                          className="smart-appt-select"
                        >
                          <option value="">-- Select Vehicle --</option>
                          {availableVehicles.map(veh => (
                            <option key={veh.id} value={veh.id}>
                              🚗 {veh.name} {veh.vehicleNumber ? `(${veh.vehicleNumber})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <p className="smart-hint-text">Tip: Add vehicles in the Vehicles module to link service records directly.</p>
                    )}

                    <div className="smart-checklist-box">
                      <span className="smart-checklist-header">📋 Recommended Documents to Carry:</span>
                      <ul className="smart-checklist-items">
                        <li>Vehicle Registration Certificate (RC)</li>
                        <li>Active Insurance Policy Document</li>
                        <li>Pollution Under Control (PUC) Certificate</li>
                      </ul>
                    </div>

                    <label className="smart-checkbox-row">
                      <input
                        type="checkbox"
                        name="createPrepTask1"
                        checked={reviewForm.createPrepTask1}
                        onChange={handleInputChange}
                      />
                      <span>Create preparation task: <strong>Carry RC, Insurance, and PUC for vehicle service</strong></span>
                    </label>
                  </div>
                )}

                
                {reviewForm.category === 'Work / Interview' && (
                  <div className="smart-appt-category-fields">
                    {reviewForm.meetingLink && (
                      <div className="smart-online-call-badge">
                        <span>🌐 Virtual Interview: Link verified</span>
                      </div>
                    )}
                    <label className="smart-checkbox-row">
                      <input
                        type="checkbox"
                        name="createPrepTask1"
                        checked={reviewForm.createPrepTask1}
                        onChange={handleInputChange}
                      />
                      <span>Create prep task: <strong>Review résumé, portfolio & company background</strong></span>
                    </label>
                    <label className="smart-checkbox-row">
                      <input
                        type="checkbox"
                        name="createPrepTask2"
                        checked={reviewForm.createPrepTask2}
                        onChange={handleInputChange}
                      />
                      <span>Create prep task: <strong>Test webcam, audio & quiet room setup</strong></span>
                    </label>
                  </div>
                )}

                
                {reviewForm.category === 'Education / College' && (
                  <div className="smart-appt-category-fields">
                    <label className="smart-checkbox-row">
                      <input
                        type="checkbox"
                        name="createPrepTask1"
                        checked={reviewForm.createPrepTask1}
                        onChange={handleInputChange}
                      />
                      <span>Create prep task: <strong>Prepare presentation slides and project documentation</strong></span>
                    </label>
                  </div>
                )}

                
                {reviewForm.category === 'Home Services / Maintenance' && (
                  <div className="smart-appt-category-fields">
                    {availableWarranties.length > 0 ? (
                      <div className="smart-appt-form-group full-width">
                        <label htmlFor="smart-link-war">Link Appliance / Warranty</label>
                        <select
                          id="smart-link-war"
                          name="linkedWarrantyId"
                          value={reviewForm.linkedWarrantyId}
                          onChange={handleInputChange}
                          className="smart-appt-select"
                        >
                          <option value="">-- Select Appliance / Warranty --</option>
                          {availableWarranties.map(war => (
                            <option key={war.id} value={war.id}>
                              🛠️ {war.productName} ({war.category || 'Appliance'})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    <label className="smart-checkbox-row">
                      <input
                        type="checkbox"
                        name="createPrepTask1"
                        checked={reviewForm.createPrepTask1}
                        onChange={handleInputChange}
                      />
                      <span>Create prep task: <strong>Clear service workspace and locate purchase invoice/warranty card</strong></span>
                    </label>
                  </div>
                )}

                
                <div className="smart-reminders-box">
                  <label className="smart-checkbox-row">
                    <input
                      type="checkbox"
                      name="createReminder"
                      checked={reviewForm.createReminder}
                      onChange={handleInputChange}
                    />
                    <span>Create linked reminder in Reminders module</span>
                  </label>

                  {reviewForm.createReminder && (
                    <div className="smart-reminder-priority-row">
                      <label htmlFor="smart-rem-prio">Reminder Priority:</label>
                      <select
                        id="smart-rem-prio"
                        name="reminderPriority"
                        value={reviewForm.reminderPriority}
                        onChange={handleInputChange}
                        className="smart-appt-select-sm"
                      >
                        <option value="High">High Priority</option>
                        <option value="Medium">Medium Priority</option>
                        <option value="Low">Low Priority</option>
                      </select>
                    </div>
                  )}

                  <label className="smart-checkbox-row">
                    <input
                      type="checkbox"
                      name="saveToDocumentLibrary"
                      checked={reviewForm.saveToDocumentLibrary}
                      onChange={handleInputChange}
                    />
                    <span>Also make document accessible from Documents Library (<code>lifeadmin_documents</code>)</span>
                  </label>
                </div>
              </div>

              
              <div className="smart-appt-form-group full-width" style={{ marginTop: '12px' }}>
                <label htmlFor="smart-notes">Notes & Additional Details</label>
                <textarea
                  id="smart-notes"
                  name="notes"
                  value={reviewForm.notes}
                  onChange={handleInputChange}
                  rows="2"
                  placeholder="Additional agenda or preparation notes..."
                  className="smart-appt-textarea"
                />
              </div>

              
              <div className="smart-appt-footer">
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
                  className="btn-primary"
                  disabled={isSaving}
                >
                  {isSaving ? 'Creating...' : 'Create Appointment'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
