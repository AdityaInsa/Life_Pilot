import { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { DEFAULT_DEMO_CATEGORIES, ensureDemoCredentialsInitialized } from '../../utils/sampleData';
import { apiGet, apiPost, apiDelete, getUserRecords } from '../../services/api';
import './Auth.css';

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeUser = localStorage.getItem('lifepilot_current_user');
  if (activeUser) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
    setError('');
  };

  const validateEmail = (emailStr) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');
    setSuccess('');

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const { password, confirmPassword } = formData;

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('All fields are required. Please fill in every field.');
      return;
    }

    if (!validateEmail(trimmedEmail)) {
      setError('Please enter a valid email address (e.g. user@example.com).');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your password.');
      return;
    }

    ensureDemoCredentialsInitialized();

    let existingUsers = [];
    try {
      const storedUsers = localStorage.getItem('lifepilot_users');
      if (storedUsers) {
        const parsed = JSON.parse(storedUsers);
        if (Array.isArray(parsed)) {
          existingUsers = parsed;
        }
      }
    } catch {
      existingUsers = [];
    }

    const normalizedEmail = trimmedEmail.toLowerCase();
    const emailAlreadyRegistered = existingUsers.some(
      (u) => (u.email || '').trim().toLowerCase() === normalizedEmail
    );

    if (emailAlreadyRegistered) {
      setError('An account with this email already exists. Please log in instead.');
      return;
    }

    setIsSubmitting(true);
    const newUserId = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let userCreatedOnServer = false;

    try {
      const serverMatches = await apiGet(`/users?email=${encodeURIComponent(normalizedEmail)}`);
      if (Array.isArray(serverMatches) && serverMatches.length > 0) {
        setError('An account with this email already exists on the server. Please log in instead.');
        setIsSubmitting(false);
        return;
      }

      await apiPost('/users', {
        id: newUserId,
        name: trimmedName,
        email: normalizedEmail
      });
      userCreatedOnServer = true;

      const existingCategories = await getUserRecords('taskCategories', newUserId);
      const existingNames = new Set(
        existingCategories.map((c) => (c.name || '').trim().toLowerCase())
      );

      for (let i = 0; i < DEFAULT_DEMO_CATEGORIES.length; i += 1) {
        const catName = DEFAULT_DEMO_CATEGORIES[i];
        if (!existingNames.has(catName.toLowerCase())) {
          await apiPost('/taskCategories', {
            id: `cat-${newUserId}-${i + 1}`,
            name: catName,
            userId: newUserId
          });
          existingNames.add(catName.toLowerCase());
        }
      }

      const newUser = {
        id: newUserId,
        name: trimmedName,
        email: normalizedEmail,
        password
      };

      const updatedUsers = [...existingUsers, newUser];
      localStorage.setItem('lifepilot_users', JSON.stringify(updatedUsers));

      setSuccess('Account created successfully! Redirecting to login...');

      setTimeout(() => {
        navigate('/login');
      }, 1500);
    } catch (err) {
      if (userCreatedOnServer) {
        try {
          await apiDelete(`/users/${encodeURIComponent(newUserId)}`);
        } catch {
          void null;
        }
      }
      setError(
        err.message ||
          'Unable to initialize your account on JSON Server. Please make sure the server is running.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-brand-logo">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#242424"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="2" width="20" height="20" rx="6" />
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="9" x2="12" y2="12" />
            <line x1="12" y1="12" x2="15" y2="12" />
          </svg>
        </div>
        <h1 className="auth-brand-title">LifePilot</h1>
        <p className="auth-brand-subtitle">Your life, organized in one place.</p>
      </header>

      <div className="auth-card">
        <h2 className="auth-card-title">Create your account</h2>
        <p className="auth-card-desc">
          Sign up to begin organizing your daily tasks, documents, and personal affairs.
        </p>

        {error && (
          <div className="auth-alert-error" role="alert">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="auth-alert-success" role="status">
            <span>✓</span>
            <span>{success}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="auth-form"
          noValidate
          style={{ marginTop: error || success ? '14px' : '0' }}
        >
          <div className="form-group">
            <label htmlFor="reg-name">Full Name *</label>
            <input
              id="reg-name"
              type="text"
              name="name"
              placeholder="e.g. Alex Johnson"
              value={formData.name}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Email Address *</label>
            <input
              id="reg-email"
              type="email"
              name="email"
              placeholder="e.g. alex@example.com"
              value={formData.email}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-password">Password (6+ characters) *</label>
            <input
              id="reg-password"
              type="password"
              name="password"
              placeholder="Create a password"
              value={formData.password}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-confirm">Confirm Password *</label>
            <input
              id="reg-confirm"
              type="password"
              name="confirmPassword"
              placeholder="Re-enter your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>

          <button
            type="submit"
            className="auth-btn-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <div className="auth-footer-links">
          <div>
            Already have an account? <Link to="/login">Log in here</Link>
          </div>
          <Link to="/" className="auth-back-link">
            ← Return to Welcome Page
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Register;
