from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Modulation = Literal["BPSK", "QPSK", "PCMFM"]
Source = Literal["simulation", "hardware", "demo"]
ID_PATTERN = r"^[A-Za-z0-9_.\-]{1,64}$"


class TelemetryIn(BaseModel):
    """One telemetry packet. Field meanings are documented in docs/TELEMETRY.md."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    timestamp: datetime
    experiment_id: str = Field(pattern=ID_PATTERN)
    sequence_number: int = Field(ge=0, le=2_000_000_000)
    data_source: Source = "simulation"
    modulation: Modulation
    sps: Literal[8, 10]
    snr_db: float = Field(ge=-20, le=60)
    reference_ebn0_db: float = Field(ge=-30, le=80)
    estimated_ebn0_db: float = Field(ge=-30, le=80)
    estimation_error_db: float | None = None
    ber: float | None = Field(default=None, ge=0, le=1)
    signal_power: float | None = Field(default=None, ge=0)
    noise_power: float | None = Field(default=None, ge=0)
    status: Literal["RUNNING", "COMPLETED", "ERROR"] = "RUNNING"


class ExperimentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    experiment_id: str = Field(pattern=ID_PATTERN)
    modulation: Modulation
    sps: Literal[8, 10]
    snr_db: float = Field(ge=-20, le=60)
    expected_packets: int = Field(default=1, ge=1, le=1_000_000)
    data_source: Source = "simulation"
