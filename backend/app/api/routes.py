import csv
import html
import io
import os
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, Response
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database.models import Experiment, Packet, Rejection, SessionLocal
from ..schemas.telemetry import ExperimentIn, Source, TelemetryIn
from ..services import analysis
from ..services.live import hub
from ..services.telemetry import Rejected, as_dict, ingest, now

router = APIRouter()
MAX_BODY = 8192


def get_db():
    with SessionLocal() as db:
        yield db


def require_key(x_api_key: str = Header(default="")):
    if settings.api_key and not secrets.compare_digest(x_api_key.encode(), settings.api_key.encode()):
        raise HTTPException(401, "missing or wrong X-API-Key")


def reject(db: Session, reason: str, code: int):
    db.rollback()
    db.add(Rejection(received_at=now(), reason=reason[:500]))
    db.commit()
    raise HTTPException(code, reason)


@router.get("/api/health")
def health():
    return {"status": "ok", "commit": os.getenv("RENDER_GIT_COMMIT", "local"),
            "demo_allowed": settings.allow_demo, "auth_required": bool(settings.api_key),
            "clients": len(hub.clients)}


@router.post("/api/telemetry", status_code=201, dependencies=[Depends(require_key)])
async def receive(request: Request, db: Session = Depends(get_db)):
    body = await request.body()
    if len(body) > MAX_BODY:
        reject(db, "packet too large", 413)
    try:
        packet = TelemetryIn.model_validate_json(body)
    except ValidationError as exc:
        reason = "; ".join(f"{'.'.join(map(str, e['loc'])) or 'body'}: {e['msg']}" for e in exc.errors())
        reject(db, reason, 422)
    try:
        saved = ingest(db, packet)
    except Rejected as exc:
        reject(db, str(exc), 409)
    await hub.broadcast({"type": "packet", "data": saved})
    return saved


def query_packets(db: Session, source: str, experiment_id: str | None = None):
    q = select(Packet).where(Packet.data_source == source).order_by(Packet.id)
    if experiment_id:
        q = q.where(Packet.experiment_id == experiment_id)
    return db.scalars(q).all()


@router.get("/api/telemetry")
def history(source: Source = "simulation", limit: int = Query(5000, ge=1, le=100_000), db: Session = Depends(get_db)):
    q = select(Packet).where(Packet.data_source == source).order_by(Packet.id.desc()).limit(limit)
    total = db.scalar(select(func.count()).select_from(Packet).where(Packet.data_source == source))
    return {"total": total, "items": [as_dict(p) for p in reversed(db.scalars(q).all())]}


@router.get("/api/rejections")
def rejections(db: Session = Depends(get_db)):
    q = select(Rejection).order_by(Rejection.id.desc()).limit(50)
    return [as_dict(r) for r in db.scalars(q)]


@router.get("/api/experiments")
def experiments(source: Source = "simulation", db: Session = Depends(get_db)):
    counts = dict(db.execute(select(Packet.experiment_id, func.count()).group_by(Packet.experiment_id)).all())
    q = select(Experiment).where(Experiment.data_source == source).order_by(Experiment.created_at.desc())
    return [{**as_dict(e), "received": counts.get(e.experiment_id, 0)} for e in db.scalars(q)]


@router.post("/api/experiments", status_code=201, dependencies=[Depends(require_key)])
def create_experiment(body: ExperimentIn, db: Session = Depends(get_db)):
    if body.data_source == "demo" and not settings.allow_demo:
        raise HTTPException(409, "demo data is disabled on this server")
    if db.get(Experiment, body.experiment_id):
        raise HTTPException(409, "experiment_id already exists")
    exp = Experiment(**body.model_dump(), state="pending", created_at=now())
    db.add(exp)
    db.commit()
    return as_dict(exp)


@router.post("/api/experiments/{experiment_id}/complete", dependencies=[Depends(require_key)])
async def complete(experiment_id: str, db: Session = Depends(get_db)):
    exp = db.get(Experiment, experiment_id)
    if not exp:
        raise HTTPException(404, "unknown experiment")
    exp.state, exp.completed_at = "completed", now()
    db.commit()
    await hub.broadcast({"type": "experiment", "data": as_dict(exp)})
    return as_dict(exp)


@router.get("/api/analysis")
def analyse(source: Source = "simulation", db: Session = Depends(get_db)):
    packets = query_packets(db, source)
    return {
        "overall": analysis.metrics([p.estimation_error_db for p in packets]),
        "by_modulation": analysis.grouped(packets, ("modulation",)),
        "by_sps": analysis.grouped(packets, ("sps",)),
        "by_snr": analysis.grouped(packets, ("snr_db",)),
        "by_combination": analysis.grouped(packets, ("modulation", "sps", "snr_db")),
    }


@router.get("/api/export.csv")
def export_csv(source: Source = "simulation", experiment_id: str | None = None, db: Session = Depends(get_db)):
    out = io.StringIO()
    writer = csv.writer(out)
    columns = [c.name for c in Packet.__table__.columns]
    writer.writerow(columns)
    for p in query_packets(db, source, experiment_id):
        writer.writerow(["|".join(v) if isinstance(v, list) else v for v in (getattr(p, c) for c in columns)])
    return Response(out.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="spectra_x_{source}.csv"'})


@router.get("/api/report", response_class=HTMLResponse)
def report(source: Source = "simulation", db: Session = Depends(get_db)):
    packets = query_packets(db, source)
    rows = "".join(
        "<tr>" + "".join(f"<td>{html.escape(str(v))}</td>" for v in (
            g["modulation"], g["sps"], g["snr_db"], g["count"], f"{g['mae']:.3f}", f"{g['rmse']:.3f}",
            f"{g['max_abs']:.3f}", f"{g['bias']:+.3f}")) + "</tr>"
        for g in analysis.grouped(packets, ("modulation", "sps", "snr_db")))
    label = "<h2>DEMO DATA - NOT MEASUREMENTS</h2>" if source == "demo" else ""
    return ("<!doctype html><meta charset=utf-8><title>SPECTRA-X report</title>"
            "<style>body{font-family:sans-serif}td,th{border:1px solid #999;padding:4px 10px}"
            "table{border-collapse:collapse}</style>"
            f"<h1>SPECTRA-X experiment report</h1>{label}<p>Source: {source}. Packets: {len(packets)}. "
            "Errors in dB (estimated minus reference).</p><table><tr><th>Modulation<th>SPS<th>SNR<th>N"
            f"<th>MAE<th>RMSE<th>Max<th>Bias</tr>{rows}</table>")


@router.websocket("/ws/telemetry")
async def live(ws: WebSocket):
    await hub.connect(ws)
    try:
        while True:
            if await ws.receive_text() == "ping":
                await ws.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        hub.disconnect(ws)
