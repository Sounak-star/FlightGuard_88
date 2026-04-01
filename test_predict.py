import requests
import json

url = "http://localhost:8000/predict"
data = {
    "airline": "IndiGo",
    "origin": "Delhi",
    "destination": "Trivandrum",
    "departureTime": "2026-03-31T20:10:00Z"
}

headers = {'Content-type': 'application/json'}
try:
    response = requests.post(url, data=json.dumps(data), headers=headers)
    print(response.status_code)
    print(response.json())
except Exception as e:
    print("Error:", e)
