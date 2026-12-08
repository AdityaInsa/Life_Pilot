import { Link } from 'react-router-dom';
import './NotFound.css';

function NotFound() {
  return (
    <div className="notfound-page">
      <header className="page-header">
        <div className="header-title-group">
          <h1 className="page-title">404</h1>
          <p className="page-subtitle">Page not found.</p>
        </div>
      </header>

      <div className="notfound-content">
        <p>The page you're looking for doesn't exist or hasn't been implemented yet.</p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to="/dashboard" className="notfound-link">
            Return to Dashboard
          </Link>
          <Link to="/" className="btn-secondary" style={{ padding: '9px 18px', fontSize: '12.5px' }}>
            Go to Welcome Page
          </Link>
        </div>
      </div>
    </div>
  );
}

export default NotFound;
