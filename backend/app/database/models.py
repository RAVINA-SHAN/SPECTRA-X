from sqlalchemy import JSON, Float, Integer, String, UniqueConstraint, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from ..config import settings

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class Packet(Base):
    __tablename__ = "packets"
    __table_args__ = (UniqueConstraint("experiment_id", "sequence_number"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    received_at: Mapped[str] = mapped_column(String(40))
    timestamp: Mapped[str] = mapped_column(String(40))
    experiment_id: Mapped[str] = mapped_column(String(64), index=True)
    sequence_number: Mapped[int] = mapped_column(Integer)
    data_source: Mapped[str] = mapped_column(String(16), index=True)
    modulation: Mapped[str] = mapped_column(String(8))
    sps: Mapped[int] = mapped_column(Integer)
    snr_db: Mapped[float] = mapped_column(Float)
    reference_ebn0_db: Mapped[float] = mapped_column(Float)
    estimated_ebn0_db: Mapped[float] = mapped_column(Float)
    estimation_error_db: Mapped[float] = mapped_column(Float)
    ber: Mapped[float | None] = mapped_column(Float, nullable=True)
    signal_power: Mapped[float | None] = mapped_column(Float, nullable=True)
    noise_power: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(16))
    warnings: Mapped[list] = mapped_column(JSON, default=list)


class Experiment(Base):
    __tablename__ = "experiments"
    experiment_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    data_source: Mapped[str] = mapped_column(String(16))
    modulation: Mapped[str] = mapped_column(String(8))
    sps: Mapped[int] = mapped_column(Integer)
    snr_db: Mapped[float] = mapped_column(Float)
    expected_packets: Mapped[int] = mapped_column(Integer, default=1)
    state: Mapped[str] = mapped_column(String(16), default="pending")
    created_at: Mapped[str] = mapped_column(String(40))
    completed_at: Mapped[str | None] = mapped_column(String(40), nullable=True)


class Rejection(Base):
    __tablename__ = "rejections"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    received_at: Mapped[str] = mapped_column(String(40))
    reason: Mapped[str] = mapped_column(String(500))
