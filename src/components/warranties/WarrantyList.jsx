import WarrantyCard from './WarrantyCard.jsx';

export default function WarrantyList({
  warranties,
  onEdit,
  onDelete,
  onViewDetails,
  onViewAttachment,
  vehicles = []
}) {
  if (warranties.length === 0) {
    return (
      <div className="empty-tasks-card">
        <p>No warranties found. Click "+ Add Warranty" or "📷 Scan Warranty" to create one.</p>
      </div>
    );
  }

  return (
    <div className="items-grid">
      {warranties.map((warranty) => (
        <WarrantyCard
          key={warranty.id}
          warranty={warranty}
          onEdit={onEdit}
          onDelete={onDelete}
          onViewDetails={onViewDetails}
          onViewAttachment={onViewAttachment}
          vehicles={vehicles}
        />
      ))}
    </div>
  );
}
