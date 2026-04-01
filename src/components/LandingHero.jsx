import React from 'react';
import GlobeScene from './GlobeScene.jsx';

/* ─── Error boundary so a Globe crash doesn't kill the page ─── */
class GlobeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          width: '100%', height: '100%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '1rem',
        }}>
          <div style={{ fontSize: '3rem' }}>🌐</div>
          <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.85rem', fontFamily: 'monospace' }}>
            WebGL unavailable
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ─── Stars ─── */
const STARS = Array.from({ length: 120 }, (_, i) => ({
  id: i,
  left: (Math.random() * 100).toFixed(2),
  top:  (Math.random() * 100).toFixed(2),
  size: (Math.random() * 2 + 0.5).toFixed(2),
  opacity: (Math.random() * 0.5 + 0.2).toFixed(2),
  dur:  (Math.random() * 3 + 2).toFixed(1),
}));

function StarField() {
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {STARS.map(s => (
        <div
          key={s.id}
          style={{
            position: 'absolute',
            left: `${s.left}%`, top: `${s.top}%`,
            width: `${s.size}px`, height: `${s.size}px`,
            borderRadius: '50%', background: '#fff',
            opacity: s.opacity,
            animation: `twinkle ${s.dur}s ease-in-out infinite alternate`,
          }}
        />
      ))}
    </div>
  );
}

const STATS = [
  { value: '24+',    label: 'Airports' },
  { value: '1,200+', label: 'Flights / Day' },
  { value: 'GNN',    label: 'AI Engine' },
  { value: '< 2s',   label: 'Refresh' },
];

export default class LandingHero extends React.Component {
  constructor(props) {
    super(props);
    this.state = { leaving: false };
    this.handleEnter = this.handleEnter.bind(this);
  }

  handleEnter() {
    this.setState({ leaving: true });
    setTimeout(() => this.props.onEnter('dashboard'), 700);
  }

  render() {
    const { leaving } = this.state;

    return (
      <div style={{
        position: 'fixed', inset: 0,
        background: 'radial-gradient(ellipse at 60% 50%, #0d1a2e 0%, #050b14 60%, #000 100%)',
        display: 'flex', alignItems: 'center',
        zIndex: 9999, overflow: 'hidden',
        opacity: leaving ? 0 : 1,
        transition: 'opacity 0.7s ease',
      }}>
        <style>{`
          @keyframes twinkle {
            from { opacity: 0.15; transform: scale(0.8); }
            to   { opacity: 0.9;  transform: scale(1.2); }
          }
          @keyframes fadeUp {
            from { opacity: 0; transform: translateY(24px); }
            to   { opacity: 1; transform: translateY(0); }
          }
          @keyframes glowPulse {
            0%,100% { box-shadow: 0 0 20px rgba(240,192,64,.4),0 0 60px rgba(240,192,64,.1); }
            50%      { box-shadow: 0 0 40px rgba(240,192,64,.7),0 0 100px rgba(240,192,64,.2); }
          }
          @keyframes scanLine {
            0%   { transform: translateY(-100%); }
            100% { transform: translateY(600%); }
          }
          .fg-cta:hover {
            transform: translateY(-2px) scale(1.04) !important;
            box-shadow: 0 0 50px rgba(240,192,64,.8),0 0 120px rgba(240,192,64,.3) !important;
          }
          .fg-cta:active { transform: scale(0.97) !important; }
          .fg-fade1 { animation: fadeUp 0.65s 0.05s ease both; }
          .fg-fade2 { animation: fadeUp 0.65s 0.15s ease both; }
          .fg-fade3 { animation: fadeUp 0.65s 0.25s ease both; }
          .fg-fade4 { animation: fadeUp 0.65s 0.35s ease both; }
          .fg-fade5 { animation: fadeUp 0.65s 0.45s ease both; }
        `}</style>

        <StarField />

        {/* ── Left: branding ── */}
        <div style={{ flex: '0 0 50%', padding: '0 4rem 0 5rem', position: 'relative', zIndex: 2 }}>

          {/* Live badge */}
          <div className="fg-fade1" style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            background: 'rgba(240,192,64,.12)', border: '1px solid rgba(240,192,64,.35)',
            borderRadius: '20px', padding: '0.3rem 1rem', marginBottom: '1.8rem',
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: '#22c55e', display: 'inline-block', boxShadow: '0 0 8px #22c55e',
            }} />
            <span style={{ color: '#f0c040', fontSize: '0.78rem', fontWeight: 600,
              letterSpacing: '0.05em', fontFamily: 'monospace' }}>
              LIVE · GNN ENGINE ACTIVE
            </span>
          </div>

          {/* Heading */}
          <h1 className="fg-fade2" style={{
            fontSize: 'clamp(2.4rem,4vw,3.6rem)', fontWeight: 800,
            lineHeight: 1.15, margin: '0 0 1.2rem 0', color: '#fff', letterSpacing: '-0.02em',
          }}>
            Flight<span style={{ color: '#f0c040' }}>Guard</span>
            <br />
            <span style={{ fontSize: '0.65em', fontWeight: 300, color: 'rgba(255,255,255,.6)', letterSpacing: '0.01em' }}>
              India's AI-Powered
            </span>
            <br />
            <span style={{
              background: 'linear-gradient(90deg,#f0c040,#22c55e)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>
              Delay Prediction
            </span>
          </h1>

          {/* Subtitle */}
          <p className="fg-fade3" style={{
            color: 'rgba(255,255,255,.55)', fontSize: '1rem', lineHeight: 1.7,
            marginBottom: '2.5rem', maxWidth: '420px',
          }}>
            Real-time Graph Neural Network predictions across the Indian aviation network.
            Monitor <strong style={{ color: 'rgba(255,255,255,.85)' }}>24+ airports</strong>, track
            live risk scores, and stay ahead of cascading delays.
          </p>

          {/* Stats */}
          <div className="fg-fade4" style={{
            display: 'flex', gap: '2rem', marginBottom: '2.5rem', flexWrap: 'wrap',
          }}>
            {STATS.map(s => (
              <div key={s.label} style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f0c040', fontFamily: 'monospace' }}>
                  {s.value}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,.4)',
                  letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button
            id="enter-dashboard-btn"
            className="fg-cta fg-fade5"
            onClick={this.handleEnter}
            style={{
              background: 'linear-gradient(135deg,#f0c040 0%,#e0a820 100%)',
              color: '#0d1520', border: 'none', borderRadius: '12px',
              padding: '1rem 2.2rem', fontSize: '1rem', fontWeight: 700,
              cursor: 'pointer', letterSpacing: '0.03em',
              transition: 'all 0.25s ease',
              animation: 'glowPulse 2.5s ease-in-out infinite',
              display: 'inline-flex', alignItems: 'center', gap: '0.6rem',
            }}
          >
            Enter Dashboard
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>

          {/* Scan line */}
          <div style={{
            position: 'absolute', left: 0, top: '10%',
            width: '2px', height: '60%',
            background: 'linear-gradient(to bottom,transparent,rgba(240,192,64,.5),transparent)',
            animation: 'scanLine 4s linear infinite',
          }} />
        </div>

        {/* ── Right: 3D Globe ── */}
        <div style={{ flex: '0 0 50%', height: '100vh', position: 'relative' }}>
          {/* Ambient glow */}
          <div style={{
            position: 'absolute', inset: '10%', borderRadius: '50%',
            background: 'radial-gradient(ellipse,rgba(59,130,246,.12) 0%,transparent 70%)',
            filter: 'blur(40px)', pointerEvents: 'none',
          }} />

          <GlobeErrorBoundary>
            <GlobeScene />
          </GlobeErrorBoundary>

          {/* Corner hint */}
          <div style={{
            position: 'absolute', bottom: '2rem', right: '2rem',
            color: 'rgba(255,255,255,.2)', fontSize: '0.65rem',
            fontFamily: 'monospace', letterSpacing: '0.08em', textTransform: 'uppercase',
          }}>
            Drag to explore · WebGL
          </div>
        </div>

        {/* Bottom fade */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: '80px',
          background: 'linear-gradient(to top,rgba(0,0,0,.5),transparent)',
          pointerEvents: 'none',
        }} />
      </div>
    );
  }
}
