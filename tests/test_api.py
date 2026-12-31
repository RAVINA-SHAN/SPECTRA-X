import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/t.db"
os.environ["API_KEY"] = "test-key"
os.environ["ALLOW_DEMO"] = "false"

import pytest
from fastapi.testclient import TestClient

from backend.app.database.models import Base, engine
from backend.app.main import app

KEY = {"X-API-Key": "test-key"}


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:
        yield c


def packet(**kw):
    base = {"timestamp": "2026-01-01T00:00:00Z", "experiment_id": "EXP001", "sequence_number": 1,
            "modulation": "BPSK", "sps": 8, "snr_db": 10, "reference_ebn0_db": 19.03,
            "estimated_ebn0_db": 18.83}
    return {**base, **kw}


def test_valid_packet_is_stored_and_broadcast(client):
    with client.websocket_connect("/ws/telemetry") as ws:
        r = client.post("/api/telemetry", json=packet(), headers=KEY)
        assert r.status_code == 201
        assert r.json()["estimation_error_db"] == pytest.approx(-0.2)
        assert r.json()["warnings"] == []
        assert ws.receive_json()["data"]["experiment_id"] == "EXP001"
    assert client.get("/api/telemetry").json()["total"] == 1


@pytest.mark.parametrize("bad,code", [
    ({"sps": 9}, 422), ({"modulation": "16QAM"}, 422), ({"ber": 2}, 422), ({"extra": 1}, 422),
    ({"timestamp": "2026-01-01T00:00:00"}, 409), ({"estimation_error_db": 3}, 409),
    ({"data_source": "demo"}, 409),
])
def test_bad_packets_rejected_and_logged(client, bad, code):
    assert client.post("/api/telemetry", json=packet(**bad), headers=KEY).status_code == code
    assert client.get("/api/telemetry").json()["total"] == 0
    assert len(client.get("/api/rejections").json()) == 1


def test_auth_duplicates_gaps_and_mismatch(client):
    assert client.post("/api/telemetry", json=packet()).status_code == 401
    client.post("/api/telemetry", json=packet(), headers=KEY)
    assert client.post("/api/telemetry", json=packet(), headers=KEY).status_code == 409
    r = client.post("/api/telemetry", json=packet(sequence_number=5, reference_ebn0_db=10), headers=KEY)
    assert r.json()["warnings"][0] == "sequence_gap"
    assert r.json()["warnings"][1].startswith("reference_mismatch")
    assert client.post("/api/telemetry", json=packet(sequence_number=6, snr_db=12), headers=KEY).status_code == 409


def test_metrics_completion_and_exports(client):
    for i, est in enumerate([20.03, 17.03]):  # errors +1 and -2
        client.post("/api/telemetry", json=packet(sequence_number=i, estimated_ebn0_db=est), headers=KEY)
    m = client.get("/api/analysis").json()["overall"]
    assert m["mae"] == pytest.approx(1.5)
    assert m["rmse"] == pytest.approx(2.5 ** 0.5)
    assert m["max_abs"] == pytest.approx(2)
    assert m["bias"] == pytest.approx(-0.5)
    assert client.post("/api/experiments/EXP001/complete", headers=KEY).json()["state"] == "completed"
    assert "EXP001" in client.get("/api/export.csv").text
    assert "SPECTRA-X" in client.get("/api/report").text
