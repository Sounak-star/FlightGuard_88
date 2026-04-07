"""
FlightGuard – GNN Delay REGRESSION Model
Target : delay_minutes (continuous, 0–120)
Loss   : HuberLoss on log1p-scaled target (robust to outliers, handles zero-heavy data)
Output : predicted delay in minutes (expm1 applied at inference)
"""
import pandas as pd
import numpy as np
import torch
import torch.nn.functional as F
from torch.nn import Linear, Sequential, ReLU, HuberLoss
from torch_geometric.data import Data
from torch_geometric.nn import SAGEConv
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import mean_absolute_error
import os, json

print("--- FlightGuard GNN Regression Training ---")

# ── 1. DATA ───────────────────────────────────────────────────────────────────
df = pd.read_csv('data/processed/Indian_Flights_With_Delays.csv', low_memory=False)
df['hour']        = df['scheduledDepartureTime'].apply(
    lambda t: int(str(t).split(':')[0]) if pd.notna(t) and ':' in str(t) else 12)
df['day_of_week'] = pd.to_datetime(df['date']).dt.dayofweek
df['month']       = pd.to_datetime(df['date']).dt.month

print(f"Loaded {len(df):,} flights  |  "
      f"Delayed: {df['delay_minutes'].gt(0).sum():,} ({df['delay_minutes'].gt(0).mean()*100:.1f}%)")
print(f"Delay stats (delayed only): "
      f"median={df[df['delay_minutes']>0]['delay_minutes'].median():.0f} min  "
      f"mean={df[df['delay_minutes']>0]['delay_minutes'].mean():.0f} min  "
      f"max={df['delay_minutes'].max():.0f} min")

# ── 2. ENCODERS ───────────────────────────────────────────────────────────────
all_airports = pd.concat([df['origin'], df['destination']]).unique()
airport_encoder = LabelEncoder()
airport_encoder.fit(all_airports)

airline_encoder = LabelEncoder()
df['airline_encoded'] = airline_encoder.fit_transform(df['airline'])

# ── 3. EDGE FEATURES (9 features) ─────────────────────────────────────────────
# Key regression signals: average delay MINUTES per airline and per route

# Delay rate (% flights delayed)
airline_delay_rate = df.groupby('airline')['delay_minutes'].apply(lambda x: (x > 0).mean())
route_delay_rate   = df.groupby(['origin','destination'])['delay_minutes'].apply(lambda x: (x > 0).mean())

# Average delay in minutes (ALL flights, including zeros) – direct regression signal
airline_avg_delay  = df.groupby('airline')['delay_minutes'].mean()
route_avg_delay    = df.groupby(['origin','destination'])['delay_minutes'].mean()

df['airline_delay_rate'] = df['airline'].map(airline_delay_rate)
df['route_delay_rate']   = df.set_index(['origin','destination']).index.map(route_delay_rate)
df['airline_avg_delay']  = df['airline'].map(airline_avg_delay)
df['route_avg_delay']    = df.set_index(['origin','destination']).index.map(route_avg_delay)

# Normalize avg_delay to [0,1] range
max_avg_delay = df['delay_minutes'].max()  # 120
df['airline_avg_delay_norm'] = df['airline_avg_delay'] / max_avg_delay
df['route_avg_delay_norm']   = df['route_avg_delay'] / max_avg_delay

df['hour_norm']   = df['hour'] / 23.0
df['month_sin']   = np.sin(2 * np.pi * df['month'] / 12)
df['month_cos']   = np.cos(2 * np.pi * df['month'] / 12)

EDGE_FEATURES = [
    'airline_encoded',
    'airline_delay_rate',
    'route_delay_rate',
    'airline_avg_delay_norm',   # KEY: typical delay severity per airline
    'route_avg_delay_norm',     # KEY: typical delay severity per route
    'hour_norm',
    'day_of_week',
    'month_sin',
    'month_cos',
]
EDGE_IN = len(EDGE_FEATURES)  # 9
print(f"Edge features ({EDGE_IN}): {EDGE_FEATURES}")

# ── 4. NODE FEATURES (4 features) ────────────────────────────────────────────
origin_counts  = df.groupby('origin').size().rename('origin_traffic')
dest_counts    = df.groupby('destination').size().rename('dest_traffic')
origin_delay_r = df.groupby('origin')['delay_minutes'].apply(lambda x: (x>0).mean()).rename('origin_delay_rate')
dest_delay_r   = df.groupby('destination')['delay_minutes'].apply(lambda x: (x>0).mean()).rename('dest_delay_rate')

airport_df = pd.DataFrame(index=all_airports)
airport_df = airport_df.join(origin_counts, how='left').fillna(0)
airport_df = airport_df.join(dest_counts,   how='left').fillna(0)
airport_df = airport_df.join(origin_delay_r,how='left').fillna(0)
airport_df = airport_df.join(dest_delay_r,  how='left').fillna(0)
airport_df['degree'] = airport_df['origin_traffic'] + airport_df['dest_traffic']
for col in ['origin_traffic','dest_traffic','degree']:
    airport_df[col] /= airport_df[col].max()

x      = torch.tensor(airport_df.loc[airport_encoder.classes_][
    ['origin_traffic','origin_delay_rate','dest_delay_rate','degree']].values, dtype=torch.float)
NODE_IN = x.shape[1]  # 4
print(f"Node feature matrix: {x.shape}")

# ── 5. BUILD GRAPH ────────────────────────────────────────────────────────────
edge_index = torch.tensor(np.array([
    airport_encoder.transform(df['origin']),
    airport_encoder.transform(df['destination'])
]), dtype=torch.long)

edge_attr = torch.tensor(df[EDGE_FEATURES].values.astype(np.float32), dtype=torch.float)

# REGRESSION target: log1p(delay_minutes) – compresses 0-120 to 0-4.8,
# makes the heavy zero-mass more manageable for MSE-style losses
y_raw = df['delay_minutes'].values.astype(np.float32)
y     = torch.tensor(np.log1p(y_raw), dtype=torch.float)

graph_data = Data(x=x, edge_index=edge_index, edge_attr=edge_attr, y=y)
print(f"Graph: {graph_data.num_nodes} airports, {graph_data.num_edges} flights")

# ── 6. TRAIN / TEST SPLIT ─────────────────────────────────────────────────────
perm       = torch.randperm(graph_data.num_edges)
train_size = int(len(perm) * 0.8)
train_mask = torch.zeros(graph_data.num_edges, dtype=torch.bool)
test_mask  = torch.zeros(graph_data.num_edges, dtype=torch.bool)
train_mask[perm[:train_size]]  = True
test_mask[perm[train_size:]]   = True
graph_data.train_mask = train_mask
graph_data.test_mask  = test_mask
print(f"Train: {train_mask.sum():,}  |  Test: {test_mask.sum():,}")

# ── 7. BALANCED BATCH SAMPLING ────────────────────────────────────────────────
# 88% of flights have 0 delay. Without balancing the model would just predict 0.
# We oversample delayed flights so each batch sees 50% delayed / 50% on-time.
delayed_mask  = train_mask & (torch.tensor(y_raw) > 0)
ontime_mask   = train_mask & (torch.tensor(y_raw) == 0)
delayed_idx   = delayed_mask.nonzero(as_tuple=True)[0]
ontime_idx    = ontime_mask.nonzero(as_tuple=True)[0]
BATCH_SIZE    = len(delayed_idx)   # all delayed + equal on-time per step
print(f"Balanced batch: {BATCH_SIZE:,} delayed + {BATCH_SIZE:,} on-time per step")

# ── 8. GNN ARCHITECTURE ───────────────────────────────────────────────────────
class FlightDelayGNN(torch.nn.Module):
    """
    1-layer SAGEConv + deep edge MLP for delay regression.
    Outputs a single scalar (log1p delay minutes).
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


model     = FlightDelayGNN(node_in_channels=NODE_IN, edge_in_channels=EDGE_IN)
optimizer = torch.optim.Adam(model.parameters(), lr=0.001, weight_decay=1e-4)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=80, eta_min=1e-5)
criterion = HuberLoss(delta=1.0)   # robust to the few very-long-delay outliers

# ── 9. TRAIN / TEST HELPERS ───────────────────────────────────────────────────
def train():
    model.train()
    optimizer.zero_grad()
    neg_sample = ontime_idx[torch.randperm(len(ontime_idx))[:BATCH_SIZE]]
    batch_idx  = torch.cat([delayed_idx, neg_sample])
    out  = model(graph_data.x, graph_data.edge_index, graph_data.edge_attr)
    loss = criterion(out[batch_idx], graph_data.y[batch_idx])
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    return loss.item()

@torch.no_grad()
def evaluate():
    model.eval()
    out     = model(graph_data.x, graph_data.edge_index, graph_data.edge_attr)
    # Convert log1p predictions back to minutes (clip negatives to 0)
    pred_min = np.expm1(np.maximum(0, out[graph_data.test_mask].numpy()))
    true_min = y_raw[graph_data.test_mask.numpy()]

    mae_all     = mean_absolute_error(true_min, pred_min)
    # MAE on delayed-only flights (the ones users actually care about)
    delayed_mask_test = true_min > 0
    mae_delayed = mean_absolute_error(true_min[delayed_mask_test], pred_min[delayed_mask_test]) if delayed_mask_test.sum() > 0 else 0
    # % of predictions within ±15 min of actual
    within15    = np.mean(np.abs(pred_min - true_min) <= 15) * 100
    return mae_all, mae_delayed, within15

# ── 10. TRAINING LOOP ─────────────────────────────────────────────────────────
EPOCHS     = 80
best_mae   = float('inf')
best_state = {k: v.clone() for k, v in model.state_dict().items()}
patience   = 15
no_improve = 0

print(f"\nTraining up to {EPOCHS} epochs (patience={patience})\n")
print(f"{'Epoch':>5}  {'Loss':>8}  {'MAE(all)':>9}  {'MAE(delayed)':>13}  {'Within±15min':>13}")
print("-" * 60)

for epoch in range(1, EPOCHS + 1):
    loss = train()
    mae_all, mae_delayed, within15 = evaluate()
    print(f"{epoch:5d}  {loss:8.4f}  {mae_all:9.2f}  {mae_delayed:13.2f}  {within15:12.1f}%")
    scheduler.step()

    if mae_delayed < best_mae:
        best_mae   = mae_delayed
        best_state = {k: v.clone() for k, v in model.state_dict().items()}
        no_improve = 0
    else:
        no_improve += 1
        if no_improve >= patience:
            print(f"\nEarly stopping (best MAE on delayed flights = {best_mae:.2f} min)")
            break

# ── 11. SAVE ARTIFACTS ────────────────────────────────────────────────────────
os.makedirs('data/models',    exist_ok=True)
os.makedirs('data/processed', exist_ok=True)

model.load_state_dict(best_state)
torch.save(best_state, 'data/models/gnn_delay_model.pth')
torch.save(graph_data, 'data/processed/flight_graph.pt')
np.save('data/processed/airport_classes.npy', airport_encoder.classes_)
np.save('data/processed/airline_classes.npy',  airline_encoder.classes_)

with open('data/processed/edge_features.txt', 'w') as f:
    f.write('\n'.join(EDGE_FEATURES))

# Lookup tables for inference
with open('data/processed/airline_delay_rates.json', 'w') as f:
    json.dump(airline_delay_rate.to_dict(), f)
with open('data/processed/route_delay_rates.json', 'w') as f:
    json.dump({f"{k[0]}|{k[1]}": v for k, v in route_delay_rate.items()}, f)
with open('data/processed/airline_avg_delays.json', 'w') as f:
    json.dump({k: v/max_avg_delay for k, v in airline_avg_delay.items()}, f)
with open('data/processed/route_avg_delays.json', 'w') as f:
    json.dump({f"{k[0]}|{k[1]}": v/max_avg_delay for k, v in route_avg_delay.items()}, f)
with open('data/processed/global_delay_rate.json', 'w') as f:
    json.dump({
        'rate': float((df['delay_minutes'] > 0).mean()),
        'avg_delay_norm': float(df['delay_minutes'].mean() / max_avg_delay),
        'max_delay': float(max_avg_delay)
    }, f)

print(f"\nTraining complete!")
print(f"Best MAE on delayed flights : {best_mae:.2f} min")
print(f"Model type                  : regression (predicts delay in minutes)")
print(f"Model saved -> data/models/gnn_delay_model.pth")
