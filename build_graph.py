import pandas as pd
import numpy as np
import torch
from torch_geometric.data import Data
from sklearn.preprocessing import LabelEncoder

print("Loading Simulated Mega-Dataset...")
df = pd.read_csv('data/processed/Indian_Flights_With_Delays.csv')

# 1. IDENTIFY NODES (Airports)
# We need to map every unique airport name to an integer ID (0, 1, 2, ...)
print("\nExtracting Nodes (Airports)...")
all_airports = pd.concat([df['origin'], df['destination']]).unique()
airport_encoder = LabelEncoder()
airport_encoder.fit(all_airports)

num_nodes = len(all_airports)
print(f"Total Unique Airports (Nodes): {num_nodes}")

# Create basic Node Features (e.g., just an identity matrix or degree counts)
# For simplicity, we give every airport a basic 1-dimensional feature initialized to 1.
x = torch.ones((num_nodes, 1), dtype=torch.float)

# 2. IDENTIFY EDGES (Flights)
print("Extracting Edges (Flights)...")
# Convert origins and destinations to their integer IDs
source_nodes = airport_encoder.transform(df['origin'])
target_nodes = airport_encoder.transform(df['destination'])

# edge_index defines the graph connectivity in PyTorch Geometric (2 x N matrix)
edge_index = torch.tensor([source_nodes, target_nodes], dtype=torch.long)
print(f"Total Edges Created: {edge_index.size(1)}")

# 3. IDENTIFY EDGE FEATURES
print("Encoding Edge Features (Airline, Time, Day)...")
# We need to convert text data like 'indigo' into numbers so the Neural Network can read it.
airline_encoder = LabelEncoder()
df['airline_encoded'] = airline_encoder.fit_transform(df['airline'])

# Convert departure time (e.g., '14:30') to just hours (14)
df['hour'] = df['scheduledDepartureTime'].apply(lambda t: int(str(t).split(':')[0]) if pd.notna(t) and ':' in str(t) else 12)

# Convert Date to Day of Week integer (0-6)
df['day_of_week'] = pd.to_datetime(df['date']).dt.dayofweek

# Combine into an Edge Feature Matrix
edge_attr_np = df[['airline_encoded', 'hour', 'day_of_week']].values
edge_attr = torch.tensor(edge_attr_np, dtype=torch.float)

# 4. TARGET VARIABLE (Delay)
print("Setting the Target Variables (Is Delayed)...")
y = torch.tensor(df['is_delayed'].values, dtype=torch.long)

# 5. BUILD THE PYTORCH GEOMETRIC DATA OBJECT
print("\nBuilding PyTorch Graph...")
graph_data = Data(x=x, edge_index=edge_index, edge_attr=edge_attr, y=y)

print("\n--- GRAPH SUMMARY ---")
print(graph_data)
print(f"Number of nodes: {graph_data.num_nodes}")
print(f"Number of edges: {graph_data.num_edges}")
print(f"Number of edge features: {graph_data.num_edge_features}")

# Save the Graph Object and Encoders for Model Training
torch.save(graph_data, 'data/processed/flight_graph.pt')
np.save('data/processed/airport_classes.npy', airport_encoder.classes_)
np.save('data/processed/airline_classes.npy', airline_encoder.classes_)

print("\nGraph successfully built and saved to 'data/processed/flight_graph.pt'!")
