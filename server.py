from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch
import torch.nn.functional as F
from torch.nn import Linear, Sequential, ReLU
from torch_geometric.nn import SAGEConv
import numpy as np
from sklearn.preprocessing import LabelEncoder
from datetime import datetime
import uvicorn
import json
import os

# ── GNN Architecture (must match train_model.py exactly) ─────────────────────
class FlightDelayGNN(torch.nn.Module):
    """
    Regression model: outputs predicted delay in minutes (log1p scale internally).
    node_in_channels = 4   (origin_traffic, origin_delay_rate, dest_delay_rate, degree)
    edge_in_channels = 9   (airline_encoded, airline_delay_rate, route_delay_rate,
                            airline_avg_delay_norm, route_avg_delay_norm,
                            hour_norm, day_of_week, month_sin, month_cos)
    """
    def __init__(self, node_in_channels, edge_in_channels, hidden_channels=64):
        super().__init__()
        self.conv1 = SAGEConv(node_in_channels, hidden_channels)
        self.edge_regressor = Sequential(
            Linear(hidden_channels * 2 + edge_in_channels, 128), ReLU(),
            Linear(128, 64),  ReLU(),
            Linear(64, 32),   ReLU(),
            Linear(32, 1)
        )

    def forward(self, x, edge_index, edge_attr):
        node_emb = F.relu(self.conv1(x, edge_index))
        src_emb  = node_emb[edge_index[0]]
        dst_emb  = node_emb[edge_index[1]]
        return self.edge_regressor(torch.cat([src_emb, dst_emb, edge_attr], dim=1)).squeeze()

    def get_node_embeddings(self, x, edge_index):
        return F.relu(self.conv1(x, edge_index))

    def predict_edges(self, node_emb, src_nodes, dst_nodes, edge_attr):
        src_emb = node_emb[src_nodes]
        dst_emb = node_emb[dst_nodes]
        return self.edge_regressor(torch.cat([src_emb, dst_emb, edge_attr], dim=1)).squeeze()


def minutes_to_risk_score(minutes: float) -> float:
    """Convert predicted delay minutes to a 0-100 risk score for the gauge."""
    # Linear mapping: 0 min -> 0,  90 min -> 100 (cap at 100)
    return round(min(100.0, minutes * 100.0 / 90.0), 1)


app = FastAPI(title="FlightGuard GNN Regression Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

print("Loading model and lookup tables...")

try:
    airport_classes = np.load('data/processed/airport_classes.npy', allow_pickle=True)
    airline_classes = np.load('data/processed/airline_classes.npy', allow_pickle=True)

    airport_encoder = LabelEncoder()
    airport_encoder.classes_ = airport_classes
    airline_encoder = LabelEncoder()
    airline_encoder.classes_ = airline_classes

    graph_data = torch.load('data/processed/flight_graph.pt', weights_only=False)
    model = FlightDelayGNN(node_in_channels=4, edge_in_channels=9, hidden_channels=64)

    try:
        state_dict = torch.load('data/models/gnn_delay_model.pth', weights_only=True)
    except Exception:
        state_dict = torch.load('data/models/gnn_delay_model.pth')

    model.load_state_dict(state_dict)
    model.eval()

    with torch.no_grad():
        base_node_emb = model.get_node_embeddings(graph_data.x, graph_data.edge_index)

    with open('data/processed/airline_delay_rates.json') as f:
        airline_delay_rates = json.load(f)
    with open('data/processed/route_delay_rates.json') as f:
        route_delay_rates = json.load(f)
    with open('data/processed/airline_avg_delays.json') as f:
        airline_avg_delays = json.load(f)
    with open('data/processed/route_avg_delays.json') as f:
        route_avg_delays = json.load(f)
    with open('data/processed/global_delay_rate.json') as f:
        global_info = json.load(f)

    global_delay_rate      = global_info['rate']
    global_avg_delay_norm  = global_info['avg_delay_norm']

    print(f"Model loaded — regression (predicts delay in minutes)")
    print(f"  Airports : {len(airport_encoder.classes_)}")
    print(f"  Airlines : {len(airline_encoder.classes_)}")

except Exception as e:
    print(f"Error during startup: {e}")
    raise


class FlightRequest(BaseModel):
    airline: str
    origin: str
    destination: str
    departureTime: str


@app.get("/health")
def health_check():
    return {"status": "ok", "model": "regression"}


@app.post("/predict")
def predict_delay(req: FlightRequest):
    try:
        # ── Resolve airline ──────────────────────────────────────────────────
        airline_query = req.airline.lower()
        matched_airline = next(
            (a for a in airline_encoder.classes_
             if airline_query in str(a).lower() or str(a).lower() in airline_query),
            airline_encoder.classes_[0]
        )
        airline_enc = float(airline_encoder.transform([matched_airline])[0])

        # ── Resolve airports ─────────────────────────────────────────────────
        origin_val = next(
            (a for a in airport_encoder.classes_ if req.origin.lower() in str(a).lower()),
            airport_encoder.classes_[0]
        )
        dest_val = next(
            (a for a in airport_encoder.classes_ if req.destination.lower() in str(a).lower()),
            airport_encoder.classes_[0]
        )

        src_idx = torch.tensor([airport_encoder.transform([origin_val])[0]], dtype=torch.long)
        dst_idx = torch.tensor([airport_encoder.transform([dest_val])[0]],   dtype=torch.long)

        # ── Time features ────────────────────────────────────────────────────
        dt = (datetime.fromisoformat(req.departureTime.replace('Z', '+00:00'))
              if req.departureTime else datetime.now())
        hour        = dt.hour
        day_of_week = dt.weekday()
        month       = dt.month

        hour_norm  = hour / 23.0
        month_sin  = float(np.sin(2 * np.pi * month / 12))
        month_cos  = float(np.cos(2 * np.pi * month / 12))

        # ── Lookup features ──────────────────────────────────────────────────
        route_key = f"{origin_val}|{dest_val}"

        airline_delay_rate     = airline_delay_rates.get(matched_airline,  global_delay_rate)
        route_delay_rate       = route_delay_rates.get(route_key,          global_delay_rate)
        airline_avg_delay_norm = airline_avg_delays.get(matched_airline,   global_avg_delay_norm)
        route_avg_delay_norm   = route_avg_delays.get(route_key,           global_avg_delay_norm)

        # ── Build 9-feature edge vector ──────────────────────────────────────
        edge_attr = torch.tensor([[
            airline_enc,
            airline_delay_rate,
            route_delay_rate,
            airline_avg_delay_norm,
            route_avg_delay_norm,
            hour_norm,
            float(day_of_week),
            month_sin,
            month_cos,
        ]], dtype=torch.float)

        # ── Inference ─────────────────────────────────────────────────────────
        with torch.no_grad():
            raw = model.predict_edges(base_node_emb, src_idx, dst_idx, edge_attr)
            raw_val = raw.squeeze().item() if raw.dim() > 0 else raw.item()

        # Reverse log1p transform, clip to [0, ∞)
        estimated_delay = round(float(np.expm1(max(0.0, raw_val))), 1)
        risk_score      = minutes_to_risk_score(estimated_delay)

        return {
            "estimatedDelay":       estimated_delay,        # minutes (the key output)
            "riskScore":            risk_score,             # 0-100 for the gauge
            "origin_mapped":        str(origin_val),
            "dest_mapped":          str(dest_val),
            "airline_mapped":       str(matched_airline),
            "airline_delay_rate":   round(airline_delay_rate * 100, 1),
            "route_delay_rate":     round(route_delay_rate * 100, 1),
            "airline_avg_delay_min":round(airline_avg_delay_norm * global_info['max_delay'], 1),
            "route_avg_delay_min":  round(route_avg_delay_norm   * global_info['max_delay'], 1),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
