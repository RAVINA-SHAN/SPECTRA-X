function matlab_live_stream(trialFn, runId, durationSec, cfg)
%MATLAB_LIVE_STREAM Run one simulation trial per second and send each result.
%   trialFn     : handle to YOUR simulation; each call must process a new noise realisation and
%                 return one struct with modulation, sps, snr_db, estimated_ebn0_db (see
%                 matlab_telemetry_sender for optional fields)
%   runId       : unique per run, e.g. 'live01'
%   durationSec : how long to stream; Ctrl+C stops earlier
%
%   Example:  matlab_live_stream(@() my_trial('QPSK', 8, 10), 'live01', 300)
%   If a trial takes longer than 1 s, packets arrive at the trial's own rate.
    if nargin < 3, durationSec = 60; end
    if nargin < 4, cfg = telemetry_config(); end
    period = 1.0;
    start = tic;
    tick = 0;
    while toc(start) < durationSec
        matlab_telemetry_sender(trialFn(), runId, cfg);
        tick = tick + 1;
        % Wait for the next whole second; skip missed ones instead of bursting.
        tick = max(tick, floor(toc(start) / period));
        pause(max(0, tick * period - toc(start)));
    end
end
