import React, { useState, useEffect } from 'react';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function ScoreMasterDashboardPage() {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState([]);
  const [tournamentId, setTournamentId] = useState('');
  const [tournamentSlots, setTournamentSlots] = useState([]);

  const [selectedMap, setSelectedMap] = useState('Erangel');
  const [selectedSlot, setSelectedSlot] = useState(1);
  const [squadName, setSquadName] = useState('Squad #1');
  const [kills, setKills] = useState(0);
  const [placement, setPlacement] = useState(1);
  const [reason, setReason] = useState('Official Match Score Update');

  const [mapScores, setMapScores] = useState([]);
  const [scoreHistory, setScoreHistory] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadTournamentList();
  }, []);

  useEffect(() => {
    if (tournamentId) {
      loadTournamentSlots();
      loadScoresAndHistory();
    }
  }, [tournamentId, selectedMap]);

  useEffect(() => {
    const slotInfo = tournamentSlots.find(s => s.slot_number === selectedSlot);
    const existing = mapScores.find(s => s.slot_number === selectedSlot);
    if (existing) {
      setSquadName(existing.squad_name);
      setKills(existing.kills);
      setPlacement(existing.placement || 1);
    } else {
      setSquadName(slotInfo?.team_name || `Squad #${selectedSlot}`);
      setKills(0);
      setPlacement(selectedSlot <= 3 ? selectedSlot : 4);
    }
  }, [selectedSlot, mapScores, tournamentSlots]);

  const loadTournamentList = async () => {
    try {
      const res = await api.get('/tournaments');
      if (res.data?.success) {
        const list = res.data.tournaments || [];
        setTournaments(list);
        if (list.length > 0) {
          setTournamentId(list[0].id);
        }
      }
    } catch {
      setError('Failed to load tournaments.');
    } finally {
      setLoading(false);
    }
  };

  const loadTournamentSlots = async () => {
    try {
      const res = await api.get(`/tournaments/${tournamentId}`);
      if (res.data?.success) {
        setTournamentSlots(res.data.tournament.slots || []);
      }
    } catch {
      setTournamentSlots([]);
    }
  };

  const loadScoresAndHistory = async () => {
    if (!tournamentId) return;
    try {
      const [sRes, hRes] = await Promise.all([
        api.get(`/scores/${tournamentId}/map/${selectedMap}`),
        api.get(`/scores/${tournamentId}/history`)
      ]);
      if (sRes.data?.success) setMapScores(sRes.data.scores || []);
      if (hRes.data?.success) setScoreHistory(hRes.data.history || []);
    } catch {
      // ignore empty scores
    }
  };

  const calcPlacementPoints = (rank) => {
    if (Number(rank) === 1) return 10;
    if (Number(rank) === 2) return 6;
    if (Number(rank) === 3) return 2;
    return 0;
  };

  const currentKillPts = kills * 1;
  const currentPlacePts = calcPlacementPoints(placement);
  const currentTotal = currentKillPts + currentPlacePts;

  const handleSaveScore = async (e) => {
    e.preventDefault();
    if (!tournamentId) return;

    setSubmitting(true);
    setFeedback('');
    setError('');

    try {
      const res = await api.post(`/scores/${tournamentId}/score`, {
        map_name: selectedMap,
        slot_number: selectedSlot,
        squad_name: squadName.trim() || `Squad #${selectedSlot}`,
        kills,
        placement,
        reason
      });

      if (res.data?.success) {
        setFeedback(`Score saved for Slot #${selectedSlot} (${squadName}): ${currentTotal} PTS.`);
        loadScoresAndHistory();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const currentTourn = tournaments.find(t => t.id === tournamentId);
  const maxSlots = currentTourn?.max_participants || 16;

  if (loading) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Score Console...</span>
      </div>
    );
  }

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-md flex flex-col gap-space-lg">

        {/* Top Header */}
        <div className="w-full bg-surface-container-lowest rounded-2xl p-6 border border-outline-variant/30 shadow-xl flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl uppercase font-bold text-on-surface">Live Score Entry Desk</h1>
                <span className="px-2 py-0.5 rounded bg-primary/15 text-primary text-xs font-bold uppercase">
                  {user?.username}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5">
                1st: 10 pts • 2nd: 6 pts • 3rd: 2 pts • 1 pt per kill
              </p>
            </div>

            {tournaments.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-on-surface-variant uppercase font-semibold">Tournament:</span>
                <select
                  value={tournamentId}
                  onChange={(e) => setTournamentId(e.target.value)}
                  className="h-10 px-3 bg-surface-container text-on-surface rounded-xl border border-outline-variant/40 text-xs font-bold cursor-pointer"
                >
                  {tournaments.map(t => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Map Tabs */}
          <div className="pt-3 flex items-center gap-2 overflow-x-auto border-t border-outline-variant/20">
            {['Erangel', 'Livik', 'Rondo', 'Miramar'].map((map) => (
              <button
                key={map}
                type="button"
                onClick={() => setSelectedMap(map)}
                className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer ${
                  selectedMap === map
                    ? 'bg-primary text-on-primary shadow-md'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant/30'
                }`}
              >
                Map: {map}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-sm flex items-center justify-between">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} className="text-xs uppercase font-bold hover:underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-error/15 border border-error/40 text-error text-sm flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-xs uppercase font-bold hover:underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {!tournamentId ? (
          <div className="p-10 rounded-2xl bg-surface-container border border-outline-variant/30 text-center text-on-surface-variant">
            No tournaments scheduled yet. Once a tournament is created, select it here to log scores.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            {/* LEFT: SCORE FORM */}
            <section className="lg:col-span-5 flex flex-col gap-4">
              <div className="bg-surface-container rounded-xl p-4 border border-outline-variant/30 shadow-md">
                <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                  <h2 className="text-xs uppercase text-on-surface font-bold">Select Slot</h2>
                  <span className="text-xs text-primary font-bold">Slot #{selectedSlot}</span>
                </div>

                <div className="grid grid-cols-8 gap-1.5 pt-3">
                  {Array.from({ length: maxSlots }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedSlot(num)}
                      className={`py-2 rounded-lg text-center text-xs font-bold transition-all cursor-pointer ${
                        selectedSlot === num
                          ? 'bg-primary text-on-primary shadow-md'
                          : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface border border-outline-variant/30'
                      }`}
                    >
                      {num < 10 ? `0${num}` : num}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSaveScore} className="bg-surface-container rounded-xl p-6 border border-outline-variant/30 shadow-xl flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface-variant font-semibold">Squad Name (Slot #{selectedSlot})</label>
                  <input
                    type="text"
                    value={squadName}
                    onChange={(e) => setSquadName(e.target.value)}
                    required
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/40 text-sm font-bold"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs uppercase text-on-surface-variant font-semibold">Kills (1 pt each)</label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setKills(prev => Math.max(0, prev - 1))}
                      className="w-11 h-11 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 text-xl font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={kills}
                      onChange={(e) => setKills(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="flex-1 h-11 text-center bg-surface-container-low text-on-surface text-xl font-bold rounded-xl border border-outline-variant/40"
                    />
                    <button
                      type="button"
                      onClick={() => setKills(prev => prev + 1)}
                      className="w-11 h-11 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 text-xl font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs uppercase text-on-surface-variant font-semibold">Placement Rank</label>
                  <select
                    value={placement}
                    onChange={(e) => setPlacement(parseInt(e.target.value, 10))}
                    className="w-full h-11 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/40 text-sm font-bold"
                  >
                    <option value={1}>Rank 1 (+10 pts)</option>
                    <option value={2}>Rank 2 (+6 pts)</option>
                    <option value={3}>Rank 3 (+2 pts)</option>
                    {Array.from({ length: Math.max(0, maxSlots - 3) }, (_, i) => i + 4).map(r => (
                      <option key={r} value={r}>Rank {r} (0 pts)</option>
                    ))}
                  </select>
                </div>

                <div className="p-4 rounded-xl bg-surface-container-low border border-primary/30 flex items-center justify-between">
                  <div className="text-xs text-on-surface-variant">
                    <span>{currentKillPts} Kill Pts</span> + <span>{currentPlacePts} Place Pts</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-primary uppercase font-bold block">Total</span>
                    <span className="text-xl font-extrabold text-primary">{currentTotal} PTS</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface-variant font-semibold">Note / Reason</label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/40 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm uppercase font-bold flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save & Publish Score'}
                </button>
              </form>
            </section>

            {/* RIGHT: LIVE SCORES & HISTORY */}
            <section className="lg:col-span-7 flex flex-col gap-4">
              <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
                <div className="p-4 bg-surface-container-high border-b border-outline-variant/30 flex items-center justify-between">
                  <span className="text-sm uppercase font-bold text-on-surface">
                    {selectedMap} Standings ({mapScores.length}/{maxSlots})
                  </span>
                </div>

                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-container-low border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                      <tr>
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3">Slot</th>
                        <th className="py-2.5 px-3">Squad</th>
                        <th className="py-2.5 px-3 text-center">Kills</th>
                        <th className="py-2.5 px-3 text-center">Place</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {mapScores.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-8 text-center text-on-surface-variant">
                            No scores logged yet for {selectedMap}.
                          </td>
                        </tr>
                      ) : (
                        mapScores.map((s) => (
                          <tr
                            key={s.slot_number}
                            onClick={() => setSelectedSlot(s.slot_number)}
                            className={`hover:bg-surface-container-high cursor-pointer ${s.slot_number === selectedSlot ? 'bg-primary-container/10' : ''}`}
                          >
                            <td className="py-2.5 px-3 font-bold">
                              {s.placement === 1 ? '🥇 #1' : s.placement === 2 ? '🥈 #2' : s.placement === 3 ? '🥉 #3' : `#${s.placement}`}
                            </td>
                            <td className="py-2.5 px-3 font-semibold">Slot #{s.slot_number}</td>
                            <td className="py-2.5 px-3 font-bold uppercase">{s.squad_name}</td>
                            <td className="py-2.5 px-3 text-center font-bold">{s.kills}</td>
                            <td className="py-2.5 px-3 text-center">{s.placement_points}</td>
                            <td className="py-2.5 px-3 text-right text-primary font-bold">{s.total_points}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
                <div className="p-4 bg-surface-container-high border-b border-outline-variant/30">
                  <span className="text-sm uppercase font-bold text-on-surface">Recent Score Updates</span>
                </div>
                <div className="p-4 max-h-64 overflow-y-auto flex flex-col gap-2">
                  {scoreHistory.length === 0 ? (
                    <p className="text-center text-on-surface-variant py-4 text-sm">No updates yet.</p>
                  ) : (
                    scoreHistory.map((h) => (
                      <div key={h.id} className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 text-xs">
                        <div className="flex justify-between font-bold text-on-surface">
                          <span>Slot #{h.slot_number} ({h.squad_name}) • {h.map_name}</span>
                          <span className="text-outline">{new Date(h.created_at).toLocaleTimeString('en-IN')}</span>
                        </div>
                        <div className="text-primary font-semibold mt-0.5">{h.change_summary}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
