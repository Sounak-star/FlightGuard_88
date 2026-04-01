import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
import os

print("--- Starting Exploratory Data Analysis (EDA) ---")

# Set aesthetic style
sns.set_theme(style="whitegrid", palette="muted")
output_dir = "data/eda_plots"
os.makedirs(output_dir, exist_ok=True)

# 1. Load Data
print("Loading Processed Data...")
df = pd.read_csv('data/processed/Indian_Flights_With_Delays.csv')

# Extract hour and day of week for temporal analysis
df['hour'] = df['scheduledDepartureTime'].apply(lambda t: int(str(t).split(':')[0]) if pd.notna(t) and ':' in str(t) else 12)
df['day_of_week'] = pd.to_datetime(df['date']).dt.day_name()
days_order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
df['day_of_week'] = pd.Categorical(df['day_of_week'], categories=days_order, ordered=True)


# Plot 1: Class Imbalance Pie Chart
print("Generating Plot 1: Class Imbalance...")
plt.figure(figsize=(8, 8))
delay_counts = df['is_delayed'].value_counts()
labels = ['On-Time', 'Delayed']
colors = ['#10b981', '#ef4444'] # Green, Red
explode = (0, 0.1)

plt.pie(delay_counts, labels=labels, autopct='%1.1f%%', startangle=90, colors=colors, explode=explode, shadow=True, textprops={'fontsize': 14, 'weight': 'bold'})
plt.title('Flight Status Distribution (Class Imbalance)', fontsize=18, fontweight='bold', pad=20)
plt.savefig(f'{output_dir}/class_imbalance.png', dpi=300, bbox_inches='tight')
plt.close()


# Plot 2: Delay Rate by Airline
print("Generating Plot 2: Delay Rate by Airline...")
plt.figure(figsize=(12, 6))
# Calculate percentage of delayed flights per airline
airline_delays = df.groupby('airline')['is_delayed'].mean().reset_index()
airline_delays['is_delayed'] *= 100 # Convert to percentage
airline_delays = airline_delays.sort_values(by='is_delayed', ascending=False)

ax = sns.barplot(x='airline', y='is_delayed', data=airline_delays, palette='Reds_r')
plt.title('Average Delay Rate by Airline (%)', fontsize=18, fontweight='bold', pad=15)
plt.ylabel('Delay Rate (%)', fontsize=14)
plt.xlabel('Airline', fontsize=14)
plt.xticks(rotation=45, ha='right', fontsize=12)
plt.yticks(fontsize=12)
# Add percentage labels on top of bars
for p in ax.patches:
    ax.annotate(f"{p.get_height():.1f}%", (p.get_x() + p.get_width() / 2., p.get_height()), ha='center', va='center', xytext=(0, 8), textcoords='offset points', fontsize=11)

plt.savefig(f'{output_dir}/delays_by_airline.png', dpi=300, bbox_inches='tight')
plt.close()


# Plot 3: Heatmap of Delays (Hour vs Day of Week)
print("Generating Plot 3: Temporal Heatmap...")
plt.figure(figsize=(14, 7))
# Create pivot table
delayed_flights = df[df['is_delayed'] == 1]
heatmap_data = delayed_flights.groupby(['day_of_week', 'hour']).size().unstack(fill_value=0)

sns.heatmap(heatmap_data, cmap='YlOrRd', linewidths=.5, cbar_kws={'label': 'Number of Delays'})
plt.title('Heatmap: Concentration of Flight Delays (Hour vs. Day)', fontsize=18, fontweight='bold', pad=15)
plt.xlabel('Hour of Day (0-23)', fontsize=14)
plt.ylabel('Day of Week', fontsize=14)
plt.yticks(rotation=0, fontsize=12)
plt.xticks(fontsize=12)

plt.savefig(f'{output_dir}/delays_heatmap_temporal.png', dpi=300, bbox_inches='tight')
plt.close()


# Plot 4: Top 10 Most Delayed Airports (Bottlenecks)
print("Generating Plot 4: Top 10 Delayed Airports...")
plt.figure(figsize=(12, 6))
# Get top 10 airports by raw count of delays
top_airports = delayed_flights['origin'].value_counts().nlargest(10).reset_index()
top_airports.columns = ['Airport Code', 'Number of Delays']

ax = sns.barplot(x='Airport Code', y='Number of Delays', data=top_airports, palette='Oranges_r')
plt.title('Top 10 Airports by Total Delay Count (Network Bottlenecks)', fontsize=18, fontweight='bold', pad=15)
plt.ylabel('Total Number of Delays', fontsize=14)
plt.xlabel('Origin Airport Code', fontsize=14)
plt.xticks(fontsize=12)
plt.yticks(fontsize=12)

plt.savefig(f'{output_dir}/top_delayed_airports.png', dpi=300, bbox_inches='tight')
plt.close()

print(f"\nEDA Complete! 4 High-Resolution graphs have been saved to '{output_dir}/'.")
