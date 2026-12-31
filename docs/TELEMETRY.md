# Telemetry format

`POST /api/telemetry` with header `X-API-Key`, one JSON object, at most 8 KB. Unknown fields are rejected.
To change the schema edit `backend/app/schemas/telemetry.py` (and `database/models.py` for stored fields).

| Field | Type | Required | Meaning |
|---|---|---|---|
| timestamp | ISO-8601 with time zone | yes | When the result was produced |
| experiment_id | 1-64 of A-Z a-z 0-9 _ . - | yes | Groups packets of one modulation/SPS/SNR run |
| sequence_number | integer >= 0 | yes | Unique within the experiment; gaps and reordering are flagged |
| data_source | simulation, hardware, demo | no (simulation) | Demo is refused unless ALLOW_DEMO=true |
| modulation | BPSK, QPSK, PCMFM | yes | |
| sps | 8, 10 | yes | Samples per symbol |
| snr_db | number | yes | Reference: SNR set in the simulation |
| reference_ebn0_db | number | yes | Reference: true Eb/N0 |
| estimated_ebn0_db | number | yes | Output of your estimator |
| estimation_error_db | number | no | Server calculates estimated - reference; a conflicting value is rejected |
| ber | 0-1 | no | Measured |
| signal_power, noise_power | >= 0 | no | Measured, linear units |
| status | RUNNING, COMPLETED, ERROR | no (RUNNING) | |

## Eb/N0 cross-check
With SNR per complex sample: `Eb/N0 = SNR + 10*log10(SPS / bits_per_symbol)` (PCMFM and BPSK 1 bit, QPSK 2).
A reference more than 0.1 dB away is stored with a warning. If your SNR is defined differently, set `REFERENCE_CHECK=off`.

## Live feed
WebSocket `/ws/telemetry` sends `{"type":"packet","data":{...}}`; send `ping` to get `pong`.
