function r = my_trial(sps, snrDb)
% Baseline test: QPSK + noise with an M2M4 estimator (not your VMD method)
N = 2000;
s = ((2*randi([0 1],1,N)-1) + 1j*(2*randi([0 1],1,N)-1)) / sqrt(2);
x = repelem(s, sps);
y = x + sqrt(10^(-snrDb/10)/2) * (randn(size(x)) + 1j*randn(size(x)));
M2 = mean(abs(y).^2);
M4 = mean(abs(y).^4);
S = sqrt(max(2*M2^2 - M4, eps));
Pn = max(M2 - S, eps);
r = struct('modulation','QPSK', 'sps',sps, 'snr_db',snrDb, ...
    'estimated_ebn0_db', 10*log10(S/Pn) + 10*log10(sps/2), ...
    'signal_power',S, 'noise_power',Pn);
end