import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import VehicleCard from '../../components/vehicles/VehicleCard.jsx';
import RecordDetailModal from '../../components/common/RecordDetailModal/RecordDetailModal.jsx';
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
import './Vehicles.css';

export default function Vehicles() {
  const { vehicleId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || null;

  const [vehicles, setVehicles] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(currentUserId));
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadVehiclesData = useCallback(async (userId) => {
    const [vehData, docData] = await Promise.all([
      getUserRecords('vehicles', userId),
      getUserRecords('documents', userId)
    ]);
    return { vehData, docData };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;

    let ignore = false;
    const sessionId = getActiveSessionId();
    loadVehiclesData(currentUserId)
      .then(({ vehData, docData }) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setVehicles(vehData);
        setDocuments(docData);
        setLoadedUserId(currentUserId);
        setLoadError('');
      })
      .catch((err) => {
        if (ignore || !isSameActiveSession(currentUserId, sessionId)) return;
        setLoadError(err.message || 'Unable to load vehicles from JSON Server.');
      })
      .finally(() => {
        if (!ignore && isSameActiveSession(currentUserId, sessionId)) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [currentUserId, loadVehiclesData]);

  const handleRetryVehicles = async () => {
    if (!currentUserId || isLoading) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsLoading(true);
    setLoadError('');

    try {
      const { vehData, docData } = await loadVehiclesData(sessionUserId);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setVehicles(vehData);
      setDocuments(docData);
      setLoadedUserId(sessionUserId);
      setLoadError('');
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setLoadError(err.message || 'Unable to load vehicles from JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsLoading(false);
      }
    }
  };

  const [detailModal, setDetailModal] = useState({ isOpen: false, record: null, recordType: 'vehicle' });

  const handleOpenDetails = (v) => {
    setDetailModal({ isOpen: true, record: v, recordType: 'vehicle' });
  };

  const handleOpenRelatedRecord = (relatedRecord, relatedType) => {
    setDetailModal({ isOpen: true, record: relatedRecord, recordType: relatedType });
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [editOverrides, setEditOverrides] = useState({});
  const [errorMessage, setErrorMessage] = useState('');

  const isWaitingForVehicles =
    Boolean(currentUserId) &&
    (isLoading || (loadedUserId !== currentUserId && !loadError));

  const editingVehicle = vehicleId
    ? vehicles.find(
        (v) =>
          String(v.id) === String(vehicleId) &&
          Boolean(currentUserId) &&
          v.userId === currentUserId
      ) || null
    : null;

  const showForm = isAddFormOpen || Boolean(editingVehicle);
  const routeVehicleError = location.state?.routeVehicleError || '';

  useEffect(() => {
    if (!vehicleId || isWaitingForVehicles || editingVehicle) {
      return;
    }

    navigate('/vehicles', {
      replace: true,
      state: loadError
        ? undefined
        : { routeVehicleError: 'The requested vehicle could not be found or is inaccessible.' }
    });
  }, [vehicleId, isWaitingForVehicles, editingVehicle, loadError, navigate]);

  const handleCloseForm = useCallback(() => {
    setIsAddFormOpen(false);
    setEditOverrides({});
    setErrorMessage('');
    if (vehicleId) {
      navigate('/vehicles');
    }
  }, [vehicleId, navigate]);

  useEffect(() => {
    if (!showForm) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseForm();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showForm, handleCloseForm]);

  const [formData, setFormData] = useState({
    name: '',
    vehicleNumber: '',
    type: 'Car',
    purchaseDate: '',
    serviceDate: '',
    insuranceExpiry: '',
    pucExpiry: ''
  });

  const activeFormData = editingVehicle
    ? {
        name: editingVehicle.name || '',
        vehicleNumber: editingVehicle.vehicleNumber || '',
        type: editingVehicle.type || 'Car',
        purchaseDate: editingVehicle.purchaseDate || '',
        serviceDate: editingVehicle.serviceDate || '',
        insuranceExpiry: editingVehicle.insuranceExpiry || '',
        pucExpiry: editingVehicle.pucExpiry || '',
        ...editOverrides
      }
    : formData;

  const totalVehicles = vehicles.length;
  const serviceDueCount = vehicles.filter(v => getExpiryStatus(v.serviceDate) === 'Expiring Soon' || getExpiryStatus(v.serviceDate) === 'Expired').length;
  const insuranceExpiringCount = vehicles.filter(v => getExpiryStatus(v.insuranceExpiry) === 'Expiring Soon' || getExpiryStatus(v.insuranceExpiry) === 'Expired').length;
  const pucExpiringCount = vehicles.filter(v => getExpiryStatus(v.pucExpiry) === 'Expiring Soon' || getExpiryStatus(v.pucExpiry) === 'Expired').length;

  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v =>
      v.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.vehicleNumber.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [vehicles, searchTerm]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (editingVehicle) {
      setEditOverrides((prev) => ({ ...prev, [name]: value }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleOpenAddForm = () => {
    setEditOverrides({});
    if (vehicleId) {
      navigate('/vehicles');
    }
    setFormData({ name: '', vehicleNumber: '', type: 'Car', purchaseDate: '', serviceDate: '', insuranceExpiry: '', pucExpiry: '' });
    setIsAddFormOpen(true);
    setErrorMessage('');
  };

  const handleEditClick = (v) => {
    if (!v || !v.id) return;
    setIsAddFormOpen(false);
    setEditOverrides({});
    setErrorMessage('');
    navigate(`/vehicles/${v.id}/edit`);
  };

  const handleDelete = async (id) => {
    if (!currentUserId) return;
    const target = vehicles.find((v) => String(v.id) === String(id));
    if (!target) return;
    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setActionError('');

    try {
      await deleteUserRecord('vehicles', id, sessionUserId, target);
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      if (String(editingVehicle?.id) === String(id)) {
        handleCloseForm();
      }
      setVehicles((prev) => prev.filter((v) => String(v.id) !== String(id)));
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setActionError(err.message || 'Unable to delete vehicle.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = activeFormData.name.trim();
    const trimmedNumber = activeFormData.vehicleNumber.trim();
    if (!trimmedName || !trimmedNumber) {
      setErrorMessage('Vehicle Name and Vehicle Number are required!');
      return;
    }

    const duplicate = vehicles.find(
      (v) =>
        String(v.id) !== String(editingVehicle?.id || '') &&
        (v.vehicleNumber || '').trim().toUpperCase() === trimmedNumber.toUpperCase()
    );
    if (duplicate) {
      setErrorMessage('A vehicle with this Vehicle Number already exists.');
      return;
    }

    if (!currentUserId) {
      setErrorMessage('Authentication required. Please log in again.');
      return;
    }

    const sessionUserId = currentUserId;
    const sessionId = getActiveSessionId();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      if (editingVehicle) {
        const { id: targetVehicleId, ...vehicleUpdates } = {
          id: editingVehicle.id,
          ...activeFormData,
          name: trimmedName,
          vehicleNumber: trimmedNumber
        };
        const updated = await updateUserRecord(
          'vehicles',
          targetVehicleId,
          vehicleUpdates,
          sessionUserId,
          editingVehicle
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setVehicles((prev) =>
          prev.map((v) => (String(v.id) === String(targetVehicleId) ? updated : v))
        );
      } else {
        const created = await createUserRecord(
          'vehicles',
          {
            id: Date.now(),
            ...activeFormData,
            name: trimmedName,
            vehicleNumber: trimmedNumber
          },
          sessionUserId
        );
        if (!isSameActiveSession(sessionUserId, sessionId)) return;
        setVehicles((prev) => [...prev, created]);
      }

      handleCloseForm();
      setFormData({
        name: '',
        vehicleNumber: '',
        type: 'Car',
        purchaseDate: '',
        serviceDate: '',
        insuranceExpiry: '',
        pucExpiry: ''
      });
    } catch (err) {
      if (!isSameActiveSession(sessionUserId, sessionId)) return;
      setErrorMessage(err.message || 'Unable to save vehicle to JSON Server.');
    } finally {
      if (isSameActiveSession(sessionUserId, sessionId)) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">Vehicles</h1>
          <p className="page-subtitle">Keep track of your vehicles and important dates.</p>
        </div>
        <button className="btn-primary" onClick={handleOpenAddForm}>
          + Add Vehicle
        </button>
      </header>

      <section className="stats-row">
        <StatCard label="Total Vehicles" number={totalVehicles} />
        <StatCard label="Service Due" number={serviceDueCount} />
        <StatCard label="Insurance Expiring" number={insuranceExpiringCount} />
        <StatCard label="PUC Expiring" number={pucExpiringCount} />
      </section>

      <section className="vehicles-filter-bar">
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
            className="vehicles-search-input"
            placeholder="Search vehicles by name or vehicle number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </section>

      {showForm && (
        <div
          className="modal-overlay"
          onClick={handleCloseForm}
          role="dialog"
          aria-modal="true"
          aria-labelledby="vehicle-modal-title"
        >
          <div
            className="modal-card vehicle-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title" id="vehicle-modal-title">
                {editingVehicle ? 'Edit Vehicle' : 'Add New Vehicle'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleCloseForm}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              {errorMessage && (
                <div
                  role="alert"
                  style={{
                    color: 'var(--color-error)',
                    backgroundColor: 'var(--color-error-bg)',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-btn)',
                    fontSize: '12px',
                    marginBottom: '14px',
                    fontWeight: 600
                  }}
                >
                  ⚠️ {errorMessage}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="vehicle-form-grid">
                  <div className="form-group vehicle-field-full">
                    <label htmlFor="vehicle-name">Vehicle Name *</label>
                    <input
                      id="vehicle-name"
                      type="text"
                      name="name"
                      value={activeFormData.name}
                      onChange={handleInputChange}
                      placeholder="e.g. Honda City"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-number">Vehicle Number *</label>
                    <input
                      id="vehicle-number"
                      type="text"
                      name="vehicleNumber"
                      value={activeFormData.vehicleNumber}
                      onChange={handleInputChange}
                      placeholder="e.g. KA01 AB 1234"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-type">Vehicle Type</label>
                    <select
                      id="vehicle-type"
                      name="type"
                      value={activeFormData.type}
                      onChange={handleInputChange}
                    >
                      <option value="Car">Car</option>
                      <option value="Bike">Bike / Scooter</option>
                      <option value="EV">Electric Vehicle</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-purchase-date">Purchase Date</label>
                    <input
                      id="vehicle-purchase-date"
                      type="date"
                      name="purchaseDate"
                      value={activeFormData.purchaseDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-service-date">Next Service Date</label>
                    <input
                      id="vehicle-service-date"
                      type="date"
                      name="serviceDate"
                      value={activeFormData.serviceDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-insurance-expiry">Insurance Expiry</label>
                    <input
                      id="vehicle-insurance-expiry"
                      type="date"
                      name="insuranceExpiry"
                      value={activeFormData.insuranceExpiry}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-puc-expiry">PUC Expiry</label>
                    <input
                      id="vehicle-puc-expiry"
                      type="date"
                      name="pucExpiry"
                      value={activeFormData.pucExpiry}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="vehicle-form-actions">
                  <button
                    type="button"
                    onClick={handleCloseForm}
                    className="btn-secondary"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Saving...' : editingVehicle ? 'Save Changes' : 'Add Vehicle'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {(loadError || actionError || routeVehicleError) && (
        <div
          role="alert"
          style={{
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-btn)',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>⚠️ {routeVehicleError || loadError || actionError}</span>
          {loadError && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleRetryVehicles}
              disabled={isLoading}
              style={{ flexShrink: 0, padding: '6px 12px', fontSize: '12px' }}
            >
              {isLoading ? 'Retrying...' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {(isLoading || isWaitingForVehicles) && vehicles.length === 0 ? (
        <div className="empty-tasks-card">
          <p>Loading vehicles from JSON Server...</p>
        </div>
      ) : loadError && vehicles.length === 0 ? (
        <div className="empty-tasks-card">
          <p>Unable to load vehicles from JSON Server. Please try again.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={handleRetryVehicles}
            disabled={isLoading}
          >
            {isLoading ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      ) : filteredVehicles.length === 0 ? (
        <div className="empty-tasks-card">
          <p>No vehicles found. Click "+ Add Vehicle" to register one.</p>
        </div>
      ) : (
        <div className="items-grid">
          {filteredVehicles.map(v => (
            <VehicleCard
              key={v.id}
              vehicle={v}
              documents={documents}
              onEdit={handleEditClick}
              onDelete={handleDelete}
              onViewDetails={handleOpenDetails}
            />
          ))}
        </div>
      )}

      <RecordDetailModal
        isOpen={detailModal.isOpen}
        record={detailModal.record}
        recordType={detailModal.recordType}
        onClose={() => setDetailModal({ isOpen: false, record: null, recordType: 'vehicle' })}
        onNavigate={(page) => navigate('/' + page)}
        onOpenRelatedRecord={handleOpenRelatedRecord}
      />
    </div>
  );
}
