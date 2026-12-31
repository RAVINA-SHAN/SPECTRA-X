function reply = send_telemetry(path, payload, cfg)
%SEND_TELEMETRY POST one JSON message with retry and exponential backoff.
%   reply = send_telemetry('/api/telemetry', packet, telemetry_config())
%   HTTP 409 (for example a resend of a packet already stored) and 4xx errors are not retried.
    opts = weboptions('MediaType','application/json', 'Timeout',cfg.timeout, ...
        'RequestMethod','post', 'HeaderFields',{'X-API-Key', cfg.apiKey});
    url = [regexprep(cfg.serverUrl, '/+$', '') path];
    body = jsonencode(payload);
    for attempt = 1:cfg.maxRetries
        try
            reply = webwrite(url, body, opts);
            return
        catch err
            % The first try was stored but its reply was lost: the resend is a duplicate.
            if attempt > 1 && contains(err.identifier, 'HTTP409')
                reply = struct();
                return
            end
            clientError = ~isempty(regexp(err.identifier, 'HTTP4\d\d', 'once'));
            if clientError || attempt == cfg.maxRetries
                rethrow(err)
            end
            warning('spectrax:retry', 'Send failed (%s). Retry %d.', err.message, attempt);
            pause(2^(attempt-1));
        end
    end
end
