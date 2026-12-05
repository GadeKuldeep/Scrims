import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const STORAGE_KEY = 'scrims_keepalive_logs';

export default function KeepAlivePage() {
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [intervalMs, setIntervalMs] = useState(THREE_HOURS_MS);
  const [status, setStatus] = useState('CHECKING'); // 'ONLINE' | 'CHECKING' | 'OFFLINE'
  const [pinging, setPinging] = useState(false);
  const [lastPingAt, setLastPingAt] = useState(null);
  const [nextPingAt, setNextPingAt] = useState(() => Date.now() + THREE_HOURS_MS);
  const [countdown, setCountdown] = useState('03:00:00');
  const [lastResponse, setLastResponse] = useState(null);
  const [logs, setLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const intervalRef = useRef(null);

  const sendPing = useCallback(async (trigger = 'AUTO') => {
    setPinging(true);
    setStatus(prev => (prev === 'ONLINE' ? 'ONLINE' : 'CHECKING'));
    const started = performance.now();

    try {
      const res = await api.get('/health', { timeout: 30000 });
      const latency = Math.round(performance.now() - started);
      const now = new Date();

      setStatus('ONLINE');
      setLastPingAt(now.toISOString());
      setNextPingAt(Date.now() + intervalMs);
      setLastResponse({
        latency,
        service: res.data?.service || 'SCRIMS API',
        cluster: res.data?.cluster || 'Asia-S1',
        timeIST: res.data?.timeIST || now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        version: res.data?.version || '2.4.0'
      });

      const entry = {
        id: Date.now(),
        timestamp: now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        trigger,
        status: 'ONLINE',
        httpStatus: res.status || 200,
        latencyMs: latency
      };

      setLogs(prev => {
        const next = [entry, ...prev].slice(0, 25);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    } catch (err) {
      const latency = Math.round(performance.now() - started);
      const now = new Date();
      setStatus('OFFLINE');
      setLastPingAt(now.toISOString());
      setNextPingAt(Date.now() + intervalMs);

      const entry = {
        id: Date.now(),
        timestamp: now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        trigger,
        status: 'ERROR',
        httpStatus: err.response?.status || 0,
        latencyMs: latency
      };

      setLogs(prev => {
        const next = [entry, ...prev].slice(0, 25);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } finally {
      setPinging(false);
    }
  }, [intervalMs]);

  // Initial ping on mount
  useEffect(() => {
    sendPing('INITIAL');
  }, [sendPing]);

  // Scheduled auto-ping timer (default every 3 hours)
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (!autoEnabled) return;

    setNextPingAt(Date.now() + intervalMs);
    intervalRef.current = setInterval(() => {
      sendPing('SCHEDULED');
    }, intervalMs);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoEnabled, intervalMs, sendPing]);

  // Ticking countdown timer (HH:MM:SS)
  useEffect(() => {
    if (!autoEnabled) {
      setCountdown('PAUSED');
      return;
    }

    const tick = () => {
      const diff = Math.max(0, nextPingAt - Date.now());
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdown(
        `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [autoEnabled, nextPingAt]);

  const clearLogs = () => {
    setLogs([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-margin-mobile md:px-margin bg-background text-on-surface">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant/30">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full ${
                status === 'ONLINE' ? 'bg-emerald-400 animate-pulse' : status === 'CHECKING' ? 'bg-amber-400 animate-ping' : 'bg-error'
              }`} />
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Backend Server Heartbeat Monitor
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold uppercase tracking-tight text-on-surface">
              Server Keep-Alive
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Automatically sends a lightweight health request every 3 hours while this page is open to keep the backend active.
            </p>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-xs font-bold uppercase text-on-surface border border-outline-variant/40 self-start"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-surface-container border border-outline-variant/40 shadow-lg">
            <span className="text-xs font-semibold uppercase text-on-surface-variant block">Server Status</span>
            <div className="mt-2 flex items-center gap-2">
              <span className={`text-2xl font-extrabold uppercase ${
                status === 'ONLINE' ? 'text-emerald-400' : status === 'CHECKING' ? 'text-amber-400' : 'text-error'
              }`}>
                {status}
              </span>
            </div>
            <span className="text-xs text-on-surface-variant mt-1 block">
              {lastResponse ? `Latency: ${lastResponse.latency} ms` : 'Waiting for response...'}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-surface-container border border-outline-variant/40 shadow-lg">
            <span className="text-xs font-semibold uppercase text-on-surface-variant block">Next Scheduled Ping</span>
            <span className="text-2xl font-extrabold font-mono text-primary mt-2 block">
              {countdown}
            </span>
            <span className="text-xs text-on-surface-variant mt-1 block">
              {autoEnabled ? 'Auto-ping active' : 'Auto-ping paused'}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-surface-container border border-outline-variant/40 shadow-lg">
            <span className="text-xs font-semibold uppercase text-on-surface-variant block">Last Ping (IST)</span>
            <span className="text-sm font-bold text-on-surface mt-2 block">
              {lastPingAt ? new Date(lastPingAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Pending...'}
            </span>
            <span className="text-xs text-on-surface-variant mt-1 block">
              Endpoint: GET /api/health
            </span>
          </div>
        </div>

        {/* Controls Panel */}
        <div className="rounded-2xl bg-surface-container border border-outline-variant/40 p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => setAutoEnabled(e.target.checked)}
                className="w-4 h-4 accent-primary cursor-pointer"
              />
              <span className="text-sm font-bold text-on-surface">Enable Auto-Ping</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-semibold text-on-surface-variant">Interval:</span>
              <select
                value={intervalMs}
                onChange={(e) => setIntervalMs(Number(e.target.value))}
                className="h-9 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/40 text-xs font-bold cursor-pointer"
              >
                <option value={THREE_HOURS_MS}>Every 3 Hours (Default)</option>
                <option value={60 * 60 * 1000}>Every 1 Hour</option>
                <option value={14 * 60 * 1000}>Every 14 Minutes (Render Anti-Sleep)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => sendPing('MANUAL')}
            disabled={pinging}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-[18px] ${pinging ? 'animate-spin' : ''}`}>
              {pinging ? 'sync' : 'bolt'}
            </span>
            <span>{pinging ? 'Pinging...' : 'Ping Server Now'}</span>
          </button>
        </div>

        {/* Helpful Note on Render Free Tier */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-primary/30 text-xs text-on-surface-variant leading-relaxed">
          <strong className="text-on-surface">Note:</strong> Keep this browser tab open for the 3-hour timer to fire automatically. Note that Render&apos;s free plan spins down after 15 minutes of complete inactivity — if you want zero sleep 24/7 even when your browser is closed, you can switch the interval above to <strong>14 Minutes</strong> or point a free external monitor (like UptimeRobot or cron-job.org) at your Render <code className="text-primary font-mono">/api/health</code> URL.
        </div>

        {/* Ping Log History */}
        <div className="rounded-2xl bg-surface-container border border-outline-variant/40 overflow-hidden shadow-xl">
          <div className="p-4 bg-surface-container-high border-b border-outline-variant/30 flex items-center justify-between">
            <span className="text-sm font-bold uppercase text-on-surface">Ping History ({logs.length})</span>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={clearLogs}
                className="text-xs font-bold uppercase text-on-surface-variant hover:text-error cursor-pointer"
              >
                Clear Logs
              </button>
            )}
          </div>

          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-container-low border-b border-outline-variant/20 text-[11px] uppercase text-on-surface-variant">
                <tr>
                  <th className="py-2.5 px-4">Time (IST)</th>
                  <th className="py-2.5 px-4">Trigger</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">HTTP</th>
                  <th className="py-2.5 px-4 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-on-surface-variant">
                      No pings recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-surface-container-high/50">
                      <td className="py-2.5 px-4 text-xs font-mono">{log.timestamp}</td>
                      <td className="py-2.5 px-4 text-xs font-bold uppercase text-on-surface-variant">{log.trigger}</td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          log.status === 'ONLINE' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-error/20 text-error'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-mono">{log.httpStatus || '-'}</td>
                      <td className="py-2.5 px-4 text-right text-xs font-mono font-bold text-primary">{log.latencyMs} ms</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
