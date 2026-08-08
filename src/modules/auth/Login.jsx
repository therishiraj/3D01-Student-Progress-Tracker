import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useNavigate } from 'react-router-dom';
import {
  Sun, Moon, MapPin, GraduationCap, ShieldCheck, Mail, Lock,
  User, Building2, BadgeAlert, ArrowRight, CheckCircle2
} from 'lucide-react';
import { getDepartments } from '../../services/hybridService';
import lpuLogoDark from '../../assets/lpu-logo-dark.svg';
import lpuLogoLight from '../../assets/lpu-logo-light.svg';
import naacLogo from '../../assets/naac-logo.svg';
import './Login.css';

export default function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [uidCode, setUidCode] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [school, setSchool] = useState('School of Computing and AI');
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, registerAccount, resetPassword } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const lpuLogo = theme === 'dark' ? lpuLogoLight : lpuLogoDark;

  useEffect(() => {
    if (mode === 'register') {
      getDepartments().then(setDepartments).catch(console.error);
    }
  }, [mode]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Invalid university email or password.');
    }
    setLoading(false);
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (!departmentId) {
      setError('Please select your department.');
      return;
    }

    setLoading(true);
    try {
      const dept = departments.find(d => d.id === departmentId);
      await registerAccount(email, password, name, designation, departmentId, dept?.name || '', 'mentor', uidCode, school);
      setSuccess('Registration submitted successfully! Account pending verification by HOD/Admin.');
      setMode('login');
    } catch (err) {
      setError(err.message || 'Failed to register account.');
    }
    setLoading(false);
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email) {
      setError('Please enter your university email address.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      setSuccess('Password reset link sent to your email address!');
    } catch (err) {
      setError(err.message || 'Failed to send password reset email.');
    }
    setLoading(false);
  }

  return (
    <div className="login-shell">
      {/* Top Navbar */}
      <header className="login-topbar">
        <div className="login-topbar-content">
          <div className="login-brand-group">
            <img src={lpuLogo} alt="Lovely Professional University" className="login-brand-logo" />
            <span className="brand-divider" />
            <img src={naacLogo} alt="NAAC A++ Accredited" className="naac-badge-logo" />
          </div>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            <span className="text-xs font-semibold">{theme === 'light' ? 'Dark' : 'Light'} Mode</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="login-main">
        {/* Left Hero Section */}
        <section className="login-intro">
          <div className="intro-badge">
            <GraduationCap size={14} className="text-amber-500 inline mr-1" />
            Official University Platform
          </div>
          <h1 className="intro-title">Lovely Professional University</h1>
          <p className="intro-subtitle">Student Progress Record System (SPRS)</p>
          <p className="intro-description">
            A single-window digital student record system for faculty mentors, HODs, and university leadership to track, guide, and manage student progress from admission to placement.
          </p>

          <div className="features-stack">
            <div className="feature-item">
              <div className="feature-icon"><MapPin size={22} /></div>
              <div>
                <strong>Single-Window Case Files</strong>
                <p>One permanent record per student capturing snapshot, interactions, placement, and timeline.</p>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon"><GraduationCap size={22} /></div>
              <div>
                <strong>Smart Integration Engine</strong>
                <p>Record once in a 30-second interaction, automatically updating all reports and dashboards.</p>
              </div>
            </div>

            <div className="feature-item">
              <div className="feature-icon"><ShieldCheck size={22} /></div>
              <div>
                <strong>Multi-Tenant Governance</strong>
                <p>University → School → Department → HOD → Mentor → Student Record architecture.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Authentication Panel */}
        <section className="login-panel">
          <div className="login-card">
            <header className="login-card-heading">
              <h2>Faculty & Management Portal</h2>
              <p>Sign in to access your student mentoring roster</p>
            </header>

            {/* Mode Switcher Tabs */}
            <div className="login-tabs">
              <button
                type="button"
                className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
                onClick={() => { setMode('login'); setError(''); setSuccess(''); }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`login-tab-btn ${mode === 'register' ? 'active' : ''}`}
                onClick={() => { setMode('register'); setError(''); setSuccess(''); }}
              >
                Faculty Register
              </button>
            </div>

            {error && (
              <div className="login-alert alert-error">
                <BadgeAlert size={16} />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="login-alert alert-success">
                <CheckCircle2 size={16} />
                <span>{success}</span>
              </div>
            )}

            {/* SIGN IN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="login-form">
                <div className="input-group">
                  <label className="input-label">University Email Address</label>
                  <div className="input-field-wrapper">
                    <Mail size={16} className="field-icon" />
                    <input
                      type="email"
                      className="input-field"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="mentor@lpu.in"
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Password</label>
                  <div className="input-field-wrapper">
                    <Lock size={16} className="field-icon" />
                    <input
                      type="password"
                      className="input-field"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </div>
                </div>

                <div className="form-options">
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() => { setMode('forgot'); setError(''); setSuccess(''); }}
                  >
                    Forgot Password?
                  </button>
                </div>

                <button type="submit" className="btn btn-lpu login-submit-btn" disabled={loading}>
                  {loading ? 'Authenticating...' : 'Sign In to SPRS'}
                  {!loading && <ArrowRight size={16} className="inline ml-1" />}
                </button>
              </form>
            )}

            {/* REGISTER FORM */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="login-form">
                <div className="input-group">
                  <label className="input-label">Full Name *</label>
                  <div className="input-field-wrapper">
                    <User size={16} className="field-icon" />
                    <input
                      type="text"
                      className="input-field"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Dr. Rajesh Sharma"
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">University UID / Employee ID *</label>
                  <input
                    type="text"
                    className="input-field font-mono"
                    value={uidCode}
                    onChange={e => setUidCode(e.target.value)}
                    placeholder="UID12345"
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">University Email *</label>
                  <div className="input-field-wrapper">
                    <Mail size={16} className="field-icon" />
                    <input
                      type="email"
                      className="input-field"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="rajesh.sharma@lpu.in"
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Password * (Min 6 chars)</label>
                  <div className="input-field-wrapper">
                    <Lock size={16} className="field-icon" />
                    <input
                      type="password"
                      className="input-field"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Department *</label>
                  <div className="input-field-wrapper">
                    <Building2 size={16} className="field-icon" />
                    <select
                      className="input-field select-field"
                      value={departmentId}
                      onChange={e => setDepartmentId(e.target.value)}
                      required
                    >
                      <option value="">Select Department...</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name} ({d.shortName || 'Dept'})</option>)}
                    </select>
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Designation</label>
                  <input
                    type="text"
                    className="input-field"
                    value={designation}
                    onChange={e => setDesignation(e.target.value)}
                    placeholder="Assistant Professor / Associate Professor"
                  />
                </div>

                <button type="submit" className="btn btn-lpu login-submit-btn" disabled={loading}>
                  {loading ? 'Submitting Registration...' : 'Register Account'}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="login-form">
                <div className="input-group">
                  <label className="input-label">University Email Address</label>
                  <div className="input-field-wrapper">
                    <Mail size={16} className="field-icon" />
                    <input
                      type="email"
                      className="input-field"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="mentor@lpu.in"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-lpu login-submit-btn" disabled={loading}>
                  {loading ? 'Sending Password Reset Link...' : 'Send Reset Link'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
