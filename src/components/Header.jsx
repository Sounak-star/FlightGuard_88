import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'livetracker', label: '🛫 Live Tracker' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'alerts', label: 'Alerts' },
];

function Header({ currentPage, onNavigate }) {
    const { user, logout } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);

    const initial = user?.name?.charAt(0).toUpperCase() || '?';

    return (
        <header className="header">
            <div className="container">
                <div className="nav-content">
                    <div className="logo" onClick={() => onNavigate('dashboard')}>
                        <svg className="logo-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path
                                d="M21 16V14L13 9V3.5C13 2.67 12.33 2 11.5 2C10.67 2 10 2.67 10 3.5V9L2 14V16L10 13.5V19L8 20.5V22L11.5 21L15 22V20.5L13 19V13.5L21 16Z"
                                fill="currentColor"
                            />
                        </svg>
                        <h2>FlightGuard</h2>
                        <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                            background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)',
                            color: '#4ade80', fontSize: '0.6rem', fontWeight: 800,
                            padding: '3px 10px', borderRadius: '20px', letterSpacing: '0.08em',
                            textTransform: 'uppercase', marginLeft: '4px',
                        }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22c55e', animation: 'livePulse 2s infinite', display: 'inline-block' }} />
                            LIVE
                        </span>
                    </div>

                    <nav className="nav-links">
                        {NAV_ITEMS.map(item => (
                            <button
                                key={item.id}
                                id={item.id === 'alerts' ? 'tour-step-3' : undefined}
                                onClick={() => onNavigate(item.id)}
                                className={`nav-link${currentPage === item.id ? ' active' : ''}`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    {/* User Avatar / Sign In */}
                    <div style={{ position: 'relative', marginLeft: '1rem' }}>
                        {user ? (
                            <>
                                <button onClick={() => setMenuOpen(o => !o)} style={{
                                    width: '38px', height: '38px', borderRadius: '50%', border: 'none',
                                    background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                                    color: 'white', fontWeight: 800, fontSize: '0.95rem', cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    transition: 'transform 0.2s',
                                    boxShadow: '0 0 0 2px rgba(99,102,241,0.4)',
                                }}>
                                    {initial}
                                </button>
                                {menuOpen && (
                                    <div style={{
                                        position: 'absolute', top: 'calc(100% + 10px)', right: 0,
                                        background: 'white', borderRadius: '12px', minWidth: '200px',
                                        boxShadow: '0 10px 30px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0',
                                        zIndex: 1000, overflow: 'hidden',
                                    }}>
                                        <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9' }}>
                                            <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{user.name}</div>
                                            <div style={{ color: '#64748b', fontSize: '0.75rem' }}>{user.email}</div>
                                        </div>
                                        <button onClick={() => { onNavigate('profile'); setMenuOpen(false); }} style={{ width: '100%', padding: '10px 16px', border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', color: '#334155', fontSize: '0.875rem', fontWeight: 500 }}>
                                            👤 My Profile
                                        </button>
                                        <button onClick={() => { logout(); setMenuOpen(false); }} style={{ width: '100%', padding: '10px 16px', border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', color: '#ef4444', fontSize: '0.875rem', fontWeight: 600 }}>
                                            🚪 Sign Out
                                        </button>
                                    </div>
                                )}
                                {menuOpen && <div onClick={() => setMenuOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 999 }} />}
                            </>
                        ) : (
                            <button onClick={() => onNavigate('auth')} style={{
                                padding: '8px 16px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.15)',
                                background: 'rgba(59,130,246,0.15)', color: '#93c5fd', cursor: 'pointer',
                                fontWeight: 600, fontSize: '0.85rem',
                            }}>
                                Sign In
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}

export default Header;
