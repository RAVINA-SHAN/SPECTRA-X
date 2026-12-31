"""Send SYNTHETIC packets for all 60 combinations, always tagged data_source=demo.

For interface testing only. The server must run with ALLOW_DEMO=true.
Usage: python tools/demo_sender.py [server_url] [packets_per_combination]
"""
import json
import os
import random
import sys
import urllib.request
from datetime import datetime, timezone
from math import log10

url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
repeats = int(sys.argv[2]) if len(sys.argv) > 2 else 3
random.seed(1)


def post(path, body):
    req = urllib.request.Request(url + path, json.dumps(body).encode(),
                                 {"Content-Type": "application/json", "X-API-Key": os.getenv("API_KEY", "")})
    urllib.request.urlopen(req, timeout=10).read()


run = datetime.now().strftime("%H%M%S")
for mod, bits in (("BPSK", 1), ("QPSK", 2), ("PCMFM", 1)):
    for sps in (8, 10):
        for snr in range(2, 21, 2):
            exp = f"DEMO{run}-{mod}-S{sps}-{snr}dB"
            post("/api/experiments", {"experiment_id": exp, "modulation": mod, "sps": sps, "snr_db": snr,
                                      "expected_packets": repeats, "data_source": "demo"})
            ref = snr + 10 * log10(sps / bits)
            for i in range(repeats):
                post("/api/telemetry", {
                    "timestamp": datetime.now(timezone.utc).isoformat(), "experiment_id": exp, "sequence_number": i,
                    "data_source": "demo", "modulation": mod, "sps": sps, "snr_db": snr, "reference_ebn0_db": ref,
                    "estimated_ebn0_db": ref + random.gauss(0, 0.3), "ber": 10 ** (-1 - snr / 5),
                    "signal_power": 1.0, "noise_power": 10 ** (-snr / 10)})
print("Sent demo packets for 60 combinations.")
