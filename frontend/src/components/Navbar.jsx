import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useTheme } from '../contexts/ThemeContext.jsx';
import api from '../services/api.js';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { toggleTheme, isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated) {
      loadNotifications();
    }
  }, [isAuthenticated, location.pathname]);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
    setProfileDropdownOpen(false);
  }, [location.pathname]);

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
      }
    } catch {
      // silent fail
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {
      // silent catch
    }
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'SUPER_ADMIN': return '/admin';
      case 'MATCH_MASTER': return '/match-master';
      case 'SCORE_MASTER': return '/score-master';
      case 'TEAM_LEADER': return '/team';
      case 'PLAYER':
      default: return '/dashboard';
    }
  };

  const getDashboardLabel = () => {
    if (!user) return 'Dashboard';
    switch (user.role) {
      case 'SUPER_ADMIN': return 'Admin Panel';
      case 'MATCH_MASTER': return 'Match Desk';
      case 'SCORE_MASTER': return 'Score Desk';
      case 'TEAM_LEADER': return 'My Squad';
      default: return 'My Bookings';
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface-container-lowest/90 backdrop-blur-xl border-b border-outline-variant/30 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.45)]">
      <div className="h-20 w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin flex items-center justify-between gap-space-md">

        {/* Brand */}
        <div className="flex items-center gap-space-md shrink-0">
          <Link to="/" className="flex items-center gap-space-sm group">
            <div className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline-variant/40 flex items-center justify-center p-1.5 shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" className="w-full h-full">
                <rect width="40" height="40" rx="8" fill="#181818" />
                <path d="M12 10 L28 10 L22 20 L28 30 L12 30 L18 20 Z" fill="#F97316" />
                <circle cx="20" cy="20" r="3" fill="#FFFFFF" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-headline-sm text-headline-sm text-on-surface tracking-wider leading-none uppercase font-bold group-hover:text-primary transition-colors">
                SCRIMS
              </span>
              <span className="font-label-caption text-label-caption text-primary tracking-widest uppercase mt-0.5">
                Esports Arena
              </span>
            </div>
          </Link>

          {user && (
            <>
              <div className="h-6 w-px bg-outline-variant/30 hidden lg:block"></div>
              <button
                onClick={() => navigate(getDashboardPath())}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low border border-primary/40 hover:border-primary text-on-surface transition-all text-left shadow-sm cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[16px] text-primary">
                  {user.role === 'SUPER_ADMIN' ? 'admin_panel_settings' : 'sports_esports'}
                </span>
                <span className="font-label-badge text-label-badge text-on-surface uppercase font-semibold">
                  {user.role.replace('_', ' ')}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Center Navigation Links */}
        <nav className="hidden xl:flex items-center gap-space-md shrink-0">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className={`font-body-sm text-body-sm uppercase tracking-wider transition-colors ${location.pathname === '/' ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Home
          </Link>
          <Link
            to="/tournaments"
            onClick={() => {
              document.getElementById('tournaments-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`font-body-sm text-body-sm uppercase tracking-wider transition-colors ${location.pathname === '/tournaments' ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Tournaments
          </Link>
          <Link
            to="/room"
            className={`font-body-sm text-body-sm uppercase tracking-wider transition-colors flex items-center gap-1.5 ${location.pathname.startsWith('/room') || location.pathname.startsWith('/leaderboard') ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Live Arena & Standings
          </Link>
          {isAuthenticated && (
            <>
              <Link
                to="/team"
                className={`font-body-sm text-body-sm uppercase tracking-wider transition-colors ${location.pathname === '/team' ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                My Squad
              </Link>
              <Link
                to={getDashboardPath()}
                className="px-3 py-1.5 rounded-lg bg-primary-container/15 text-primary font-label-badge text-label-badge uppercase font-bold tracking-wider hover:bg-primary-container hover:text-on-primary transition-all"
              >
                {getDashboardLabel()}
              </Link>
            </>
          )}
        </nav>

        {/* Right Controls: Theme Toggle, Notifications, Profile, Mobile Menu */}
        <div className="flex items-center gap-space-sm shrink-0">

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="p-2 rounded-full bg-surface-container-low border border-outline-variant/40 hover:border-primary/50 text-on-surface-variant hover:text-primary transition-all flex items-center justify-center cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {/* Notifications Bell */}
          {isAuthenticated && (
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setProfileDropdownOpen(false);
                  setNotificationsOpen(!notificationsOpen);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-full bg-surface-container-low border border-outline-variant/40 hover:border-primary/50 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-surface-container border border-outline-variant/40 shadow-2xl p-space-md z-50 flex flex-col gap-space-sm">
                  <div className="flex items-center justify-between pb-space-2xs border-b border-outline-variant/20">
                    <span className="font-headline-sm text-headline-sm text-on-surface uppercase font-bold">
                      Notifications ({unreadCount})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-primary text-[11px] font-label-badge uppercase hover:underline cursor-pointer"
                      >
                        Mark All Read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto flex flex-col gap-2">
                    {notifications.length === 0 ? (
                      <p className="text-body-sm text-on-surface-variant py-4 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map(n => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-lg text-left transition-colors flex flex-col gap-0.5 ${n.is_read ? 'bg-surface-container-low opacity-75' : 'bg-surface-container-high border-l-2 border-primary'}`}
                        >
                          <span className="font-headline-sm text-body-sm text-on-surface font-semibold">{n.title}</span>
                          <span className="text-body-sm text-on-surface-variant">{n.message}</span>
                          <span className="text-[10px] text-outline mt-1 font-label-caption">
                            {new Date(n.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Profile Capsule / Login CTA */}
          {isAuthenticated ? (
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => {
                  setNotificationsOpen(false);
                  setProfileDropdownOpen(!profileDropdownOpen);
                }}
                className="flex items-center gap-space-sm pl-space-xs pr-space-sm py-1 rounded-full bg-surface-container-low border border-outline-variant/40 hover:border-primary/60 transition-all cursor-pointer"
                type="button"
              >
                <img
                  alt="Profile"
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-primary/40"
                  src={user.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                />
                <div className="hidden sm:flex flex-col text-left">
                  <span className="font-label-numeric text-label-numeric text-on-surface leading-tight font-semibold">
                    {user.username}
                  </span>
                  <span className="font-label-caption text-label-caption text-primary leading-none uppercase">
                    {user.role.replace('_', ' ')}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-surface-container border border-outline-variant/40 shadow-2xl p-2 z-50 flex flex-col gap-1">
                  <div className="px-3 py-2 border-b border-outline-variant/20 mb-1">
                    <span className="font-headline-sm text-body-sm text-on-surface font-bold block truncate">{user.full_name}</span>
                    <span className="text-body-sm text-on-surface-variant truncate block">{user.email}</span>
                    <span className="text-primary text-[10px] font-label-badge uppercase block mt-1">
                      Role: {user.role.replace('_', ' ')} {user.staff_code ? `(${user.staff_code})` : ''}
                    </span>
                    {user.mobile_number ? (
                      <span className="text-emerald-400 text-[11px] font-mono block mt-0.5">
                        {user.mobile_number}
                      </span>
                    ) : (
                      <Link
                        to="/profile"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="text-amber-400 text-[11px] font-semibold hover:underline block mt-0.5"
                      >
                        + Add Mobile Number
                      </Link>
                    )}
                  </div>

                  {/* Go to Profile Tab */}
                  <Link
                    to="/profile"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-container-high text-body-sm text-on-surface transition-colors font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary">person</span>
                    <span>Go to Profile</span>
                  </Link>

                  {/* Dashboard Tab */}
                  <Link
                    to={getDashboardPath()}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-container-high text-body-sm text-on-surface transition-colors font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary">dashboard</span>
                    <span>{getDashboardLabel()}</span>
                  </Link>

                  {/* My Bookings (useful even for team leaders/admins) */}
                  {user.role !== 'PLAYER' && (
                    <Link
                      to="/dashboard"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-container-high text-body-sm text-on-surface transition-colors font-medium"
                    >
                      <span className="material-symbols-outlined text-[18px] text-emerald-400">confirmation_number</span>
                      <span>My Bookings</span>
                    </Link>
                  )}

                  {/* My Squad Tab */}
                  <Link
                    to="/team"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-container-high text-body-sm text-on-surface transition-colors font-medium"
                  >
                    <span className="material-symbols-outlined text-[18px] text-amber-400">groups</span>
                    <span>My Squad</span>
                  </Link>

                  <div className="my-1 border-t border-outline-variant/20" />

                  {/* Sign Out Tab */}
                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                      navigate('/login');
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-error-container/30 text-body-sm text-error transition-colors w-full text-left font-medium cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary-container text-on-primary font-headline-sm text-body-sm font-semibold transition-all shadow-md active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">login</span>
              <span>Sign In</span>
            </Link>
          )}

          {/* Mobile Menu Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2 rounded-lg bg-surface-container-low border border-outline-variant/40 text-on-surface-variant hover:text-on-surface cursor-pointer"
            aria-label="Toggle Navigation"
          >
            <span className="material-symbols-outlined text-[22px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-surface-container-lowest border-b border-outline-variant/30 px-margin-mobile py-space-md flex flex-col gap-space-sm">
          <Link
            to="/"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3 py-2 rounded-lg hover:bg-surface-container text-on-surface font-headline-sm text-headline-sm uppercase"
          >
            Home
          </Link>
          <Link
            to="/tournaments"
            onClick={() => {
              setMobileMenuOpen(false);
              setTimeout(() => {
                document.getElementById('tournaments-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            className="px-3 py-2 rounded-lg hover:bg-surface-container text-on-surface font-headline-sm text-headline-sm uppercase"
          >
            Tournaments
          </Link>
          <Link
            to="/room"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 rounded-lg hover:bg-surface-container text-primary font-headline-sm text-headline-sm uppercase flex items-center justify-between"
          >
            <span>Live Arena & Standings</span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-label-badge">LIVE</span>
          </Link>
          {isAuthenticated && (
            <>
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-surface-container text-primary font-headline-sm text-headline-sm uppercase flex items-center justify-between"
              >
                <span>Go to Profile</span>
                <span className="material-symbols-outlined text-[18px]">person</span>
              </Link>
              <Link
                to="/team"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-surface-container text-on-surface font-headline-sm text-headline-sm uppercase"
              >
                My Squad
              </Link>
              <Link
                to={getDashboardPath()}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg bg-primary-container text-on-primary font-headline-sm text-headline-sm uppercase"
              >
                {getDashboardLabel()}
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
