export const AIRLINES = [
    'IndiGo', 'SpiceJet', 'Air India', 'Vistara', 'Go First',
    'AirAsia India', 'Air India Express', 'Alliance Air'
];

export const AIRPORTS = [
    { code: 'DEL', name: 'Indira Gandhi International', city: 'Delhi' },
    { code: 'BOM', name: 'Chhatrapati Shivaji Maharaj International', city: 'Mumbai' },
    { code: 'BLR', name: 'Kempegowda International', city: 'Bangalore' },
    { code: 'MAA', name: 'Chennai International', city: 'Chennai' },
    { code: 'CCU', name: 'Netaji Subhas Chandra Bose International', city: 'Kolkata' },
    { code: 'HYD', name: 'Rajiv Gandhi International', city: 'Hyderabad' },
    { code: 'COK', name: 'Cochin International', city: 'Kochi' },
    { code: 'AMD', name: 'Sardar Vallabhbhai Patel International', city: 'Ahmedabad' },
    { code: 'PNQ', name: 'Pune Airport', city: 'Pune' },
    { code: 'GOI', name: 'Goa International', city: 'Goa' },
    { code: 'JAI', name: 'Jaipur International', city: 'Jaipur' },
    { code: 'GAU', name: 'Lokpriya Gopinath Bordoloi International', city: 'Guwahati' },
    { code: 'IXC', name: 'Chandigarh International', city: 'Chandigarh' },
    { code: 'TRV', name: 'Trivandrum International', city: 'Trivandrum' },
    { code: 'VNS', name: 'Lal Bahadur Shastri International', city: 'Varanasi' }
];

export const WEATHER_CONDITIONS = [
    'Clear', 'Partly Cloudy', 'Cloudy', 'Light Rain', 'Heavy Rain',
    'Thunderstorms', 'Fog', 'Haze', 'Monsoon', 'Dust Storm'
];

export const DELAY_FACTORS = [
    'Weather Conditions', 'Air Traffic Congestion', 'Aircraft Maintenance',
    'Crew Delays', 'Airport Delays', 'Technical Issues', 'Security Delays',
    'Passenger Boarding', 'Fuel Issues', 'Previous Flight Delay', 'VIP Movement', 'Runway Congestion'
];

export const NEWS_TOPICS = [
    { title: 'IndiGo announces new routes connecting tier-2 cities', airline: 'IndiGo', sentiment: 'positive', category: 'Route Expansion' },
    { title: 'SpiceJet faces delays due to technical issues at Mumbai airport', airline: 'SpiceJet', sentiment: 'negative', category: 'Operations' },
    { title: 'Air India receives new aircraft, improving fleet reliability', airline: 'Air India', sentiment: 'positive', category: 'Fleet Update' },
    { title: 'Vistara reports on-time performance improvement by 12%', airline: 'Vistara', sentiment: 'positive', category: 'Performance' },
    { title: 'Heavy monsoon rains cause widespread flight disruptions in Kerala', airline: 'All Airlines', sentiment: 'negative', category: 'Weather' },
    { title: 'Delhi Airport implements AI-based traffic management system', airline: 'All Airlines', sentiment: 'positive', category: 'Technology' },
    { title: 'Go First expands operations with increased frequency on popular routes', airline: 'Go First', sentiment: 'positive', category: 'Operations' },
    { title: 'Fog conditions at Delhi airport lead to morning flight delays', airline: 'All Airlines', sentiment: 'negative', category: 'Weather' },
    { title: 'AirAsia India launches special fares for festive season', airline: 'AirAsia India', sentiment: 'positive', category: 'Pricing' },
    { title: 'Air India Express announces direct flight to Middle East destinations', airline: 'Air India Express', sentiment: 'positive', category: 'Route Expansion' },
    { title: 'Chennai Airport undergoes runway maintenance, minimal impact expected', airline: 'All Airlines', sentiment: 'neutral', category: 'Infrastructure' },
    { title: 'IndiGo pilots report improved working conditions', airline: 'IndiGo', sentiment: 'positive', category: 'Labor' },
    { title: 'Bangalore Airport sets new record for daily passenger traffic', airline: 'All Airlines', sentiment: 'positive', category: 'Traffic' },
    { title: 'Cyclone warning issued for coastal regions, flights may be affected', airline: 'All Airlines', sentiment: 'negative', category: 'Weather' },
    { title: 'Vistara introduces premium economy class on domestic routes', airline: 'Vistara', sentiment: 'positive', category: 'Service' }
];
