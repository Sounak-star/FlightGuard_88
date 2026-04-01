import pandas as pd
import sys

def inspect(file):
    print(f"--- Inspecting {file} ---")
    try:
        df = pd.read_csv(file, nrows=5)
        print("Columns:", df.columns.tolist())
        print("Head:")
        print(df)
        print("n")
        # To get info without reading whole file, maybe just column names is enough for now.
        # But wait, we can read the whole file to get info since they are not super huge (max 28MB).
        df_full = pd.read_csv(file)
        print("Shape:", df_full.shape)
        print("Nulls:")
        print(df_full.isnull().sum())
        print("n" + "="*50 + "n")
    except Exception as e:
        print(f"Error reading {file}: {e}")

inspect('c:/Users/Sounak/Desktop/FlightGuard/Air-Clean.csv')
inspect('c:/Users/Sounak/Desktop/FlightGuard/Airline_Delay_Cause.csv')
inspect('c:/Users/Sounak/Desktop/FlightGuard/Flight_Schedule_without_missing.csv')
