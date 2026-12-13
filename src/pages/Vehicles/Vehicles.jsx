import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import StatCard from '../../components/common/StatCard/StatCard.jsx';
import VehicleCard from '../../components/vehicles/VehicleCard.jsx';
import RecordDetailModal from '../../components/common/RecordDetailModal/RecordDetailModal.jsx';
import { getExpiryStatus, INITIAL_VEHICLES } from '../../data/initialData.js';
import './Vehicles.css';

export default function Vehicles() {
  const [vehicles, setVehicles] = useState(() => {
    const saved = localStorage.getItem('lifeadmin_vehicles');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return INITIAL_VEHICLES;
      }
    }
    return INITIAL_VEHICLES;
  });

  useEffect(() => {
    localStorage.setItem('lifeadmin_vehicles', JSON.stringify(vehicles));
  }, [vehicles]);

  const navigate = useNavigate();
  const [detailModal, setDetailModal] = useState({ isOpen: false, record: null, recordType: 'vehicle' });

  const handleOpenDetails = (v) => {
    setDetailModal({ isOpen: true, record: v, recordType: 'vehicle' });
  };

  const handleOpenRelatedRecord = (relatedRecord, relatedType) => {
    setDetailModal({ isOpen: true, record: relatedRecord, recordType: relatedType });
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!showForm) return;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowForm(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showForm]);

  const [formData, setFormData] = useState({
    name: '',
    vehicleNumber: '',
    type: 'Car',
    purchaseDate: '',
    serviceDate: '',
    insuranceExpiry: '',
    pucExpiry: ''
  });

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
    setFormData({ ...formData, [name]: value });
  };

  const handleOpenAddForm = () => {
    setEditingId(null);
    setFormData({ name: '', vehicleNumber: '', type: 'Car', purchaseDate: '', serviceDate: '', insuranceExpiry: '', pucExpiry: '' });
    setShowForm(true);
    setErrorMessage('');
  };

  const handleEditClick = (v) => {
    setEditingId(v.id);
    setFormData({
      name: v.name,
      vehicleNumber: v.vehicleNumber,
      type: v.type,
      purchaseDate: v.purchaseDate,
      serviceDate: v.serviceDate,
      insuranceExpiry: v.insuranceExpiry,
      pucExpiry: v.pucExpiry
    });
    setShowForm(true);
    setErrorMessage('');
  };

  const handleDelete = (id) => {
    setVehicles(vehicles.filter(v => v.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.vehicleNumber.trim()) {
      setErrorMessage('Vehicle Name and Vehicle Number are required!');
      return;
    }

    if (editingId) {
      setVehicles(vehicles.map(v =>
        v.id === editingId ? { ...v, ...formData } : v
      ));
    } else {
      const newVehicle = {
        id: Date.now(),
        ...formData
      };
      setVehicles([...vehicles, newVehicle]);
    }

    setShowForm(false);
    setFormData({ name: '', vehicleNumber: '', type: 'Car', purchaseDate: '', serviceDate: '', insuranceExpiry: '', pucExpiry: '' });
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
          onClick={() => setShowForm(false)}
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
                {editingId ? 'Edit Vehicle' : 'Add New Vehicle'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowForm(false)}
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
                      value={formData.name}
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
                      value={formData.vehicleNumber}
                      onChange={handleInputChange}
                      placeholder="e.g. KA01 AB 1234"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-type">Vehicle Type</label>
                    <select
                      id="vehicle-type"
                      name="type"
                      value={formData.type}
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
                      value={formData.purchaseDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-service-date">Next Service Date</label>
                    <input
                      id="vehicle-service-date"
                      type="date"
                      name="serviceDate"
                      value={formData.serviceDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-insurance-expiry">Insurance Expiry</label>
                    <input
                      id="vehicle-insurance-expiry"
                      type="date"
                      name="insuranceExpiry"
                      value={formData.insuranceExpiry}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="vehicle-puc-expiry">PUC Expiry</label>
                    <input
                      id="vehicle-puc-expiry"
                      type="date"
                      name="pucExpiry"
                      value={formData.pucExpiry}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="vehicle-form-actions">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                  >
                    {editingId ? 'Save Changes' : 'Add Vehicle'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {filteredVehicles.length === 0 ? (
        <div className="empty-tasks-card">
          <p>No vehicles found. Click "+ Add Vehicle" to register one.</p>
        </div>
      ) : (
        <div className="items-grid">
          {filteredVehicles.map(v => (
            <VehicleCard
              key={v.id}
              vehicle={v}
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
