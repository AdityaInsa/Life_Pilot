function ToastContainer({ toasts, onDismiss }) {
  if (!Array.isArray(toasts) || toasts.length === 0) {
    return null;
  }

  return (
    <aside
      className="tasks-toast-container"
      aria-label="Task notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        let icon = '✓';

        if (toast.type === 'error' || toast.type === 'warning') {
          icon = '⚠️';
        } else if (toast.type === 'info') {
          icon = 'ℹ️';
        }

        return (
          <div
            key={toast.id}
            className={`tasks-toast tasks-toast-${toast.type || 'info'}`}
            role="status"
          >
            <div className="tasks-toast-content">
              <span className="tasks-toast-icon" aria-hidden="true">
                {icon}
              </span>

              <p className="tasks-toast-message">{toast.message}</p>
            </div>

            <div className="tasks-toast-actions">
              {toast.action && (
                <button
                  type="button"
                  className="tasks-toast-undo-btn"
                  onClick={() => toast.action.onClick()}
                >
                  {toast.action.label || 'Undo'}
                </button>
              )}

              <button
                type="button"
                className="tasks-toast-dismiss-btn"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          </div>
        );
      })}
    </aside>
  );
}

export default ToastContainer;