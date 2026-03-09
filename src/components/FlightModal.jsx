import React, { useEffect } from 'react';
import { formatTime } from '../utils/flightUtils.js';

function FlightModal({ flight, onClose }) {
    useEffect(() => {
        function handleKey(e) {
            if (e.key === 'Escape') onClose();
        }
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, [onClose]);

    if (!flight) return null;

    const riskColorVar =
        flight.riskLevel === 'low'
            ? 'var(--risk-low)'
            : flight.riskLevel === 'medium'
                ? 'var(--risk-medium)'
                : flight.riskLevel === 'high'
                    ? 'var(--risk-high)'
                    : 'var(--risk-critical)';

    return (
        <div className="modal active" id="flightModal">
            <div className="modal-backdrop" id="modalBackdrop" onClick={onClose}></div>
            <div className="modal-content">
                <button className="modal-close" id="modalClose" onClick={onClose}>
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path
                            d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12L19 6.41Z"
                            fill="currentColor"
                        />
                    </svg>
                </button>
                <div id="modalBody">
                    {/* Header Row */}
                    <h2 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span>{flight.flightNumber}</span>
                        <span className={`risk-badge ${flight.riskLevel}`}>{flight.riskLevel} Risk</span>
                    </h2>

                    {/* Route */}
                    <div style={{ background: '#f8f9fa', padding: '1rem', borderRadius: '8px', border: '1px solid #dee2e6', marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '0.75rem', color: '#666', textTransform: 'uppercase' }}>From</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{flight.origin.code}</div>
                                <div style={{ fontSize: '0.8rem', color: '#888' }}>{flight.origin.city}</div>
                            </div>
                            <div style={{ fontSize: '1.25rem', color: '#ccc' }}>→</div>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: '0.75rem', color: '#666', textTransform: 'uppercase' }}>To</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{flight.destination.code}</div>
                                <div style={{ fontSize: '0.8rem', color: '#888' }}>{flight.destination.city}</div>
                            </div>
                        </div>
                    </div>

                    {/* Flight Info */}
                    <h3 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Flight Information</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Airline</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.airline}</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Departure Time</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{formatTime(flight.departureTime)}</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Gate</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.gate}</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Terminal</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>T{flight.terminal}</div></div>
                    </div>

                    {/* Risk Score */}
                    <h3 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Delay Prediction Analysis</h3>
                    <div style={{ background: '#fff5f5', padding: '1rem', borderRadius: '4px', borderLeft: '4px solid var(--risk-critical)', marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.8rem', color: '#666' }}>Risk Score</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--risk-critical)', margin: '0.5rem 0' }}>{flight.riskScore}/100</div>
                        <div style={{ background: '#eee', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ width: `${flight.riskScore}%`, height: '100%', background: riskColorVar }}></div>
                        </div>
                    </div>

                    {/* Predicted Delay */}
                    {flight.predictedDelay > 0 && (
                        <div style={{ background: '#fffaf0', padding: '0.75rem', borderRadius: '4px', border: '1px solid #fbd38d', marginBottom: '1rem' }}>
                            <div style={{ fontSize: '0.8rem', color: '#666' }}>Predicted Delay</div>
                            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#c05621' }}>{flight.predictedDelay} minutes</div>
                        </div>
                    )}

                    {/* Factors */}
                    <h3 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Contributing Factors</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                        {flight.factors.map((factor, i) => (
                            <span key={i} style={{ padding: '4px 10px', background: '#edf2f7', border: '1px solid #cbd5e0', borderRadius: '4px', fontSize: '0.75rem', color: '#4a5568' }}>
                                {factor}
                            </span>
                        ))}
                    </div>

                    {/* Weather */}
                    <h3 style={{ marginBottom: '1rem', color: 'var(--text-primary)' }}>Weather Conditions</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Condition</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.weather.condition}</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Temperature</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.weather.temperature}°C</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Visibility</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.weather.visibility} mi</div></div>
                        <div><div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Wind Speed</div><div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{flight.weather.windSpeed} mph</div></div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default FlightModal;
