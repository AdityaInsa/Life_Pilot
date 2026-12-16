import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { updateTask } from '../../redux/tasksSlice.js';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import DocumentCard from '../../components/documents/DocumentCard.jsx';
import DocumentForm from '../../components/documents/DocumentForm.jsx';
import PdfUploadModal from '../../components/documents/PdfUploadModal.jsx';
import CentralDocUploadModal from '../../components/documents/CentralDocUploadModal.jsx';
import CentralDocPreviewModal from '../../components/documents/CentralDocPreviewModal.jsx';
import CentralDocDeleteModal from '../../components/documents/CentralDocDeleteModal.jsx';
import RecordDetailModal from '../../components/common/RecordDetailModal/RecordDetailModal.jsx';
import WarrantyList from '../../components/warranties/WarrantyList.jsx';
import WarrantyForm from '../../components/warranties/WarrantyForm.jsx';
import WarrantyScannerModal from '../../components/warranties/WarrantyScannerModal.jsx';
import WarrantyAttachmentModal from '../../components/warranties/WarrantyAttachmentModal.jsx';
import { getExpiryStatus } from '../../data/initialData.js';
import {
  getCurrentUser,
  getUserRecords,
  createUserRecord,
  updateUserRecord,
  deleteUserRecord,
  getActiveSessionId,
  isSameActiveSession
} from '../../services/api.js';
import {
  getAllCentralDocuments,
  DOCUMENT_CATEGORIES,
  CATEGORY_ICONS,
  safeDeleteCentralDocument
} from '../../utils/centralDocumentRegistry.js';
import './DocumentsWarranties.css';

const DOCS_PER_PAGE = 6;

export default function DocumentsWarranties({ onAddTask }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const reduxTasks = useSelector((state) => state.tasks.tasks);
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [documents, setDocuments] = useState([]);
  const [warranties, setWarranties] = useState([]);
  const [availableVehicles, setAvailableVehicles] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [bills, setBills] = useState([]);

  const [isLoading, setIsLoading] = useState(Boolean(currentUserId));
  const [loadError, setLoadError] = useState('');
  const [isSavingWarranty, setIsSavingWarranty] = useState(false);
  const [renewalTypeFilter, setRenewalTypeFilter] = useState('All');
  const [renewalStatusFilter, setRenewalStatusFilter] = useState('All');

  const loadCollections = useCallback(async (userId) => {
    const [docsData, warsData, vehsData, subsData, apptsData, billsData] = await Promise.all([
      getUserRecords('documents', userId),
      getUserRecords('warranties', userId),
      getUserRecords('vehicles', userId),
      getUserRecords('subscriptions', userId),
      getUserRecords('appointments', userId),
      getUserRecords('bills', userId)
    ]);
    return { docsData, warsData, vehsData, subsData, apptsData, billsData };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    loadCollections(currentUserId)
      .then(({ docsData, warsData, vehsData, subsData, apptsData, billsData }) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setDocuments(docsData);
        setWarranties(warsData);
        setAvailableVehicles(vehsData);
        setSubscriptions(subsData);
        setAppointments(apptsData);
        setBills(billsData);
        setLoadError('');
      })
      .catch((err) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setLoadError(err.message || 'Unable to load documents and warranties from JSON Server.');
      })
      .finally(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId, loadCollections]);

  const centralDocuments = useMemo(() => {
    return getAllCentralDocuments({
      documents,
      vehicles: availableVehicles,
      warranties,
      subscriptions,
      appointments,
      bills
    });
  }, [documents, availableVehicles, warranties, subscriptions, appointments, bills]);

  const [docSearchTerm, setDocSearchTerm] = useState('');
  const [docSelectedCategory, setDocSelectedCategory] = useState('All');
  const [docSelectedModule, setDocSelectedModule] = useState('All');
  const [docCurrentPage, setDocCurrentPage] = useState(1);

  const [showDocUploadModal, setShowDocUploadModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [showManualDocForm, setShowManualDocForm] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [previewModal, setPreviewModal] = useState({ isOpen: false, doc: null });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, doc: null });

  const [docFormData, setDocFormData] = useState({
    name: '',
    type: 'Identity',
    issueDate: '',
    expiryDate: '',
    notes: ''
  });
  const [docFormError, setDocFormError] = useState('');

  const [showWarrantyForm, setShowWarrantyForm] = useState(false);
  const [editingWarrantyId, setEditingWarrantyId] = useState(null);
  const [warrantyErrorMessage, setWarrantyErrorMessage] = useState('');
  const [warrantyActionNotice, setWarrantyActionNotice] = useState('');
  const [showWarrantyScannerModal, setShowWarrantyScannerModal] = useState(false);
  const [warrantyAttachmentModalState, setWarrantyAttachmentModalState] = useState({
    isOpen: false,
    attachment: null,
    productName: ''
  });

  const [warrantyFormData, setWarrantyFormData] = useState({
    productName: '',
    purchaseDate: '',
    warrantyExpiry: '',
    notes: ''
  });

  const [detailModal, setDetailModal] = useState({
    isOpen: false,
    record: null,
    recordType: 'document'
  });

  const refreshDocuments = useCallback(async () => {
    if (!currentUserId || isLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsLoading(true);
    setLoadError('');

    try {
      const { docsData, warsData, vehsData, subsData, apptsData, billsData } =
        await loadCollections(sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setDocuments(docsData);
      setWarranties(warsData);
      setAvailableVehicles(vehsData);
      setSubscriptions(subsData);
      setAppointments(apptsData);
      setBills(billsData);
      setLoadError('');
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setLoadError(err.message || 'Unable to load documents and warranties from JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsLoading(false);
      }
    }
  }, [currentUserId, isLoading, loadCollections]);

  const totalDocs = centralDocuments.length;
  const totalWarranties = warranties.length;

  const expiringDocs = centralDocuments.filter(
    (d) => d.expiryDate && getExpiryStatus(d.expiryDate) === 'Expiring Soon'
  ).length;

  const expiringWarranties = warranties.filter(
    (w) => w.warrantyExpiry && getExpiryStatus(w.warrantyExpiry) === 'Expiring Soon'
  ).length;

  const expiredDocs = centralDocuments.filter(
    (d) => d.expiryDate && getExpiryStatus(d.expiryDate) === 'Expired'
  ).length;

  const expiredWarranties = warranties.filter(
    (w) => w.warrantyExpiry && getExpiryStatus(w.warrantyExpiry) === 'Expired'
  ).length;

  const totalExpiringSoon = expiringDocs + expiringWarranties;
  const totalExpired = expiredDocs + expiredWarranties;

  const filteredDocuments = useMemo(() => {
    return centralDocuments.filter((doc) => {
      if (docSearchTerm.trim()) {
        const term = docSearchTerm.toLowerCase();
        const matchName = doc.name?.toLowerCase().includes(term);
        const matchCategory = doc.category?.toLowerCase().includes(term);
        const matchDocNum = doc.documentNumber?.toLowerCase().includes(term);
        const matchNotes = doc.notes?.toLowerCase().includes(term);
        const matchFilename = doc.fileAttachment?.name?.toLowerCase().includes(term);
        const matchSource = doc.sourceModule?.toLowerCase().includes(term);
        const matchLinked = doc.linkedRecords?.some(
          (r) => r.name?.toLowerCase().includes(term) || r.module?.toLowerCase().includes(term)
        );

        if (!matchName && !matchCategory && !matchDocNum && !matchNotes && !matchFilename && !matchSource && !matchLinked) {
          return false;
        }
      }

      if (docSelectedCategory !== 'All' && doc.category !== docSelectedCategory) {
        return false;
      }

      if (docSelectedModule !== 'All' && doc.sourceModule !== docSelectedModule) {
        return false;
      }

      return true;
    });
  }, [centralDocuments, docSearchTerm, docSelectedCategory, docSelectedModule]);

  const totalDocPages = Math.ceil(filteredDocuments.length / DOCS_PER_PAGE);
  const safeDocPage = totalDocPages > 0 ? Math.min(docCurrentPage, totalDocPages) : 1;
  const docStartIndex = (safeDocPage - 1) * DOCS_PER_PAGE;
  const paginatedDocuments = filteredDocuments.slice(docStartIndex, docStartIndex + DOCS_PER_PAGE);

  const hasActiveDocFilters =
    docSearchTerm.trim() !== '' || docSelectedCategory !== 'All' || docSelectedModule !== 'All';

  const handleClearDocFilters = () => {
    setDocSearchTerm('');
    setDocSelectedCategory('All');
    setDocSelectedModule('All');
    setDocCurrentPage(1);
  };

  const handleOpenDocPreview = (doc) => {
    setPreviewModal({ isOpen: true, doc });
  };

  const handleOpenDocDelete = (doc) => {
    setDeleteModal({ isOpen: true, doc });
  };

  const handleConfirmDocDelete = async (docId, detachFromLinked) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const result = await safeDeleteCentralDocument(docId, detachFromLinked, currentUserId, {
      documents,
      vehicles: availableVehicles,
      warranties,
      subscriptions,
      appointments,
      bills,
      tasks: reduxTasks
    });
    if (Array.isArray(result.updatedTasks)) {
      result.updatedTasks.forEach((t) => dispatch(updateTask(t)));
    }
    await refreshDocuments();
  };

  const handleSaveUploadedDoc = async (newDoc) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const savedDoc = await createUserRecord('documents', newDoc, currentUserId);
    setDocuments((prev) => [...prev, savedDoc]);
    return savedDoc;
  };

  const handleSavePdfDoc = async (newDoc) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }
    const savedDoc = await createUserRecord('documents', newDoc, currentUserId);
    setDocuments((prev) => [...prev, savedDoc]);
    return savedDoc;
  };

  const handleOpenManualDocAdd = () => {
    setEditingDoc(null);
    setDocFormData({ name: '', type: 'Identity', issueDate: '', expiryDate: '', notes: '' });
    setDocFormError('');
    setShowManualDocForm(true);
  };

  const handleOpenDocEdit = (doc) => {
    setEditingDoc(doc);
    setDocFormData({
      name: doc.name || '',
      type: doc.category || doc.type || 'Identity',
      issueDate: doc.issueDate || '',
      expiryDate: doc.expiryDate || '',
      notes: doc.notes || ''
    });
    setDocFormError('');
    setShowManualDocForm(true);
  };

  const handleManualDocSubmit = async (e) => {
    e.preventDefault();
    if (!docFormData.name.trim() || !docFormData.expiryDate) {
      setDocFormError('Document Name and Expiry Date are required!');
      return;
    }
    if (!currentUserId) {
      setDocFormError('Authentication required. Please log in again.');
      return;
    }

    setDocFormError('');
    try {
      if (editingDoc) {
        const target = documents.find((d) => String(d.id) === String(editingDoc.id));
        const updatedDoc = await updateUserRecord(
          'documents',
          editingDoc.id,
          { ...docFormData, category: docFormData.type },
          currentUserId,
          target
        );
        setDocuments((prev) =>
          prev.map((d) => (String(d.id) === String(editingDoc.id) ? updatedDoc : d))
        );
      } else {
        const newDoc = {
          id: `doc-${Date.now()}`,
          ...docFormData,
          category: docFormData.type,
          uploadDate: new Date().toISOString().split('T')[0],
          sourceModule: 'Documents'
        };
        const savedDoc = await createUserRecord('documents', newDoc, currentUserId);
        setDocuments((prev) => [...prev, savedDoc]);
      }

      setShowManualDocForm(false);
    } catch (err) {
      setDocFormError(err.message || 'Unable to save document to JSON Server.');
    }
  };

  const handleOpenDocDetails = (doc) => {
    setDetailModal({
      isOpen: true,
      record: doc.rawDoc || doc,
      recordType: 'document'
    });
  };

  const handleOpenWarrantyAdd = () => {
    setEditingWarrantyId(null);
    setWarrantyFormData({ productName: '', purchaseDate: '', warrantyExpiry: '', notes: '' });
    setWarrantyErrorMessage('');
    setShowWarrantyForm(true);
  };

  const handleOpenWarrantyEdit = (warranty) => {
    setEditingWarrantyId(warranty.id);
    setWarrantyFormData({
      productName: warranty.productName,
      purchaseDate: warranty.purchaseDate,
      warrantyExpiry: warranty.warrantyExpiry,
      notes: warranty.notes || ''
    });
    setWarrantyErrorMessage('');
    setShowWarrantyForm(true);
  };

  const handleDeleteWarranty = async (id) => {
    if (!currentUserId) return;
    const target = warranties.find((w) => String(w.id) === String(id));
    if (!target) return;

    try {
      await deleteUserRecord('warranties', id, currentUserId, target);
      setWarranties((prev) => prev.filter((w) => String(w.id) !== String(id)));
      setWarrantyActionNotice('Warranty record deleted.');
      setTimeout(() => setWarrantyActionNotice(''), 4000);
    } catch (err) {
      setWarrantyActionNotice(err.message || 'Unable to delete warranty record.');
    }
  };

  const handleWarrantySubmit = async (e) => {
    e.preventDefault();
    if (isSavingWarranty) return;

    if (
      !warrantyFormData.productName.trim() ||
      !warrantyFormData.purchaseDate.trim() ||
      !warrantyFormData.warrantyExpiry.trim()
    ) {
      setWarrantyErrorMessage(
        'Please fill in all required fields (Product Name, Purchase Date, Warranty Expiry).'
      );
      return;
    }

    if (!currentUserId) {
      setWarrantyErrorMessage('Authentication required. Please log in again.');
      return;
    }

    setIsSavingWarranty(true);
    setWarrantyErrorMessage('');

    try {
      if (editingWarrantyId) {
        const target = warranties.find((w) => String(w.id) === String(editingWarrantyId));
        const updatedWarranty = await updateUserRecord(
          'warranties',
          editingWarrantyId,
          warrantyFormData,
          currentUserId,
          target
        );
        setWarranties((prev) =>
          prev.map((w) => (String(w.id) === String(editingWarrantyId) ? updatedWarranty : w))
        );
        setWarrantyActionNotice(`Warranty for "${updatedWarranty.productName}" updated successfully.`);
      } else {
        const savedWarranty = await createUserRecord(
          'warranties',
          {
            id: Date.now(),
            ...warrantyFormData
          },
          currentUserId
        );
        setWarranties((prev) => [...prev, savedWarranty]);
        setWarrantyActionNotice(`Warranty for "${savedWarranty.productName}" added successfully.`);
      }

      setWarrantyFormData({ productName: '', purchaseDate: '', warrantyExpiry: '', notes: '' });
      setEditingWarrantyId(null);
      setWarrantyErrorMessage('');
      setShowWarrantyForm(false);
      setTimeout(() => setWarrantyActionNotice(''), 5000);
    } catch (err) {
      setWarrantyErrorMessage(err.message || 'Unable to save warranty to JSON Server.');
    } finally {
      setIsSavingWarranty(false);
    }
  };

  const handleConfirmScannedWarranty = async ({
    warrantyData,
    linkAction,
    targetWarrantyId,
    createReminder,
    reminderPriority
  }) => {
    if (!currentUserId) {
      throw new Error('Authentication required. Please log in again.');
    }

    let savedId;
    if (linkAction === 'existing' && targetWarrantyId) {
      const target = warranties.find((w) => String(w.id) === String(targetWarrantyId));
      const updatedWarranty = await updateUserRecord(
        'warranties',
        targetWarrantyId,
        warrantyData,
        currentUserId,
        target
      );
      savedId = updatedWarranty.id;
      setWarranties((prev) =>
        prev.map((w) => (String(w.id) === String(targetWarrantyId) ? updatedWarranty : w))
      );
    } else {
      const createdWarranty = await createUserRecord(
        'warranties',
        {
          id: Date.now(),
          ...warrantyData
        },
        currentUserId
      );
      savedId = createdWarranty.id;
      setWarranties((prev) => [createdWarranty, ...prev]);
    }

    let reminderFailed = false;
    if (createReminder && warrantyData.warrantyExpiry) {
      try {
        const newReminder = {
          id: `rem-war-${Date.now()}`,
          title: `Warranty Expiry: ${warrantyData.productName}`,
          date: warrantyData.warrantyExpiry,
          category: 'Warranties',
          priority: reminderPriority || 'Medium',
          completed: false,
          isSample: false,
          linkedModule: 'Warranties',
          linkedId: savedId
        };
        await createUserRecord('reminders', newReminder, currentUserId);
      } catch {
        reminderFailed = true;
      }
    }

    if (reminderFailed) {
      setWarrantyActionNotice(
        `Saved warranty "${warrantyData.productName}", but failed to create linked reminder on JSON Server.`
      );
    } else if (linkAction === 'existing' && targetWarrantyId) {
      setWarrantyActionNotice(`Updated existing warranty "${warrantyData.productName}" with document.`);
    } else {
      setWarrantyActionNotice(`Added warranty for "${warrantyData.productName}" from scanned document.`);
    }

    setTimeout(() => setWarrantyActionNotice(''), 5000);
  };

  const handleOpenWarrantyAttachment = (warranty) => {
    if (warranty && warranty.attachment) {
      setWarrantyAttachmentModalState({
        isOpen: true,
        attachment: warranty.attachment,
        productName: warranty.productName
      });
    }
  };

  const handleOpenWarrantyDetails = (warranty) => {
    setDetailModal({
      isOpen: true,
      record: warranty,
      recordType: 'warranty'
    });
  };

  const handleOpenRelatedRecord = (relatedRecord, relatedType) => {
    setDetailModal({
      isOpen: true,
      record: relatedRecord,
      recordType: relatedType
    });
  };

  return (
    <div className="page-container docs-warranties-page">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Documents & Warranties</h1>
          <p className="page-subtitle">
            Manage your official documents, personal files, and product warranty coverage in one unified dashboard.
          </p>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {loadError}</span>
          <button
            type="button"
            className="btn-secondary"
            onClick={refreshDocuments}
            disabled={isLoading}
            style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
          >
            {isLoading ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      )}

      <section className="stats-row">
        <StatCard label="Total Documents" number={totalDocs} />
        <StatCard label="Total Warranties" number={totalWarranties} />
        <StatCard label="Expiring Soon" number={totalExpiringSoon} />
        <StatCard label="Expired / Attention" number={totalExpired} />
      </section>

      <section className="unified-module-section">
        <div className="unified-section-header">
          <div className="section-title-group">
            <h2 className="section-title">Official & Identity Documents</h2>
            <p className="section-subtitle">
              Central unified storage for vehicle papers, academic records, IDs, and financial receipts.
            </p>
          </div>

          <div className="section-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowDocUploadModal(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              Upload Document
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowPdfModal(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              title="Auto-extract fields from text-based PDF, Word (.docx), Plain Text (.txt), or Markdown (.md)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              Auto-Extract Document
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={handleOpenManualDocAdd}
            >
              + Add Details Manually
            </button>
          </div>
        </div>

        <section className="doc-filter-bar">
          <div className="search-group">
            <svg
              className="search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              className="doc-search-input"
              placeholder="Search by filename, document title, or linked record..."
              value={docSearchTerm}
              onChange={(e) => {
                setDocSearchTerm(e.target.value);
                setDocCurrentPage(1);
              }}
            />
          </div>

          <div className="filters-row">
            <div className="filter-item">
              <label htmlFor="doc-filter-category">Category</label>
              <select
                id="doc-filter-category"
                value={docSelectedCategory}
                onChange={(e) => {
                  setDocSelectedCategory(e.target.value);
                  setDocCurrentPage(1);
                }}
              >
                <option value="All">📂 All Categories</option>
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_ICONS[cat]} {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-item">
              <label htmlFor="doc-filter-module">Source Module</label>
              <select
                id="doc-filter-module"
                value={docSelectedModule}
                onChange={(e) => {
                  setDocSelectedModule(e.target.value);
                  setDocCurrentPage(1);
                }}
              >
                <option value="All">🌐 All Sources</option>
                <option value="Documents">📁 Documents Vault</option>
                <option value="Appointments">🩺 Appointments</option>
                <option value="Vehicles">🚗 Vehicles</option>
                <option value="Warranties">🛡️ Warranties</option>
                <option value="Subscriptions">🔁 Subscriptions</option>
                <option value="Bills">💳 Bills</option>
              </select>
            </div>

            {hasActiveDocFilters && (
              <button
                type="button"
                className="btn-reset-filters"
                onClick={handleClearDocFilters}
              >
                Reset Filters
              </button>
            )}
          </div>
        </section>

        {showManualDocForm && (
          <DocumentForm
            editingId={editingDoc ? editingDoc.id : null}
            formData={docFormData}
            errorMessage={docFormError}
            onChange={(e) => setDocFormData({ ...docFormData, [e.target.name]: e.target.value })}
            onSubmit={handleManualDocSubmit}
            onCancel={() => setShowManualDocForm(false)}
          />
        )}

        {isLoading && documents.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">📑</span>
            <h3 className="empty-docs-title">Loading documents...</h3>
            <p className="empty-docs-subtitle">Fetching your documents from JSON Server.</p>
          </div>
        ) : loadError && documents.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">⚠️</span>
            <h3 className="empty-docs-title">Unable to load documents</h3>
            <p className="empty-docs-subtitle">
              JSON Server could not be reached. Please start the server and click Retry.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={refreshDocuments}
              disabled={isLoading}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="empty-docs-card">
            <span className="empty-docs-icon">📑</span>
            <h3 className="empty-docs-title">No documents found</h3>
            <p className="empty-docs-subtitle">
              {hasActiveDocFilters
                ? 'No documents match your current filter criteria. Try resetting your filters.'
                : 'Your document library is empty. Upload your first document or receipt.'}
            </p>
          </div>
        ) : (
          <>
            <div className="items-grid">
              {paginatedDocuments.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  vehicles={availableVehicles}
                  onEdit={handleOpenDocEdit}
                  onDelete={handleOpenDocDelete}
                  onViewDetails={handleOpenDocDetails}
                  onPreview={handleOpenDocPreview}
                />
              ))}
            </div>

            {filteredDocuments.length > DOCS_PER_PAGE && (
              <nav className="docs-pagination" aria-label="Documents pagination">
                <span className="docs-pagination-info">
                  Page {safeDocPage} of {totalDocPages} ({filteredDocuments.length} documents)
                </span>
                <div className="docs-pagination-controls">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setDocCurrentPage(safeDocPage - 1)}
                    disabled={safeDocPage <= 1}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setDocCurrentPage(safeDocPage + 1)}
                    disabled={safeDocPage >= totalDocPages}
                  >
                    Next →
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      <section className="unified-module-section">
        <div className="unified-section-header">
          <div className="section-title-group">
            <h2 className="section-title">Product Warranties & Guarantees</h2>
            <p className="section-subtitle">
              Track purchase dates, manufacturer warranties, extended protection, and invoices.
            </p>
          </div>

          <div className="section-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowWarrantyScannerModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 600
              }}
            >
              <span>📷</span>
              <span>Upload Warranty Document</span>
            </button>

            <button className="btn-primary" onClick={handleOpenWarrantyAdd}>
              + Add Warranty
            </button>
          </div>
        </div>

        {warrantyActionNotice && (
          <div className="warranty-notice-banner">
            <span>✓ {warrantyActionNotice}</span>
            <button
              type="button"
              onClick={() => setWarrantyActionNotice('')}
              className="warranty-notice-close"
            >
              ✕
            </button>
          </div>
        )}

        {showWarrantyForm && (
          <WarrantyForm
            editingId={editingWarrantyId}
            formData={warrantyFormData}
            errorMessage={warrantyErrorMessage}
            onChange={(e) =>
              setWarrantyFormData({ ...warrantyFormData, [e.target.name]: e.target.value })
            }
            onSubmit={handleWarrantySubmit}
            onCancel={() => {
              setShowWarrantyForm(false);
              setEditingWarrantyId(null);
              setWarrantyFormData({ productName: '', purchaseDate: '', warrantyExpiry: '', notes: '' });
            }}
          />
        )}

        {isLoading ? (
          <div className="empty-tasks-card">
            <p>Loading warranties from JSON Server...</p>
          </div>
        ) : (
          <WarrantyList
            warranties={warranties}
            vehicles={availableVehicles}
            onEdit={handleOpenWarrantyEdit}
            onDelete={handleDeleteWarranty}
            onViewDetails={handleOpenWarrantyDetails}
            onViewAttachment={handleOpenWarrantyAttachment}
          />
        )}
      </section>

      {(() => {
        const now = new Date();
        const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const msPerDay = 1000 * 60 * 60 * 24;

        const getLocalDiffDays = (dateStr) => {
          if (!dateStr || typeof dateStr !== 'string') return null;
          const parts = dateStr.split('-');
          if (parts.length !== 3) return null;
          const year = Number(parts[0]);
          const month = Number(parts[1]);
          const day = Number(parts[2]);
          if (!year || !month || !day) return null;
          const target = new Date(year, month - 1, day);
          if (Number.isNaN(target.getTime())) return null;
          return Math.round((target - todayLocal) / msPerDay);
        };

        const getExpiryClassification = (diffDays) => {
          if (diffDays < 0) {
            return { statusLabel: 'Expired', bucket: 'expired', badgeClass: 'renewal-badge-expired' };
          }
          if (diffDays <= 7) {
            return { statusLabel: 'Expiring Soon', bucket: 'expiring_7', badgeClass: 'renewal-badge-soon' };
          }
          if (diffDays <= 30) {
            return { statusLabel: 'Expiring Soon', bucket: 'expiring_30', badgeClass: 'renewal-badge-soon' };
          }
          return { statusLabel: 'Valid', bucket: 'valid', badgeClass: 'renewal-badge-valid' };
        };

        const renewalRecords = [];

        documents.forEach((doc) => {
          const diffDays = getLocalDiffDays(doc.expiryDate);
          if (diffDays === null) return;
          const info = getExpiryClassification(diffDays);
          renewalRecords.push({
            key: `doc-${doc.id}`,
            name: doc.name || 'Untitled Document',
            recordType: 'Documents',
            expiryDate: doc.expiryDate,
            diffDays,
            ...info,
            onOpen: () => handleOpenDocDetails(doc)
          });
        });

        warranties.forEach((w) => {
          const diffDays = getLocalDiffDays(w.warrantyExpiry);
          if (diffDays === null) return;
          const info = getExpiryClassification(diffDays);
          renewalRecords.push({
            key: `war-${w.id}`,
            name: w.productName || 'Product Warranty',
            recordType: 'Warranties',
            expiryDate: w.warrantyExpiry,
            diffDays,
            ...info,
            onOpen: () => handleOpenWarrantyDetails(w)
          });
        });

        availableVehicles.forEach((v) => {
          const vehName = v.name || v.registrationNumber || 'Vehicle';
          const insDiff = getLocalDiffDays(v.insuranceExpiry);
          if (insDiff !== null) {
            const insInfo = getExpiryClassification(insDiff);
            renewalRecords.push({
              key: `veh-ins-${v.id}`,
              name: `${vehName} Insurance`,
              recordType: 'Vehicle Insurance',
              expiryDate: v.insuranceExpiry,
              diffDays: insDiff,
              ...insInfo,
              onOpen: () => handleOpenRelatedRecord(v, 'vehicle')
            });
          }
          const pucDiff = getLocalDiffDays(v.pucExpiry);
          if (pucDiff !== null) {
            const pucInfo = getExpiryClassification(pucDiff);
            renewalRecords.push({
              key: `veh-puc-${v.id}`,
              name: `${vehName} PUC`,
              recordType: 'PUC',
              expiryDate: v.pucExpiry,
              diffDays: pucDiff,
              ...pucInfo,
              onOpen: () => handleOpenRelatedRecord(v, 'vehicle')
            });
          }
        });

        renewalRecords.sort((a, b) => a.diffDays - b.diffDays);

        const expiredCount = renewalRecords.filter((r) => r.bucket === 'expired').length;
        const expiring7Count = renewalRecords.filter((r) => r.bucket === 'expiring_7').length;
        const expiring30Count = renewalRecords.filter((r) => r.bucket === 'expiring_30').length;
        const validCount = renewalRecords.filter((r) => r.bucket === 'valid').length;

        const filteredRenewals = renewalRecords.filter((r) => {
          const matchesType = renewalTypeFilter === 'All' || r.recordType === renewalTypeFilter;
          const matchesStatus = renewalStatusFilter === 'All' || r.bucket === renewalStatusFilter;
          return matchesType && matchesStatus;
        });

        const formatDaysText = (diffDays) => {
          if (diffDays < 0) {
            const overdue = Math.abs(diffDays);
            return `${overdue} day${overdue === 1 ? '' : 's'} overdue`;
          }
          if (diffDays === 0) return 'Expires today';
          return `${diffDays} day${diffDays === 1 ? '' : 's'} left`;
        };

        return (
          <section className="unified-module-section renewal-tracker-section">
            <div className="unified-section-header">
              <div className="section-title-group">
                <h2 className="section-title">Expiry & Renewal Tracker</h2>
                <p className="section-subtitle">
                  Track upcoming renewals across documents, warranties, vehicle insurance, and PUC certificates.
                </p>
              </div>
            </div>

            <div className="renewal-summary-grid">
              <div className="renewal-summary-card renewal-summary-expired">
                <span className="renewal-summary-label">Expired</span>
                <strong className="renewal-summary-value">{expiredCount}</strong>
              </div>
              <div className="renewal-summary-card renewal-summary-soon7">
                <span className="renewal-summary-label">Expiring Within 7 Days</span>
                <strong className="renewal-summary-value">{expiring7Count}</strong>
              </div>
              <div className="renewal-summary-card renewal-summary-soon30">
                <span className="renewal-summary-label">Expiring in 8–30 Days</span>
                <strong className="renewal-summary-value">{expiring30Count}</strong>
              </div>
              <div className="renewal-summary-card renewal-summary-valid">
                <span className="renewal-summary-label">Valid</span>
                <strong className="renewal-summary-value">{validCount}</strong>
              </div>
            </div>

            <div className="filters-row renewal-filters-row">
              <div className="filter-item">
                <label htmlFor="renewal-filter-type">Record Type</label>
                <select
                  id="renewal-filter-type"
                  value={renewalTypeFilter}
                  onChange={(e) => setRenewalTypeFilter(e.target.value)}
                >
                  <option value="All">All Record Types</option>
                  <option value="Documents">Documents</option>
                  <option value="Warranties">Warranties</option>
                  <option value="Vehicle Insurance">Vehicle Insurance</option>
                  <option value="PUC">PUC</option>
                </select>
              </div>

              <div className="filter-item">
                <label htmlFor="renewal-filter-status">Expiry Status</label>
                <select
                  id="renewal-filter-status"
                  value={renewalStatusFilter}
                  onChange={(e) => setRenewalStatusFilter(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  <option value="expired">Expired</option>
                  <option value="expiring_7">Expiring Within 7 Days</option>
                  <option value="expiring_30">Expiring in 8–30 Days</option>
                  <option value="valid">Valid</option>
                </select>
              </div>

              {(renewalTypeFilter !== 'All' || renewalStatusFilter !== 'All') && (
                <button
                  type="button"
                  className="btn-reset-filters"
                  onClick={() => {
                    setRenewalTypeFilter('All');
                    setRenewalStatusFilter('All');
                  }}
                >
                  Reset Tracker Filters
                </button>
              )}
            </div>

            {filteredRenewals.length === 0 ? (
              <div className="empty-docs-card">
                <p>No expiry-based records match the selected filters.</p>
              </div>
            ) : (
              <div className="renewal-list">
                {filteredRenewals.map((item) => (
                  <div key={item.key} className="renewal-row">
                    <div className="renewal-row-main">
                      <span className="renewal-row-name">{item.name}</span>
                      <span className="renewal-row-type">{item.recordType}</span>
                    </div>
                    <div className="renewal-row-meta">
                      <span className="renewal-row-date">Expiry: {item.expiryDate}</span>
                      <span className="renewal-row-days">{formatDaysText(item.diffDays)}</span>
                      <span className={`renewal-badge ${item.badgeClass}`}>{item.statusLabel}</span>
                      <button
                        type="button"
                        className="btn-secondary renewal-view-btn"
                        onClick={item.onOpen}
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      <CentralDocUploadModal
        isOpen={showDocUploadModal}
        onClose={() => {
          setShowDocUploadModal(false);
          refreshDocuments();
        }}
        onSaveDocument={handleSaveUploadedDoc}
        collections={{
          vehicles: availableVehicles,
          warranties,
          subscriptions,
          appointments,
          bills
        }}
      />

      <CentralDocPreviewModal
        isOpen={previewModal.isOpen}
        doc={previewModal.doc}
        onClose={() => setPreviewModal({ isOpen: false, doc: null })}
      />

      <CentralDocDeleteModal
        isOpen={deleteModal.isOpen}
        doc={deleteModal.doc}
        onClose={() => setDeleteModal({ isOpen: false, doc: null })}
        onConfirmDelete={handleConfirmDocDelete}
      />

      <PdfUploadModal
        isOpen={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        onSaveDocument={handleSavePdfDoc}
        onAddTask={onAddTask}
        autoTriggerPicker={true}
      />

      <WarrantyScannerModal
        isOpen={showWarrantyScannerModal}
        onClose={() => setShowWarrantyScannerModal(false)}
        existingWarranties={warranties}
        availableVehicles={availableVehicles}
        onConfirmWarranty={handleConfirmScannedWarranty}
      />

      <WarrantyAttachmentModal
        isOpen={warrantyAttachmentModalState.isOpen}
        onClose={() =>
          setWarrantyAttachmentModalState({ isOpen: false, attachment: null, productName: '' })
        }
        attachment={warrantyAttachmentModalState.attachment}
        productName={warrantyAttachmentModalState.productName}
      />

      <RecordDetailModal
        isOpen={detailModal.isOpen}
        record={detailModal.record}
        recordType={detailModal.recordType}
        onClose={() => setDetailModal({ isOpen: false, record: null, recordType: 'document' })}
        onNavigate={(page) => navigate('/' + page)}
        onOpenRelatedRecord={handleOpenRelatedRecord}
      />
    </div>
  );
}
