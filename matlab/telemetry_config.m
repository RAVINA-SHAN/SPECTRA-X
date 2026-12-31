function cfg = telemetry_config()
%TELEMETRY_CONFIG Connection settings. The API key is read from the environment, never stored here.
%   setenv('SPECTRAX_URL','https://your-service.example');  setenv('SPECTRAX_API_KEY','...');
    cfg.serverUrl = getenv('SPECTRAX_URL');
    if isempty(cfg.serverUrl), cfg.serverUrl = 'http://localhost:8000'; end
    cfg.apiKey     = getenv('SPECTRAX_API_KEY');
    cfg.timeout    = 60;           % seconds; a sleeping free host can be slow to wake
    cfg.maxRetries = 4;
    cfg.dataSource = 'simulation'; % 'simulation' or 'hardware'
end
