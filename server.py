from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch
import torch.nn.functional as F
from torch.nn import Linear, Sequential, ReLU, BCEWithLogitsLoss
from torch_geometric.data import Data
from torch_geometric.nn import SAGEConv
import numpy as np
from sklearn.preprocessing import LabelEncoder
from datetime import datetime
import uvicorn
import os

# Define identical GNN Architecture
class FlightDelayGNN(torch.nn.Module):
    def __init__(self, node_in_channels, edge_in_channels, hidden_channels=32):
        super(FlightDelayGNN, self).__init__()
        self.conv1 = SAGEConv(node_in_channels, hidden_channels)
        self.conv2 = SAGEConv(hidden_channels, hidden_channels)
        self.edge_classifier = Sequential(
            Linear(hidden_channels * 2 + edge_in_channels, hidden_channels),
            ReLU(),
            Linear(hidden_channels, 1)
        )

    def forward(self, x, edge_index, edge_attr):
        node_emb = F.relu(self.conv1(x, edge_index))
        node_emb = self.conv2(node_emb, edge_index)
        src_nodes, dst_nodes = edge_index
        src_emb = node_emb[src_nodes]
        dst_emb = node_emb[dst_nodes]
        edge_input = torch.cat([src_emb, dst_emb, edge_attr], dim=1)
        return self.edge_classifier(edge_input).squeeze()

    def get_node_embeddings(self, x, edge_index):
        node_emb = F.relu(self.conv1(x, edge_index))
        node_emb = self.conv2(node_emb, edge_index)
        return node_emb

    def predict_edges(self, node_emb, src_nodes, dst_nodes, edge_attr):
        src_emb = node_emb[src_nodes]
        dst_emb = node_emb[dst_nodes]
        edge_input = torch.cat([src_emb, dst_emb, edge_attr], dim=1)
        return self.edge_classifier(edge_input).squeeze()

app = FastAPI(title="FlightGuard GNN Engine")

# Allow CORS since Vite runs on a different port internally
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

print("Preparing to load model and graph...")

try:
    # 1. Load Encoders
    airport_classes = np.load('data/processed/airport_classes.npy', allow_pickle=True)
    airline_classes = np.load('data/processed/airline_classes.npy', allow_pickle=True)

    airport_encoder = LabelEncoder()
    airport_encoder.classes_ = airport_classes

    airline_encoder = LabelEncoder()
    airline_encoder.classes_ = airline_classes

    # 2. Load Base Graph and Model
    graph_data = torch.load('data/processed/flight_graph.pt', weights_only=False)
    model = FlightDelayGNN(node_in_channels=1, edge_in_channels=3)
    
    try:
        state_dict = torch.load('data/models/gnn_delay_model.pth', weights_only=True)
    except:
        state_dict = torch.load('data/models/gnn_delay_model.pth')
        
    model.load_state_dict(state_dict)
    model.eval()

    # 3. Precompute Graph Embeddings 
    with torch.no_grad():
        base_node_emb = model.get_node_embeddings(graph_data.x, graph_data.edge_index)
except Exception as e:
    print(f"Error during startup: {e}")

class FlightRequest(BaseModel):
    airline: str
    origin: str
    destination: str
    departureTime: str

@app.get("/health")
def health_check():
    return {"status": "ok"}

@app.post("/predict")
def predict_delay(req: FlightRequest):
    try:
        airline_query = req.airline.lower()
        
        # Searching for the closest exact match for airline
        match = next((a for a in airline_encoder.classes_ if airline_query in str(a).lower() or str(a).lower() in airline_query), None)
        airline_query = match if match else airline_encoder.classes_[0]
                
        # For airports
        origin_val = next((a for a in airport_encoder.classes_ if req.origin.lower() in str(a).lower()), airport_encoder.classes_[0])
        dest_val = next((a for a in airport_encoder.classes_ if req.destination.lower() in str(a).lower()), airport_encoder.classes_[0])

        src_idx = torch.tensor([airport_encoder.transform([origin_val])[0]], dtype=torch.long)
        dst_idx = torch.tensor([airport_encoder.transform([dest_val])[0]], dtype=torch.long)
        
        airline_enc = airline_encoder.transform([airline_query])[0]
        
        # Format string replacement for ISO formatting
        dt = datetime.fromisoformat(req.departureTime.replace('Z', '+00:00')) if req.departureTime else datetime.now()
        hour = dt.hour
        day_of_week = dt.weekday()

        edge_attr = torch.tensor([[airline_enc, hour, day_of_week]], dtype=torch.float)

        with torch.no_grad():
            logit = model.predict_edges(base_node_emb, src_idx, dst_idx, edge_attr)
            # Ensure prob is a float
            prob = torch.sigmoid(logit)
            if prob.dim() > 0:
                prob = prob.squeeze().item()
            else:
                prob = prob.item()
            
        return {
            "riskScore": prob * 100,
            "origin_mapped": str(origin_val),
            "dest_mapped": str(dest_val),
            "airline_mapped": str(airline_query)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
