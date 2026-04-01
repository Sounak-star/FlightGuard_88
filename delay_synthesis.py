import pandas as pd
import numpy as np
from datetime import datetime, timedelta

print("Loading Indian Flight Schedules...")
# Load both datasets
df_schedule_1 = pd.read_csv('data/processed/Flight_Schedule_Cleaned.csv')
df_schedule_2 = pd.read_csv('data/processed/Air_Cleaned_Standardized.csv')

# Standardize columns so they match perfectly
df_schedule_2 = df_schedule_2.rename(columns={'daysOfWeek': 'dayOfWeek'})

# Extract only the critical columns needed for routing
cols = ['flightNumber', 'airline', 'origin', 'destination', 'dayOfWeek', 'scheduledDepartureTime']
df_combined = pd.concat([df_schedule_1[cols], df_schedule_2[cols]], ignore_index=True)

# Drop any exact duplicates to prevent doubling up the same flights
df_combined = df_combined.drop_duplicates(subset=['flightNumber', 'airline', 'origin', 'destination'])

print(f"Combined Schedule Size: {len(df_combined)} unique routes.")

# DGCA OTP Stats Approximation (Normal Ops Delay Probability Baseline)
AIRLINE_RISK = {
    'indigo': 0.04,     # 4% base chance
    'air india': 0.10,  # 10% base chance
    'spicejet': 0.15,   # 15% base chance
    'goair': 0.08,      # 18% base chance
    'go first': 0.08,
    'vistara': 0.03,    # 5% base chance
    'akasa': 0.04,      # 6% base chance
    'alliance air': 0.08
}

# Hub Congestion and Weather Severity (Normal Ops)
AIRPORT_RISK = {
    'delhi': 0.05,      # Normal congestion
    'mumbai': 0.06,     # Normal congestion
    'bangalore': 0.04   # Moderate congestion
}

print("Synthesizing flight instances for Spring 2024 (Normal Operations Simulation) across MEGA dataset...")

# We will simulate a 1-week snapshot in January to build enough data points.
start_date = datetime(2024, 1, 1)
end_date = datetime(2024, 1, 7)
days = (end_date - start_date).days + 1
target_dates = [start_date + timedelta(days=d) for d in range(days)]

day_mapping = {
    0: 'monday', 1: 'tuesday', 2: 'wednesday',
    3: 'thursday', 4: 'friday', 5: 'saturday', 6: 'sunday'
}

simulated_flights = []

# Iterating over schedule rows
for _, row in df_combined.iterrows():
    # Only keep valid scheduled times
    time_str = str(row['scheduledDepartureTime'])
    if pd.isna(time_str) or ':' not in time_str:
        continue
        
    try:
        hour = int(time_str.split(':')[0])
    except:
        hour = 12
        
    days_of_week = str(row['dayOfWeek']).lower()
    
    origin = str(row['origin']).strip().lower()
    airline = str(row['airline']).strip().lower()
    
    base_airline_risk = next((v for k, v in AIRLINE_RISK.items() if k in airline), 0.12)
    base_airport_risk = AIRPORT_RISK.get(origin, 0.02)
    
    # Evening cascade penalty (planes arriving late cause next flights to be late)
    time_penalty = 0.08 if 17 <= hour <= 23 else 0.0
    
    for date in target_dates:
        weekday_str = day_mapping[date.weekday()]
        
        # Does this flight operate on this day?
        if weekday_str in days_of_week or 'daily' in days_of_week:
            # Monte Carlo calculation for delay
            total_risk_prob = base_airline_risk + base_airport_risk + time_penalty
            
            # Roll the dice
            is_delayed = np.random.rand() < total_risk_prob
            
            # Generate minutes
            if is_delayed:
                # Gamma distribution for realistic long tail delays (toned down for Normal Ops)
                delay_minutes = int(np.random.gamma(shape=1.5, scale=20.0))
                delay_minutes = max(15, min(delay_minutes, 120)) # Cap between 15 and 120 mins
            else:
                delay_minutes = 0
                
            simulated_flights.append({
                'date': date.strftime('%Y-%m-%d'),
                'flightNumber': row['flightNumber'],
                'airline': row['airline'],
                'origin': row['origin'],
                'destination': row['destination'],
                'scheduledDepartureTime': time_str,
                'is_delayed': int(is_delayed),
                'delay_minutes': delay_minutes,
                'risk_factors': f"Airl({base_airline_risk:.2f})_Apt({base_airport_risk:.2f})_Time({time_penalty:.2f})"
            })

df_simulated = pd.DataFrame(simulated_flights)
print(f"Generated {len(df_simulated)} flight instances from the Mega Dataset.")
print(f"Total delayed flights: {df_simulated['is_delayed'].sum()} ({(df_simulated['is_delayed'].sum()/len(df_simulated))*100:.1f}%)")

df_simulated.to_csv('data/processed/Indian_Flights_With_Delays.csv', index=False)
print("Saved simulated Mega-Dataset to 'data/processed/Indian_Flights_With_Delays.csv'")
