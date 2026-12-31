import math
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database.models import Experiment, Packet
from ..schemas.telemetry import TelemetryIn

BITS_PER_SYMBOL = {"BPSK": 1, "QPSK": 2, "PCMFM": 1}


class Rejected(Exception):
    pass


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def expected_ebn0(snr_db: float, modulation: str, sps: int) -> float:
    return snr_db + 10 * math.log10(sps / BITS_PER_SYMBOL[modulation])


def as_dict(row) -> dict:
    return {c.name: getattr(row, c.name) for c in row.__table__.columns}


def ingest(db: Session, p: TelemetryIn) -> dict:
    if p.data_source == "demo" and not settings.allow_demo:
        raise Rejected("demo data is disabled on this server (ALLOW_DEMO=false)")
    if p.timestamp.tzinfo is None:
        raise Rejected("timestamp must include a time zone, e.g. 2026-01-01T10:00:00Z")
    error = p.estimated_ebn0_db - p.reference_ebn0_db
    if p.estimation_error_db is not None and abs(p.estimation_error_db - error) > 0.01:
        raise Rejected(f"estimation_error_db does not equal estimated - reference ({error:.3f})")

    exp = db.get(Experiment, p.experiment_id)
    if exp is None:
        exp = Experiment(experiment_id=p.experiment_id, data_source=p.data_source, modulation=p.modulation,
                         sps=p.sps, snr_db=p.snr_db, expected_packets=1, state="pending", created_at=now())
        db.add(exp)
    elif (exp.modulation, exp.sps, exp.data_source) != (p.modulation, p.sps, p.data_source) \
            or abs(exp.snr_db - p.snr_db) > 1e-6:
        raise Rejected("packet settings do not match the experiment with this experiment_id")

    last = db.scalar(select(func.max(Packet.sequence_number)).where(Packet.experiment_id == p.experiment_id))
    if db.scalar(select(Packet.id).where(Packet.experiment_id == p.experiment_id,
                                         Packet.sequence_number == p.sequence_number)):
        raise Rejected("duplicate sequence_number for this experiment")

    warnings = []
    if last is not None and p.sequence_number < last:
        warnings.append("out_of_order")
    elif last is not None and p.sequence_number > last + 1:
        warnings.append("sequence_gap")
    if settings.reference_check == "per_sample":
        want = expected_ebn0(p.snr_db, p.modulation, p.sps)
        if abs(want - p.reference_ebn0_db) > 0.1:
            warnings.append(f"reference_mismatch: expected {want:.2f} dB from SNR")

    values = p.model_dump()
    values.update(timestamp=p.timestamp.isoformat(), estimation_error_db=error)
    row = Packet(received_at=now(), warnings=warnings, **values)
    db.add(row)
    db.flush()

    count = db.scalar(select(func.count()).select_from(Packet).where(Packet.experiment_id == p.experiment_id))
    if p.status == "COMPLETED" or count >= exp.expected_packets > 1:
        exp.state, exp.completed_at = "completed", now()
    elif p.status == "ERROR":
        exp.state = "error"
    elif exp.state != "completed":
        exp.state = "running"
    db.commit()
    return as_dict(row)
