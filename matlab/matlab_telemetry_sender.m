function failed = matlab_telemetry_sender(results, runId, cfg)
%MATLAB_TELEMETRY_SENDER Send simulation results (one experiment, a batch, or live).
%   results : struct array produced by YOUR simulation. Required fields:
%               modulation ('BPSK'|'QPSK'|'PCMFM'), sps (8|10), snr_db, estimated_ebn0_db
%             Optional: reference_ebn0_db, ber, signal_power, noise_power
%             Missing optional measurements are sent as empty, never filled in.
%   runId   : short text that makes experiment IDs unique, e.g. 'run01'
%   failed  : number of experiments that could not be sent completely
%
%   Batch : matlab_telemetry_sender(results, 'run01')
%   Live  : call inside your simulation loop with one element; use a new runId per simulation run.
%           Elements sharing modulation/sps/SNR in one call are numbered as trials.
%
%   If reference_ebn0_db is absent it is calculated as SNR + 10*log10(sps/bitsPerSymbol).
%   That is only valid when SNR is per complex sample over the full sampling bandwidth.
    if nargin < 3, cfg = telemetry_config(); end
    required = {'modulation','sps','snr_db','estimated_ebn0_db'};
    missing = required(~isfield(results, required));
    assert(isempty(missing), 'spectrax:fields', 'results is missing: %s', strjoin(missing, ', '));

    keys = arrayfun(@(r) sprintf('%s-%s-S%d-%sdB', runId, upper(char(r.modulation)), r.sps, ...
        strrep(num2str(r.snr_db), '-', 'm')), results, 'UniformOutput', false);
    [ids, ~, group] = unique(keys);
    failed = 0;
    for g = 1:numel(ids)
        rows = results(group == g);
        try
            for k = 1:numel(rows)
                send_telemetry('/api/telemetry', make_packet(rows(k), ids{g}, cfg), cfg);
            end
            % A single-element call is treated as live: the caller marks completion.
            if numel(rows) > 1 || numel(results) > 1
                send_telemetry(['/api/experiments/' ids{g} '/complete'], struct(), cfg);
            end
            fprintf('Sent %s (%d packet(s))\n', ids{g}, numel(rows));
        catch err
            failed = failed + 1;
            fprintf(2, 'FAILED %s: %s\n', ids{g}, err.message);
        end
    end
    fprintf('Done: %d of %d experiments failed.\n', failed, numel(ids));
end

function p = make_packet(r, id, cfg)
    persistent seq
    if isempty(seq), seq = containers.Map(); end
    if isKey(seq, id), n = seq(id) + 1; else, n = 0; end
    seq(id) = n;
    mod = upper(char(r.modulation));
    bits = 1 + strcmp(mod, 'QPSK');
    if isfield(r, 'reference_ebn0_db') && ~isempty(r.reference_ebn0_db)
        ref = r.reference_ebn0_db;
    else
        ref = r.snr_db + 10*log10(double(r.sps)/bits);
    end
    t = datetime('now', 'TimeZone', 'UTC', 'Format', 'yyyy-MM-dd''T''HH:mm:ss.SSS''Z''');
    p = struct('timestamp', char(t), 'experiment_id', id, 'sequence_number', n, ...
        'data_source', cfg.dataSource, 'modulation', mod, 'sps', r.sps, 'snr_db', r.snr_db, ...
        'reference_ebn0_db', ref, 'estimated_ebn0_db', r.estimated_ebn0_db);
    for f = {'ber','signal_power','noise_power'}
        if isfield(r, f{1}) && ~isempty(r.(f{1})) && isfinite(r.(f{1}))
            p.(f{1}) = r.(f{1});
        end
    end
end
