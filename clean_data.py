import pandas as pd
import numpy as np
import os

print("Loading datasets...")
# Load datasets
df_air_clean = pd.read_csv('Air-Clean.csv')
df_delay = pd.read_csv('Airline_Delay_Cause.csv')
df_schedule = pd.read_csv('Flight_Schedule_without_missing.csv')
print('Data successfully loaded!')

print(f"\nCleaning Airline Delay Dataset (Initial shape: {df_delay.shape})...")
# Drop rows with missing values in key target columns
cols_to_check = ['arr_flights', 'arr_del15', 'carrier_delay', 'weather_delay', 'nas_delay', 'security_delay', 'late_aircraft_delay']
df_delay_clean = df_delay.dropna(subset=cols_to_check)
print(f"Shape after dropping nulls: {df_delay_clean.shape}")
print(f"Rows removed: {len(df_delay) - len(df_delay_clean)}")

print(f"\nCleaning Flight Schedule Dataset (Initial shape: {df_schedule.shape})...")
df_schedule_clean = df_schedule.dropna(subset=['scheduledDepartureTime', 'scheduledArrivalTime'])
print(f"Shape after dropping null schedules: {df_schedule_clean.shape}")
print(f"Rows removed: {len(df_schedule) - len(df_schedule_clean)}")

print("\nStandardizing Datetime Formats...")
# Convert validFrom and validTo to proper datetime objects in the Clean dataset
df_air_clean['validFrom'] = pd.to_datetime(df_air_clean['validFrom'], errors='coerce')
df_air_clean['validTo'] = pd.to_datetime(df_air_clean['validTo'], errors='coerce')

df_schedule_clean.loc[:, 'validFrom'] = pd.to_datetime(df_schedule_clean['validFrom'], errors='coerce')
df_schedule_clean.loc[:, 'validTo'] = pd.to_datetime(df_schedule_clean['validTo'], errors='coerce')
print("Datetimes standardized!")

print("\nExporting the Processed Data...")
os.makedirs('data/processed', exist_ok=True)

df_delay_clean.to_csv('data/processed/Airline_Delay_Cause_Cleaned.csv', index=False)
df_schedule_clean.to_csv('data/processed/Flight_Schedule_Cleaned.csv', index=False)
df_air_clean.to_csv('data/processed/Air_Cleaned_Standardized.csv', index=False)

print("\nData cleaning successful! All files exported to the data/processed/ directory.")
