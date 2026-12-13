import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { getExpiryStatus, INITIAL_DOCUMENTS } from '../../data/initialData.js';
import { getInitialWarranties } from '../../utils/sampleData.js';
import {
  getAllCentralDocuments,
  DOCUMENT_CATEGORIES,
  CATEGORY_ICONS,
  safeDeleteCentralDocument
} from '../../utils/centralDocumentRegistry.js';
import './DocumentsWarranties.css';

export default function DocumentsWarranties({ onAddTask }) {
  const navigate = useNavigate();

  const [centralDocuments, setCentralDocuments] = useState(() => {
    const saved = localStorage.getItem('lifeadmin_documents');
    if (saved === null) {
      try {
        localStorage.setItem('lifeadmin_documents', JSON.stringify(INITIAL_DOCUMENTS));
      } catch (error) {
        void error;
      }
    }
    return getAllCentralDocuments();
  });

  const [warranties, setWarranties] = useState(() => {
    const saved = localStorage.getItem('lifeadmin_warranties');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (error) {
        void error;
        return getInitialWarranties();
      }
    }
    return getInitialWarranties();
  });

  useEffect(() => {
    localStorage.setItem('lifeadmin_warranties', JSON.stringify(warranties));
  }, [warranties]);

  const [availableVehicles] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem('lifeadmin_vehicles') || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  });

  const [docSearchTerm, setDocSearchTerm] = useState('');
  const [docSelectedCategory, setDocSelectedCategory] = useState('All');
  const [docSelectedModule, setDocSelectedModule] = useState('All');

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

  const refreshDocuments = useCallback(() => {
    const allDocs = getAllCentralDocuments();
    setCentralDocuments(allDocs);
  }, []);

  useEffect(() => {
    const handleStorageChange = () => {
      refreshDocuments();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('lifeadmin_data_updated', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('lifeadmin_data_updated', handleStorageChange);
    };
  }, [refreshDocuments]);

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

  const hasActiveDocFilters =
    docSearchTerm.trim() !== '' || docSelectedCategory !== 'All' || docSelectedModule !== 'All';

  const handleClearDocFilters = () => {
    setDocSearchTerm('');
    setDocSelectedCategory('All');
    setDocSelectedModule('All');
  };

  const handleOpenDocPreview = (doc) => {
    setPreviewModal({ isOpen: true, doc });
  };

  const handleOpenDocDelete = (doc) => {
    setDeleteModal({ isOpen: true, doc });
  };

  const handleConfirmDocDelete = (docId, detachFromLinked) => {
    safeDeleteCentralDocument(docId, detachFromLinked);
    refreshDocuments();
    window.dispatchEvent(new Event('lifeadmin_data_updated'));
  };

  const handleSaveUploadedDoc = (newDoc) => {
    try {
      const stored = JSON.parse(localStorage.getItem('lifeadmin_documents') || '[]');
      const updated = [...stored, newDoc];
      localStorage.setItem('lifeadmin_documents', JSON.stringify(updated));
    } catch (e) {
      void e;
    }
    refreshDocuments();
    window.dispatchEvent(new Event('lifeadmin_data_updated'));
  };

  const handleSavePdfDoc = (newDoc) => {
    try {
      const stored = JSON.parse(localStorage.getItem('lifeadmin_documents') || '[]');
      const updated = [...stored, newDoc];
      localStorage.setItem('lifeadmin_documents', JSON.stringify(updated));
    } catch (e) {
      void e;
    }
    refreshDocuments();
    window.dispatchEvent(new Event('lifeadmin_data_updated'));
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

  const handleManualDocSubmit = (e) => {
    e.preventDefault();
    if (!docFormData.name.trim() || !docFormData.expiryDate) {
      setDocFormError('Document Name and Expiry Date are required!');
      return;
    }

    try {
      const stored = JSON.parse(localStorage.getItem('lifeadmin_documents') || '[]');
      let updated;
      if (editingDoc) {
        updated = stored.map((d) =>
          d.id === editingDoc.id ? { ...d, ...docFormData, category: docFormData.type } : d
        );
      } else {
        const newDoc = {
          id: `doc-${Date.now()}`,
          ...docFormData,
          category: docFormData.type,
          uploadDate: new Date().toISOString().split('T')[0],
          sourceModule: 'Documents'
        };
        updated = [...stored, newDoc];
      }
      localStorage.setItem('lifeadmin_documents', JSON.stringify(updated));
    } catch (e) {
      void e;
    }

    setShowManualDocForm(false);
    refreshDocuments();
    window.dispatchEvent(new Event('lifeadmin_data_updated'));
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

  const handleDeleteWarranty = (id) => {
    setWarranties((prev) => prev.filter((w) => w.id !== id));
    setWarrantyActionNotice('Warranty record deleted.');
    setTimeout(() => setWarrantyActionNotice(''), 4000);
  };

  const handleWarrantySubmit = (e) => {
    e.preventDefault();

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

    if (editingWarrantyId) {
      setWarranties((prev) =>
        prev.map((w) => (w.id === editingWarrantyId ? { ...w, ...warrantyFormData } : w))
      );
      setWarrantyActionNotice(`Warranty for "${warrantyFormData.productName}" updated successfully.`);
    } else {
      const newWarranty = {
        id: Date.now(),
        ...warrantyFormData
      };
      setWarranties((prev) => [...prev, newWarranty]);
      setWarrantyActionNotice(`Warranty for "${warrantyFormData.productName}" added successfully.`);
    }

    setWarrantyFormData({ productName: '', purchaseDate: '', warrantyExpiry: '', notes: '' });
    setEditingWarrantyId(null);
    setWarrantyErrorMessage('');
    setShowWarrantyForm(false);
    setTimeout(() => setWarrantyActionNotice(''), 5000);
  };

  const handleConfirmScannedWarranty = ({
    warrantyData,
    linkAction,
    targetWarrantyId,
    createReminder,
    reminderPriority
  }) => {
    let savedId;

    if (linkAction === 'existing' && targetWarrantyId) {
      savedId = targetWarrantyId;
      setWarranties((prev) =>
        prev.map((w) => {
          if (String(w.id) === String(targetWarrantyId)) {
            return {
              ...w,
              ...warrantyData,
              id: w.id
            };
          }
          return w;
        })
      );
      setWarrantyActionNotice(`Updated existing warranty "${warrantyData.productName}" with document.`);
    } else {
      savedId = Date.now();
      const newRecord = {
        id: savedId,
        ...warrantyData
      };
      setWarranties((prev) => [newRecord, ...prev]);
      setWarrantyActionNotice(`Added warranty for "${warrantyData.productName}" from scanned document.`);
    }

    if (createReminder && warrantyData.warrantyExpiry) {
      try {
        const storedReminders = JSON.parse(localStorage.getItem('lifeadmin_reminders') || '[]');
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
        localStorage.setItem(
          'lifeadmin_reminders',
          JSON.stringify([newReminder, ...storedReminders])
        );
      } catch (remErr) {
        void remErr;
      }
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
              onChange={(e) => setDocSearchTerm(e.target.value)}
            />
          </div>

          <div className="filters-row">
            <div className="filter-item">
              <label htmlFor="doc-filter-category">Category</label>
              <select
                id="doc-filter-category"
                value={docSelectedCategory}
                onChange={(e) => setDocSelectedCategory(e.target.value)}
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
                onChange={(e) => setDocSelectedModule(e.target.value)}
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

        {filteredDocuments.length === 0 ? (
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
          <div className="items-grid">
            {filteredDocuments.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onEdit={handleOpenDocEdit}
                onDelete={handleOpenDocDelete}
                onViewDetails={handleOpenDocDetails}
                onPreview={handleOpenDocPreview}
              />
            ))}
          </div>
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

        <WarrantyList
          warranties={warranties}
          onEdit={handleOpenWarrantyEdit}
          onDelete={handleDeleteWarranty}
          onViewDetails={handleOpenWarrantyDetails}
          onViewAttachment={handleOpenWarrantyAttachment}
        />
      </section>

      <CentralDocUploadModal
        isOpen={showDocUploadModal}
        onClose={() => setShowDocUploadModal(false)}
        onSaveDocument={handleSaveUploadedDoc}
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
