"""Stream one SYNTHETIC packet per second (data_source=demo). Ctrl+C to stop.

The server must run with ALLOW_DEMO=true.
Usage: python tools/demo_live.py [server_url] [seconds]
"""
import json
import os
import random
import sys
import time
import urllib.request
from datetime import datetime, timezone
from math import log10

url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
seconds = int(sys.argv[2]) if len(sys.argv) > 2 else 3600
exp = f"DEMOLIVE-{datetime.now():%H%M%S}"
ref = 10 + 10 * log10(8 / 2)
start = time.monotonic()

for n in range(seconds):
    body = {"timestamp": datetime.now(timezone.utc).isoformat(), "experiment_id": exp, "sequence_number": n,
            "data_source": "demo", "modulation": "QPSK", "sps": 8, "snr_db": 10, "reference_ebn0_db": ref,
            "estimated_ebn0_db": ref + random.gauss(0, 0.3), "signal_power": 1.0,
            "noise_power": 0.1 * random.uniform(0.9, 1.1)}
    req = urllib.request.Request(url + "/api/telemetry", json.dumps(body).encode(),
                                 {"Content-Type": "application/json", "X-API-Key": os.getenv("API_KEY", "")})
    try:
        urllib.request.urlopen(req, timeout=5).read()
        print(f"sent {n}")
    except OSError as exc:
        print(f"packet {n} failed: {exc}")
    time.sleep(max(0, start + n + 1 - time.monotonic()))
