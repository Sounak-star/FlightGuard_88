import pandas as pd
import os

def prepare_tableau_data():
    input_path = 'data/processed/Indian_Flights_With_Delays.csv'
    output_path = 'data/processed/Tableau_FlightGuard_Data.csv'
    
    if not os.path.exists(input_path):
        print(f"Error: {input_path} not found.")
        return

    print(f"Loading {input_path}...")
    df = pd.read_csv(input_path)
    
    # Clean column names (strip quotes, spaces)
    df.columns = [c.strip().strip("'").strip('"') for c in df.columns]
    print(f"Cleaned Columns: {df.columns.tolist()}")

    # 1. Clean Dates
    if 'date' in df.columns:
        df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
    
    # 2. Add Route field for mapping (Origin -> Destination)
    if 'origin' in df.columns and 'destination' in df.columns:
        df['Route'] = df['origin'] + " ➔ " + df['destination']
    
    # 3. Create a descriptive Delay Status for filters
    if 'delay_minutes' in df.columns:
        df['Delay_Category'] = 'On Time'
        df.loc[df['delay_minutes'] > 0, 'Delay_Category'] = 'Delayed'
        df.loc[df['delay_minutes'] > 60, 'Delay_Category'] = 'Severe Delay (>1hr)'
    
    # 4. Filter columns that actually exist
    available_cols = [
        'date', 'flightNumber', 'airline', 'origin', 'destination', 
        'Route', 'scheduledDepartureTime', 'actualDepartureTime', 
        'delay_minutes', 'is_delayed', 'Delay_Category', 'risk_factors'
    ]
    cols_to_keep = [c for c in available_cols if c in df.columns or c in ['Route', 'Delay_Category']]
    
    df_filtered = df[cols_to_keep]
    
    # 5. Save the finalized dataset
    df_filtered.to_csv(output_path, index=False)
    print(f"Finalized dataset saved to: {output_path}")
    print(f"Total Rows: {len(df_filtered)}")
    print(f"Columns: {df_filtered.columns.tolist()}")

if __name__ == "__main__":
    prepare_tableau_data()
