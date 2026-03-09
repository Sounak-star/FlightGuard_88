import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Header from './components/Header.jsx';
import StatsPanel from './components/StatsPanel.jsx';
import SearchBar from './components/SearchBar.jsx';
import FlightGrid from './components/FlightGrid.jsx';
import Sidebar from './components/Sidebar.jsx';
import FlightModal from './components/FlightModal.jsx';
import FlightPredictor from './components/FlightPredictor.jsx';
import Analytics from './components/Analytics.jsx';
import Alerts from './components/Alerts.jsx';
import LiveTracker from './components/LiveTracker.jsx';
import AuthPage from './components/AuthPage.jsx';
import ProfilePage from './components/ProfilePage.jsx';
import OnboardingTour from './components/OnboardingTour.jsx';
import { fetchAviationNews } from './utils/newsApi.js';
import { fetchWeather } from './utils/weatherApi.js';
import { addToHistory } from './utils/authService.js';
import {
    generateInitialFlights,
    generateWeatherData,
    getRiskLevel,
    randomInt,
    randomChoices,
} from './utils/flightUtils.js';
import { AIRPORTS, NEWS_TOPICS } from './data/constants.js';

function generateAirportStatuses() {
    return randomChoices(AIRPORTS, 3).map((airport) => ({
        airport,
        isDelayed: Math.random() > 0.6,
    }));
}

// ─── Inner App (needs auth context) ─────────────────────────────────────────
function AppInner() {
    const { user } = useAuth();
    const [currentPage, setCurrentPage] = useState('dashboard');

    const [flights, setFlights] = useState(() => generateInitialFlights(12));
    const [weather, setWeather] = useState(() => generateWeatherData());
    const [airportStatuses, setAirportStatuses] = useState(() => generateAirportStatuses());
    const [news, setNews] = useState(() => randomChoices(NEWS_TOPICS, 5));
    const [lastUpdate, setLastUpdate] = useState(() => new Date());
    const [selectedFlight, setSelectedFlight] = useState(null);

    // Fetch real aviation news on mount
    useEffect(() => {
        fetchAviationNews().then(liveNews => {
            if (liveNews && liveNews.length > 0) setNews(liveNews);
        });
    }, []);

    // Fetch real weather data on mount
    useEffect(() => {
        fetchWeather('Delhi').then(liveWeather => {
            if (liveWeather) {
                setWeather({
                    condition: liveWeather.conditionMain,
                    temperature: liveWeather.temperature,
                    visibility: Math.round(liveWeather.visibility / 1609),
                    windSpeed: Math.round(liveWeather.windSpeed / 1.609),
                    precipitation: liveWeather.humidity,
                    isLive: true,
                });
            }
        });
    }, []);

    // Filter / sort state
    const [searchTerm, setSearchTerm] = useState('');
    const [riskFilter, setRiskFilter] = useState('all');
    const [sortBy, setSortBy] = useState('risk');

    // Live updates every 5 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            setFlights((prev) =>
                prev.map((flight) => {
                    if (Math.random() > 0.7) {
                        const newScore = Math.max(0, Math.min(100, flight.riskScore + randomInt(-5, 5)));
                        const newLevel = getRiskLevel(newScore);
                        let predictedDelay = 0;
                        if (newLevel === 'low') predictedDelay = randomInt(0, 15);
                        else if (newLevel === 'medium') predictedDelay = randomInt(15, 45);
                        else if (newLevel === 'high') predictedDelay = randomInt(45, 90);
                        else predictedDelay = randomInt(90, 180);
                        return { ...flight, riskScore: newScore, riskLevel: newLevel, predictedDelay, status: newLevel === 'critical' ? 'Delayed' : newLevel === 'high' ? 'Warning' : 'On Time' };
                    }
                    return flight;
                })
            );
            setWeather(prev => prev.isLive ? prev : generateWeatherData());
            setLastUpdate(new Date());
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    // Prediction history logger — called by FlightPredictor
    const handlePrediction = useCallback((result) => {
        if (user && result) {
            addToHistory(user.uid, {
                airline: result.airline,
                flightNumber: result.flightNumber || '',
                origin: result.origin || '',
                destination: result.destination || '',
                riskLevel: result.riskLevel,
                predictedDelay: result.estimatedDelay,
            });
        }
    }, [user]);

    // Derived: filtered + sorted flights
    const filteredFlights = useMemo(() => {
        const term = searchTerm.toLowerCase();
        let result = flights.filter((flight) => {
            const matchesSearch =
                flight.flightNumber.toLowerCase().includes(term) ||
                flight.airline.toLowerCase().includes(term) ||
                flight.origin.code.toLowerCase().includes(term) ||
                flight.destination.code.toLowerCase().includes(term) ||
                flight.origin.city.toLowerCase().includes(term) ||
                flight.destination.city.toLowerCase().includes(term);
            const matchesRisk = riskFilter === 'all' || flight.riskLevel === riskFilter;
            return matchesSearch && matchesRisk;
        });
        if (sortBy === 'risk') result = result.sort((a, b) => b.riskScore - a.riskScore);
        else if (sortBy === 'time') result = result.sort((a, b) => a.departureTime - b.departureTime);
        else if (sortBy === 'airline') result = result.sort((a, b) => a.airline.localeCompare(b.airline));
        return result;
    }, [flights, searchTerm, riskFilter, sortBy]);

    const handleCloseModal = useCallback(() => setSelectedFlight(null), []);

    // Show auth page if user requested it or is not logged in
    if (!user && currentPage === 'auth') {
        return <AuthPage />;
    }

    return (
        <>
            <Header currentPage={currentPage} onNavigate={setCurrentPage} />

            {/* ── AUTH PAGE ── */}
            {currentPage === 'auth' && <AuthPage />}

            {/* ── PROFILE PAGE ── */}
            {currentPage === 'profile' && user && <ProfilePage onNavigate={setCurrentPage} />}

            {/* ── ANALYTICS PAGE ── */}
            {currentPage === 'analytics' && <Analytics />}

            {/* ── ALERTS PAGE ── */}
            {currentPage === 'alerts' && <Alerts />}

            {/* ── LIVE TRACKER PAGE ── */}
            {currentPage === 'livetracker' && <LiveTracker news={news} />}

            {/* ── DASHBOARD PAGE ── */}
            {currentPage === 'dashboard' && (
                <>
                    <section className="hero">
                        <div className="container">
                            <h1 className="hero-title">Flight Guard System</h1>
                            <p className="hero-subtitle">
                                Monitor and track flight delays and airport conditions
                            </p>
                            <StatsPanel flights={flights} lastUpdate={lastUpdate} />
                        </div>
                    </section>

                    <FlightPredictor onPrediction={handlePrediction} />

                    <main className="dashboard">
                        <div className="container">
                            <SearchBar
                                searchTerm={searchTerm}
                                riskFilter={riskFilter}
                                sortBy={sortBy}
                                onSearchChange={setSearchTerm}
                                onRiskChange={setRiskFilter}
                                onSortChange={setSortBy}
                            />
                            <div className="update-text" style={{ fontSize: '0.8rem', color: '#666', marginBottom: '1rem' }}>
                                Last updated: {lastUpdate.toLocaleTimeString()}
                            </div>
                            <FlightGrid flights={filteredFlights} onSelect={setSelectedFlight} />
                        </div>
                    </main>

                    <Sidebar
                        weather={weather}
                        airportStatuses={airportStatuses}
                        news={news}
                    />

                    {selectedFlight && (
                        <FlightModal flight={selectedFlight} onClose={handleCloseModal} />
                    )}
                </>
            )}
            <OnboardingTour />
        </>
    );
}

// ─── Root App with Provider ───────────────────────────────────────────────────
function App() {
    return (
        <AuthProvider>
            <AppInner />
        </AuthProvider>
    );
}

export default App;
