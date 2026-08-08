import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, LogOut, Menu, Moon, Settings, Sun, User, X } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { useTheme } from './contexts/ThemeContext';
import { SIDEBAR_ITEMS } from './config/constants';
import { getInitials } from './utils/helpers';
import NotificationBell from './components/NotificationBell';
import GlobalSearch from './components/GlobalSearch';
import lpuLogoDark from './assets/lpu-logo-dark.svg';
import lpuLogoLight from './assets/lpu-logo-light.svg';
import './Layout.css';

export default function Layout() {
  const { userProfile, logout, isHOS, isHOD, isAlsoMentor } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  const role = userProfile?.role;
  const visibleItems = SIDEBAR_ITEMS.filter(item => item.roles.includes(role));
  const roleTitle = isHOS ? 'Admin · Head of School' : isHOD ? (isAlsoMentor ? 'HOD + Senior Mentor' : 'Head of Department') : 'Faculty Mentor';
  const scopeLabel = userProfile?.departmentName || userProfile?.school || 'University-wide access';
  const logo = theme === 'dark' ? lpuLogoLight : lpuLogoDark;
  const userPhoto = userProfile?.photoURL || userProfile?.avatarUrl;

  useEffect(() => {
    function handleOutsideClick(event) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) setUserMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleLogout() {
    setUserMenuOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <div className="top-workspace-shell">
      <header className="workspace-header">
        <div className="workspace-utility-row">
          <Link to="/dashboard" className="workspace-logo" aria-label="SPRS dashboard">
            <img src={logo} alt="Lovely Professional University" />
            <span><strong>SPRS</strong><small>Student Progress Records</small></span>
          </Link>

          <div className="workspace-search"><GlobalSearch /></div>

          <div className="workspace-header-actions">
            <NotificationBell />
            <button type="button" className="btn btn-ghost btn-icon header-icon-button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
              {theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}
            </button>
            <div className="user-profile-menu" ref={userMenuRef}>
              <button type="button" className="header-account" aria-expanded={userMenuOpen} onClick={() => setUserMenuOpen(open => !open)}>
                {userPhoto ? (
                  <img src={userPhoto} className="avatar avatar-sm" alt={userProfile?.name || 'User Profile'} />
                ) : (
                  <span className="avatar avatar-sm">{getInitials(userProfile?.name)}</span>
                )}
                <span className="header-account-copy"><strong>{userProfile?.name}</strong><small>{roleTitle}</small></span>
                <ChevronDown size={14}/>
              </button>
              {userMenuOpen && <div className="user-dropdown">
                <div className="user-dropdown-header"><strong>{userProfile?.name}</strong><div className="text-xs text-muted">{userProfile?.email}</div></div>
                <div className="user-dropdown-body">
                  <Link to="/profile" className="dropdown-item" onClick={() => setUserMenuOpen(false)}><User size={16}/> My profile</Link>
                  {(isHOS || isHOD) && <Link to="/settings" className="dropdown-item" onClick={() => setUserMenuOpen(false)}><Settings size={16}/> Administration</Link>}
                  <div className="dropdown-divider"/>
                  <button type="button" className="dropdown-item text-danger" onClick={handleLogout}><LogOut size={16}/> Sign out</button>
                </div>
              </div>}
            </div>
            <button type="button" className="btn btn-ghost btn-icon header-menu-button" onClick={() => setMobileMenuOpen(open => !open)} aria-label="Toggle navigation">
              {mobileMenuOpen ? <X size={20}/> : <Menu size={20}/>}
            </button>
          </div>
        </div>

        <div className="workspace-navigation-row">
          <nav className="workspace-horizontal-nav" aria-label="Primary navigation">
            {visibleItems.map(item => <NavLink key={item.path} to={item.path} className={({ isActive }) => isActive ? 'active' : ''}>{item.icon}<span>{item.label}</span></NavLink>)}
          </nav>
          <div className="workspace-active-scope"><Building2 size={14}/><span>{scopeLabel}</span></div>
        </div>

        {mobileMenuOpen && <nav className="workspace-mobile-nav" aria-label="Mobile navigation">
          {visibleItems.map(item => <NavLink key={item.path} to={item.path} className={({ isActive }) => isActive ? 'active' : ''} onClick={() => setMobileMenuOpen(false)}>{item.icon}<span>{item.label}</span></NavLink>)}
          <div className="workspace-mobile-scope"><Building2 size={14}/><span>{scopeLabel}</span></div>
        </nav>}
      </header>

      <main className="workspace-page-content"><Outlet /></main>
    </div>
  );
}