import pandas as pd
import numpy as np
import torch
import torch.nn.functional as F
from torch.nn import Linear, Sequential, ReLU, BCEWithLogitsLoss
from torch_geometric.data import Data
from torch_geometric.nn import SAGEConv
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
import os

print("--- Starting Graph Neural Network Training Pipeline ---")

print("Building PyTorch Graph from CSV...")
df = pd.read_csv('data/processed/Indian_Flights_With_Delays.csv')

# Convert Origins and Destinations into Nodes
all_airports = pd.concat([df['origin'], df['destination']]).unique()
airport_encoder = LabelEncoder()
airport_encoder.fit(all_airports)
num_nodes = len(all_airports)

# Tensors
x = torch.ones((num_nodes, 1), dtype=torch.float)
edge_index = torch.tensor([
    airport_encoder.transform(df['origin']),
    airport_encoder.transform(df['destination'])
], dtype=torch.long)

airline_encoder = LabelEncoder()
df['airline_encoded'] = airline_encoder.fit_transform(df['airline'])
df['hour'] = df['scheduledDepartureTime'].apply(lambda t: int(str(t).split(':')[0]) if pd.notna(t) and ':' in str(t) else 12)
df['day_of_week'] = pd.to_datetime(df['date']).dt.dayofweek

edge_attr = torch.tensor(df[['airline_encoded', 'hour', 'day_of_week']].values, dtype=torch.float)
y = torch.tensor(df['is_delayed'].values, dtype=torch.float)

graph_data = Data(x=x, edge_index=edge_index, edge_attr=edge_attr, y=y)

print(f"Graph Built: {graph_data.num_nodes} Airports, {graph_data.num_edges} Flights.")

# 2. SPLIT EDGES MANUALLY (80/20)
print("Splitting Edges into Training and Testing Sets...")
num_edges = graph_data.num_edges
indices = torch.randperm(num_edges)
train_size = int(num_edges * 0.8)

train_idx = indices[:train_size]
test_idx = indices[train_size:]

train_mask = torch.zeros(num_edges, dtype=torch.bool)
test_mask = torch.zeros(num_edges, dtype=torch.bool)
train_mask[train_idx] = True
test_mask[test_idx] = True

graph_data.train_mask = train_mask
graph_data.test_mask = test_mask

print(f"Training on {train_idx.size(0)} Flights...")
print(f"Testing on {test_idx.size(0)} Flights...")

# 3. GNN ARCHITECTURE
class FlightDelayGNN(torch.nn.Module):
    def __init__(self, node_in_channels, edge_in_channels, hidden_channels=32):
        super(FlightDelayGNN, self).__init__()
        self.conv1 = SAGEConv(node_in_channels, hidden_channels)
        self.conv2 = SAGEConv(hidden_channels, hidden_channels)
        self.edge_classifier = Sequential(
            Linear(hidden_channels * 2 + edge_in_channels, hidden_channels),
            ReLU(),
            Linear(hidden_channels, 1) # Single output for BCELoss
        )

    def forward(self, x, edge_index, edge_attr):
        # Embed all nodes
        node_emb = F.relu(self.conv1(x, edge_index))
        node_emb = self.conv2(node_emb, edge_index)
        
        # Get embeddings for source and destination of each edge
        src_nodes, dst_nodes = edge_index
        src_emb = node_emb[src_nodes]
        dst_emb = node_emb[dst_nodes]
        
        # Concat the source node embed + dest node embed + edge features
        edge_input = torch.cat([src_emb, dst_emb, edge_attr], dim=1)
        return self.edge_classifier(edge_input).squeeze()

model = FlightDelayGNN(node_in_channels=1, edge_in_channels=3)
optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
criterion = BCEWithLogitsLoss()

def train():
    model.train()
    optimizer.zero_grad()
    # Pass full graph through model
    out = model(graph_data.x, graph_data.edge_index, graph_data.edge_attr)
    # Only calculate loss on the training edges
    loss = criterion(out[graph_data.train_mask], graph_data.y[graph_data.train_mask])
    loss.backward()
    optimizer.step()
    return loss.item()

@torch.no_grad()
def test():
    model.eval()
    out = model(graph_data.x, graph_data.edge_index, graph_data.edge_attr)
    
    # Sigmoid to convert logits to probability 0-1
    probs = torch.sigmoid(out[graph_data.test_mask])
    preds = (probs > 0.5).long()
    
    y_true = graph_data.y[graph_data.test_mask].long().numpy()
    y_pred = preds.numpy()
    
    acc = accuracy_score(y_true, y_pred)
    prec = precision_score(y_true, y_pred, zero_division=0)
    return acc, prec

for epoch in range(1, 11):
    loss = train()
    if epoch % 2 == 0 or epoch == 1:
        test_acc, test_prec = test()
        print(f"Epoch {epoch:02d} | Loss: {loss:.4f} | Accuracy: {test_acc:.4f} | Precision: {test_prec:.4f}")

os.makedirs('data/models', exist_ok=True)
torch.save(model.state_dict(), 'data/models/gnn_delay_model.pth')
print("\nTraining Complete! Model saved successfully to 'data/models/gnn_delay_model.pth'.")
