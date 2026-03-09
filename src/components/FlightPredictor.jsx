import React, { useState, useEffect, useRef } from 'react';
import { loadFlightSchedule, findFlight, operatesOnDay } from '../utils/csvParser.js';
import { fetchWeather } from '../utils/weatherApi.js';
import { predictFlight, generateTimeSeriesForecast } from '../utils/predictionEngine.js';
import HolidayCalendar from './HolidayCalendar.jsx';

const AIRLINES = [
    'GoAir', 'Air India', 'IndiGo', 'SpiceJet', 'Vistara',
    'Alliance Air', 'Star Air', 'Akasa',
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function RiskGauge({ score, color }) {
    // Clamp score and prevent it from being exactly 0 so the SVG path renders properly
    const clampedScore = Math.max(0.01, Math.min(100, score || 0));
    // Calculate radians mapping [0, 100] to Pi -> 0 radians (180 to 0 degrees)
    const rad = Math.PI * (1 - (clampedScore / 100));
    const x = 60 + 50 * Math.cos(rad);
    const y = 60 - 50 * Math.sin(rad);

    return (
        <svg viewBox="0 0 120 70" width="200" height="120">
            {/* Background arc */}
            <path d="M 10 60 A 50 50 0 0 1 110 60" fill="none" stroke="#1e293b" strokeWidth="10" strokeLinecap="round" />
            {/* Colored progress arc */}
            <path
                d={`M 10 60 A 50 50 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`}
                fill="none"
                stroke={color}
                strokeWidth="10"
                strokeLinecap="round"
            />
            {/* Score text */}
            <text x="60" y="55" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold">{Math.round(score)}</text>
            <text x="60" y="68" textAnchor="middle" fill="#94a3b8" fontSize="8">RISK SCORE</text>
        </svg>
    );
}

function BreakdownBar({ label, value, max, color }) {
    const pct = Math.min(100, (value / max) * 100);
    return (
        <div style={{ marginBottom: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ color: '#94a3b8', fontSize: '13px' }}>{label}</span>
                <span style={{ color: 'white', fontSize: '13px', fontWeight: 600 }}>{value}/{max}</span>
            </div>
            <div style={{ background: '#1e293b', borderRadius: '4px', height: '6px' }}>
                <div style={{
                    width: `${pct}%`, height: '6px', borderRadius: '4px',
                    background: color, transition: 'width 0.6s ease'
                }} />
            </div>
        </div>
    );
}

export default function FlightPredictor({ onPrediction }) {
    const [schedule, setSchedule] = useState([]);
    const [scheduleLoaded, setScheduleLoaded] = useState(false);

    const [airline, setAirline] = useState('GoAir');
    const [customAirline, setCustomAirline] = useState('');
    const [flightNumber, setFlightNumber] = useState('');
    const [date, setDate] = useState(() => {
        const d = new Date();
        return d.toISOString().split('T')[0];
    });

    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [showCalendar, setShowCalendar] = useState(false);

    // Load CSV on mount
    useEffect(() => {
        loadFlightSchedule().then(data => {
            setSchedule(data);
            setScheduleLoaded(true);
        });
    }, []);

    async function handlePredict(e) {
        e.preventDefault();
        setError('');
        setResult(null);
        setLoading(true);

        try {
            const selectedAirline = airline === '__custom__' ? customAirline : airline;
            if (!flightNumber.trim()) throw new Error('Please enter a flight number.');
            if (!selectedAirline.trim()) throw new Error('Please enter an airline name.');

            // 1. Find flight in schedule
            const matches = findFlight(schedule, selectedAirline, flightNumber.trim());
            if (matches.length === 0) {
                throw new Error(`Flight ${selectedAirline} ${flightNumber} not found in schedule. Try a different airline or number.`);
            }

            // 2. Check if it operates on the selected day
            const dateObj = new Date(date);
            const dayName = DAYS[dateObj.getDay()];
            const operatingMatch = matches.find(m => operatesOnDay(m, dayName));

            const flightRow = operatingMatch || matches[0];
            const doesOperate = !!operatingMatch;

            // 3. Fetch real weather for departure city
            const weatherData = await fetchWeather(flightRow.origin);

            // 4. Run prediction
            const month = dateObj.getMonth() + 1;
            const prediction = predictFlight({
                flight: flightRow,
                weatherData,
                month,
                dayName: doesOperate ? dayName : DAYS[dateObj.getDay()],
            });

            const timeSeries = generateTimeSeriesForecast(flightRow, dateObj);

            const predResult = {
                flight: flightRow,
                prediction,
                timeSeries,
                weather: weatherData,
                dayName,
                doesOperate,
                date: dateObj.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
            };
            setResult(predResult);

            // Log to user history if callback provided
            if (onPrediction) {
                onPrediction({
                    airline: selectedAirline,
                    flightNumber: flightNumber.trim(),
                    origin: flightRow.origin,
                    destination: flightRow.destination,
                    riskLevel: prediction.riskLevel,
                    estimatedDelay: prediction.estimatedDelay,
                });
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <section style={{ padding: '48px 0', fontFamily: "'Inter', sans-serif" }}>
            <div className="container">
                <div style={{
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    borderRadius: '16px',
                    padding: '36px',
                    border: '1px solid rgba(255,255,255,0.06)',
                    boxShadow: '0 20px 50px -12px rgba(0,0,0,0.2)',
                    position: 'relative',
                    overflow: 'hidden',
                }}>
                    {/* Decorative gradient orb */}
                    <div style={{
                        position: 'absolute', top: '-60px', right: '-60px',
                        width: '200px', height: '200px', borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%)',
                        pointerEvents: 'none',
                    }} />
                    {/* Header */}
                    <div style={{ textAlign: 'center', marginBottom: '32px', position: 'relative' }}>
                        <h2 style={{ color: 'white', fontSize: '26px', fontWeight: 800, marginBottom: '8px', letterSpacing: '-0.03em' }}>
                            Flight Risk Analysis
                        </h2>
                        <p style={{ color: '#94a3b8', fontSize: '14px', fontWeight: 400 }}>
                            Assess flight delay probability based on historical data and weather
                        </p>
                    </div>

                    {/* Form */}
                    <form onSubmit={handlePredict}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: '16px', marginBottom: '24px' }}>

                            {/* Airline */}
                            <div>
                                <label style={{ color: '#94a3b8', fontSize: '11px', display: 'block', marginBottom: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                    AIRLINE
                                </label>
                                <select
                                    id="tour-step-1"
                                    value={airline}
                                    onChange={e => setAirline(e.target.value)}
                                    style={inputStyle}
                                >
                                    {AIRLINES.map(a => <option key={a} value={a} style={{ background: '#0f172a', color: 'white' }}>{a}</option>)}
                                    <option value="__custom__" style={{ background: '#0f172a', color: 'white' }}>Other (type below)</option>
                                </select>
                                {airline === '__custom__' && (
                                    <input
                                        type="text"
                                        placeholder="Enter airline name"
                                        value={customAirline}
                                        onChange={e => setCustomAirline(e.target.value)}
                                        style={{ ...inputStyle, marginTop: '8px' }}
                                    />
                                )}
                            </div>

                            {/* Flight Number */}
                            <div>
                                <label style={{ color: '#94a3b8', fontSize: '11px', display: 'block', marginBottom: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                    FLIGHT NUMBER
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. 572"
                                    value={flightNumber}
                                    onChange={e => setFlightNumber(e.target.value.replace(/\D/g, ''))}
                                    style={inputStyle}
                                />
                            </div>

                            {/* Date */}
                            <div>
                                <label style={{ color: '#94a3b8', fontSize: '11px', display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                    <span>DATE</span>
                                    <button
                                        type="button"
                                        onClick={() => setShowCalendar(true)}
                                        style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '11px', cursor: 'pointer', padding: 0, fontWeight: 600, textDecoration: 'underline' }}
                                    >
                                        View Calendar
                                    </button>
                                </label>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    style={inputStyle}
                                />
                            </div>
                        </div>

                        {/* Submit */}
                        <div style={{ textAlign: 'center' }}>
                            <button
                                id="tour-step-2"
                                type="submit"
                                disabled={loading || !scheduleLoaded}
                                style={{
                                    background: loading ? '#64748b' : '#2563eb',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    padding: '12px 32px',
                                    fontSize: '15px',
                                    fontWeight: 600,
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    transition: 'background 0.2s'
                                }}
                            >
                                {!scheduleLoaded ? '⏳ Loading Schedule...' : loading ? '🔄 Analysing...' : '🔍 Predict Flight Risk'}
                            </button>
                        </div>
                    </form>

                    {/* Error */}
                    {error && (
                        <div style={{
                            marginTop: '24px', padding: '16px', borderRadius: '12px',
                            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                            color: '#fca5a5', textAlign: 'center'
                        }}>
                            ⚠️ {error}
                        </div>
                    )}

                    {/* Result */}
                    {result && (
                        <ResultCard result={result} />
                    )}

                    {/* Calendar Modal */}
                    {showCalendar && (
                        <HolidayCalendar onClose={() => setShowCalendar(false)} />
                    )}
                </div>
            </div>
        </section>
    );
}

function ResultCard({ result }) {
    const { flight, prediction, timeSeries, weather, dayName, doesOperate, date } = result;
    const { riskScore, riskLevel, riskLabel, riskColor, cancelProb, delayProb, estimatedDelay, breakdown, historicalStats, holidayName } = prediction;

    const weatherIcon = weather
        ? `https://openweathermap.org/img/wn/${weather.icon}@2x.png`
        : null;

    return (
        <div style={{
            marginTop: '36px',
            animation: 'fadeInUp 0.5s ease',
        }}>
            {/* Flight info bar */}
            <div style={{
                background: 'rgba(99,102,241,0.1)',
                border: `1px solid ${riskColor}40`,
                borderRadius: '14px',
                padding: '20px 24px',
                marginBottom: '24px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '16px',
                alignItems: 'center',
                justifyContent: 'space-between',
            }}>
                <div>
                    <div style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '4px' }}>FLIGHT</div>
                    <div style={{ color: 'white', fontSize: '22px', fontWeight: 700 }}>
                        {flight.airline} {flight.flightNumber}
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '14px' }}>
                        {flight.origin} → {flight.destination}
                    </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '4px' }}>DEPARTURE</div>
                    <div style={{ color: 'white', fontSize: '22px', fontWeight: 700 }}>
                        {flight.scheduledDepartureTime || 'N/A'}
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '13px' }}>{date}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '4px' }}>OPERATES {dayName.toUpperCase()}?</div>
                    <div style={{
                        fontSize: '20px', fontWeight: 700,
                        color: doesOperate ? '#10b981' : '#ef4444'
                    }}>
                        {doesOperate ? '✅ Yes' : '❌ Not Scheduled'}
                    </div>
                </div>
                <div style={{
                    background: riskColor + '22',
                    border: `2px solid ${riskColor}`,
                    borderRadius: '12px',
                    padding: '10px 20px',
                    textAlign: 'center',
                }}>
                    <div style={{ color: riskColor, fontSize: '22px', fontWeight: 800 }}>{riskLabel}</div>
                </div>
            </div>

            {/* Main prediction grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '20px' }}>

                {/* Risk gauge card */}
                <div style={cardStyle}>
                    <h3 style={cardTitle}>Overall Risk Score</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                        <RiskGauge score={riskScore} color={riskColor} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%' }}>
                            <StatBox label="Cancellation Prob." value={`${cancelProb}%`} color={riskColor} />
                            <StatBox label="Delay Prob." value={`${delayProb}%`} color="#f59e0b" />
                            {estimatedDelay > 0 && (
                                <StatBox label="Est. Delay" value={`${estimatedDelay} min`} color="#8b5cf6" />
                            )}
                        </div>
                    </div>
                </div>

                {/* Risk breakdown card */}
                <div style={cardStyle}>
                    <h3 style={cardTitle}>Risk Breakdown</h3>
                    {breakdown.holiday > 0 && (
                        <div style={{ marginBottom: '16px', padding: '10px 14px', background: 'rgba(249,115,22,0.1)', border: '1px solid rgba(249,115,22,0.3)', borderRadius: '8px' }}>
                            <div style={{ color: '#fdba74', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>⚠️ HOLIDAY RUSH PENALTY</div>
                            <div style={{ color: '#ffedd5', fontSize: '13px' }}>{holidayName} — High expected traffic and congestion delays. (+{breakdown.holiday} risk pts)</div>
                        </div>
                    )}
                    <BreakdownBar label="🌤️ Weather" value={breakdown.weather} max={40} color="#3b82f6" />
                    <BreakdownBar label="✈️ Airline Reliability" value={breakdown.airline} max={20} color="#8b5cf6" />
                    <BreakdownBar label="🌧️ Season/Month" value={breakdown.season} max={22} color="#06b6d4" />
                    <BreakdownBar label="⏰ Time of Day" value={breakdown.timeOfDay} max={15} color="#f59e0b" />
                    <BreakdownBar label="📅 Day of Week" value={breakdown.dayOfWeek} max={10} color="#10b981" />
                    <BreakdownBar label="🗺️ Route Risk" value={breakdown.route} max={10} color="#f97316" />
                </div>

                {/* Weather card */}
                <div style={cardStyle}>
                    <h3 style={cardTitle}>Live Weather at {flight.origin}</h3>
                    {weather ? (
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                                {weatherIcon && <img src={weatherIcon} alt={weather.condition} width={60} height={60} />}
                                <div>
                                    <div style={{ color: 'white', fontSize: '20px', fontWeight: 700, textTransform: 'capitalize' }}>
                                        {weather.condition}
                                    </div>
                                    <div style={{ color: '#94a3b8', fontSize: '14px' }}>{weather.temperature}°C</div>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <WeatherStat label="💨 Wind" value={`${weather.windSpeed} km/h`} />
                                <WeatherStat label="👁 Visibility" value={`${(weather.visibility / 1000).toFixed(1)} km`} />
                                <WeatherStat label="💧 Humidity" value={`${weather.humidity}%`} />
                                <WeatherStat label="🌡 Feels Like" value={`${weather.feelsLike}°C`} />
                            </div>
                        </div>
                    ) : (
                        <div style={{ color: '#94a3b8', textAlign: 'center', padding: '20px' }}>
                            Weather data unavailable — using estimated risk
                        </div>
                    )}

                    {/* Historical stats */}
                    {historicalStats && (
                        <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px' }}>
                            <div style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '8px' }}>
                                HISTORICAL (DGCA DATA) — {historicalStats.name}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                <WeatherStat label="Avg Cancel Rate" value={`${historicalStats.cancelRate}%`} />
                                <WeatherStat label="Avg Delay Rate" value={`${historicalStats.delayRate}%`} />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 7-Day Time Series Chart */}
            {timeSeries && timeSeries.length > 0 && (
                <div style={{ ...cardStyle, marginTop: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                        <h3 style={{ ...cardTitle, marginBottom: 0 }}>7-Day Route Forecast</h3>
                        <div style={{ color: '#94a3b8', fontSize: '12px' }}>Comparing near-future travel dates</div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '180px', paddingTop: '20px' }}>
                        {timeSeries.map((day, idx) => (
                            <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '0 6px', position: 'relative' }}>
                                {/* Tooltip hover effect could go here */}
                                <div style={{ color: day.color, fontSize: '16px', fontWeight: 800, marginBottom: '6px' }}>{day.score}</div>
                                <div style={{
                                    width: '100%', maxWidth: '40px',
                                    height: `${Math.max(10, day.score * 1.3)}px`,
                                    background: `linear-gradient(to top, ${day.color}33, ${day.color})`,
                                    borderRadius: '6px 6px 0 0',
                                    border: `1px solid ${day.color}`,
                                    borderBottom: 'none',
                                    transition: 'height 0.4s ease',
                                    position: 'relative',
                                }}>
                                    {day.isHoliday && (
                                        <div style={{ position: 'absolute', top: '-14px', width: '100%', textAlign: 'center', fontSize: '12px' }}>✨</div>
                                    )}
                                </div>
                                <div style={{ marginTop: '12px', textAlign: 'center' }}>
                                    <div style={{ color: idx === 0 ? 'white' : '#94a3b8', fontSize: '13px', fontWeight: idx === 0 ? 700 : 500 }}>
                                        {idx === 0 ? 'Today' : day.dayName}
                                    </div>
                                    <div style={{ color: '#64748b', fontSize: '11px' }}>{day.dateLabel}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Verdict banner */}
            <div style={{
                marginTop: '24px',
                padding: '20px 28px',
                borderRadius: '14px',
                background: `linear-gradient(135deg, ${riskColor}22, ${riskColor}11)`,
                border: `1px solid ${riskColor}50`,
                textAlign: 'center',
            }}>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>
                    {cancelProb >= 60 ? '🚫' : cancelProb >= 35 ? '⚠️' : cancelProb >= 15 ? '🟡' : '✅'}
                </div>
                <div style={{ color: 'white', fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>
                    {cancelProb >= 60
                        ? 'High chance of cancellation — consider alternatives'
                        : cancelProb >= 35
                            ? 'Significant disruption risk — monitor closely'
                            : cancelProb >= 15
                                ? 'Moderate risk — check for updates before travel'
                                : 'Flight looks safe — low disruption probability'}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '14px' }}>
                    AI confidence based on live weather + historical airline performance + seasonal patterns
                </div>
            </div>
        </div>
    );
}

function StatBox({ label, value, color }) {
    return (
        <div style={{
            background: 'rgba(255,255,255,0.05)', borderRadius: '10px', padding: '10px 12px',
            border: `1px solid ${color}30`,
        }}>
            <div style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '4px' }}>{label}</div>
            <div style={{ color, fontSize: '22px', fontWeight: 800 }}>{value}</div>
        </div>
    );
}

function WeatherStat({ label, value }) {
    return (
        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: '8px', padding: '8px 10px' }}>
            <div style={{ color: '#94a3b8', fontSize: '11px' }}>{label}</div>
            <div style={{ color: 'white', fontSize: '14px', fontWeight: 600 }}>{value}</div>
        </div>
    );
}

const inputStyle = {
    width: '100%',
    background: 'rgba(255,255,255,0.06)',
    border: '2px solid rgba(255,255,255,0.08)',
    borderRadius: '10px',
    padding: '12px 16px',
    color: 'white',
    fontSize: '14px',
    fontFamily: "'Inter', sans-serif",
    fontWeight: 500,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'all 0.3s',
};

const cardStyle = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '14px',
    padding: '24px',
    backdropFilter: 'blur(10px)',
};

const cardTitle = {
    color: '#94a3b8',
    fontSize: '11px',
    fontWeight: 800,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    marginBottom: '18px',
};
