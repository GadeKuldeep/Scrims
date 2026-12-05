import React, { useState, useEffect } from 'react';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function MatchMasterDashboardPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournament, setSelectedTournament] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const [activePayment, setActivePayment] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastOpen, setBroadcastOpen] = useState(false);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [roomPassInput, setRoomPassInput] = useState('');
  const [roomUnlockedInput, setRoomUnlockedInput] = useState(false);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    initTournaments();
  }, []);

  useEffect(() => {
    if (selectedTournament) {
      loadPayments();
    }
  }, [selectedTournament]);

  const initTournaments = async () => {
    try {
      const tRes = await api.get('/tournaments');
      if (tRes.data?.success) {
        const list = tRes.data.tournaments || [];
        setTournaments(list);
        if (list.length > 0) {
          setSelectedTournament(list[0].id);
        } else {
          setLoading(false);
        }
      }
    } catch {
      setError('Failed to load tournaments.');
      setLoading(false);
    }
  };

  const loadPayments = async () => {
    setLoading(true);
    try {
      const pRes = await api.get('/payments', { params: { tournamentId: selectedTournament } });
      if (pRes.data?.success) setPayments(pRes.data.payments || []);
    } catch {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (paymentId) => {
    setActionLoading(true);
    setError('');
    try {
      const res = await api.post(`/payments/${paymentId}/verify`);
      if (res.data?.success) {
        setFeedback(res.data.message);
        setActivePayment(null);
        loadPayments();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (paymentId) => {
    if (!rejectionReason.trim()) {
      setError('Please enter a rejection reason.');
      return;
    }

    setActionLoading(true);
    setError('');
    try {
      const res = await api.post(`/payments/${paymentId}/reject`, {
        rejection_reason: rejectionReason.trim()
      });
      if (res.data?.success) {
        setFeedback(res.data.message);
        setActivePayment(null);
        setIsRejecting(false);
        setRejectionReason('');
        loadPayments();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastMessage.trim() || !selectedTournament) return;
    setError('');

    try {
      await api.post(`/chat/${selectedTournament}/messages`, {
        message: broadcastMessage.trim(),
        message_type: 'ANNOUNCEMENT'
      });
      setBroadcastMessage('');
      setBroadcastOpen(false);
      setFeedback('Announcement sent to tournament room.');
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleSaveRoomCreds = async (e) => {
    e.preventDefault();
    if (!selectedTournament) return;
    setError('');
    try {
      const res = await api.put(`/tournaments/${selectedTournament}`, {
        room_id: roomIdInput.trim(),
        room_password: roomPassInput.trim(),
        is_room_unlocked: roomUnlockedInput
      });
      if (res.data?.success) {
        setFeedback('Room ID & Password updated!');
        setRoomModalOpen(false);
        initTournaments();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const currentTourn = tournaments.find(t => t.id === selectedTournament);
  const pendingCount = payments.filter(p => p.verification_status === 'UNDER_VERIFICATION').length;
  const verifiedCount = payments.filter(p => p.verification_status === 'VERIFIED').length;
  const verifiedAmount = payments.filter(p => p.verification_status === 'VERIFIED').reduce((s, p) => s + Number(p.amount), 0);

  const filteredPayments = payments.filter(p => {
    if (filterStatus === 'ALL') return true;
    return p.verification_status === filterStatus;
  });

  if (loading && tournaments.length === 0) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Match Desk...</span>
      </div>
    );
  }

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-md flex flex-col gap-space-lg">

        {/* Top Bar */}
        <section className="w-full bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center border border-outline-variant/40 text-primary">
              <span className="material-symbols-outlined text-[28px]">shield_person</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-on-surface uppercase">Match Master Desk</h1>
                <span className="px-2 py-0.5 rounded bg-primary/15 text-primary text-xs font-bold uppercase">
                  {user?.staff_code || 'MM'}
                </span>
              </div>
              <p className="text-sm text-on-surface-variant">
                {currentTourn ? `${currentTourn.title} • ${verifiedCount}/${currentTourn.max_participants} Verified • ₹${verifiedAmount} Collected` : 'No active tournaments scheduled yet.'}
              </p>
            </div>
          </div>

          {selectedTournament && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => {
                  setRoomUnlockedInput(Boolean(currentTourn?.is_room_unlocked));
                  setRoomModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface border border-outline-variant/40 text-xs uppercase font-bold cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-primary">key</span>
                <span>Set Room ID &amp; Pass</span>
              </button>

              <button
                onClick={() => setBroadcastOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">cell_tower</span>
                <span>Send Room Announcement</span>
              </button>
            </div>
          )}
        </section>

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

        {/* PAYMENT VERIFICATION QUEUE */}
        <section className="flex flex-col gap-4">
          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/30 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setFilterStatus('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs uppercase font-bold cursor-pointer ${
                  filterStatus === 'ALL' ? 'bg-primary text-on-primary shadow' : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                All ({payments.length})
              </button>
              <button
                onClick={() => setFilterStatus('UNDER_VERIFICATION')}
                className={`px-3 py-1.5 rounded-xl text-xs uppercase font-bold cursor-pointer ${
                  filterStatus === 'UNDER_VERIFICATION' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50' : 'bg-surface-container text-amber-300/80'
                }`}
              >
                Needs Approval ({pendingCount})
              </button>
              <button
                onClick={() => setFilterStatus('VERIFIED')}
                className={`px-3 py-1.5 rounded-xl text-xs uppercase font-bold cursor-pointer ${
                  filterStatus === 'VERIFIED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50' : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                Verified ({verifiedCount})
              </button>
            </div>

            {tournaments.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-on-surface-variant uppercase font-semibold">Tournament:</span>
                <select
                  value={selectedTournament}
                  onChange={(e) => setSelectedTournament(e.target.value)}
                  className="h-9 px-3 bg-surface-container text-on-surface rounded-xl border border-outline-variant/30 text-xs font-bold cursor-pointer"
                >
                  {tournaments.map(t => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4">Slot</th>
                    <th className="py-3 px-4">Squad</th>
                    <th className="py-3 px-4">Captain</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">UTR Reference</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-10 text-center text-on-surface-variant">
                        No payment submissions for this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const isPending = p.verification_status === 'UNDER_VERIFICATION';
                      const isVerified = p.verification_status === 'VERIFIED';

                      return (
                        <tr key={p.id} className="hover:bg-surface-container-high/60 transition-colors">
                          <td className="py-3 px-4 font-bold">Slot #{p.booking?.slot_number || '-'}</td>
                          <td className="py-3 px-4 font-bold uppercase">{p.booking?.team_name || 'N/A'}</td>
                          <td className="py-3 px-4 text-xs">
                            <div className="font-semibold text-on-surface">{p.player?.username || 'Player'}</div>
                            <div className="text-on-surface-variant">{p.player?.mobile_number || 'No mobile'}</div>
                          </td>
                          <td className="py-3 px-4 font-bold text-primary">₹{p.amount}</td>
                          <td className="py-3 px-4 text-xs">{p.payment_method}</td>
                          <td className="py-3 px-4 font-mono text-xs">{p.transaction_reference}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] uppercase font-bold ${
                              isVerified ? 'bg-emerald-500/15 text-emerald-400' : isPending ? 'bg-amber-500/15 text-amber-300' : 'bg-error/20 text-error'
                            }`}>
                              {p.verification_status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {isPending && (
                                <>
                                  <button
                                    onClick={() => handleVerify(p.id)}
                                    disabled={actionLoading}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs uppercase font-bold cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => {
                                      setActivePayment(p);
                                      setIsRejecting(true);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-error/20 hover:bg-error/30 text-error text-xs uppercase font-bold cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {p.player?.mobile_number && (
                                <a
                                  href={`https://wa.me/${p.player.mobile_number.replace(/[^0-9]/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-emerald-400"
                                  title="WhatsApp Captain"
                                >
                                  <span className="material-symbols-outlined text-[16px]">chat</span>
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SET ROOM CREDENTIALS MODAL */}
        {roomModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleSaveRoomCreds} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">Room ID &amp; Password</span>
                <button type="button" onClick={() => setRoomModalOpen(false)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>
              <input
                type="text"
                value={roomIdInput}
                onChange={(e) => setRoomIdInput(e.target.value)}
                placeholder="Custom Room ID"
                required
                className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono"
              />
              <input
                type="text"
                value={roomPassInput}
                onChange={(e) => setRoomPassInput(e.target.value)}
                placeholder="Room Password"
                required
                className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono"
              />
              <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={roomUnlockedInput}
                  onChange={(e) => setRoomUnlockedInput(e.target.checked)}
                  className="accent-primary"
                />
                <span>Unlock Room Credentials Now</span>
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRoomModalOpen(false)} className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold uppercase cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase cursor-pointer">Save</button>
              </div>
            </form>
          </div>
        )}

        {/* REJECT MODAL */}
        {isRejecting && activePayment && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-surface-container border border-error/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-error uppercase font-bold">Reject Payment</span>
                <button onClick={() => setIsRejecting(false)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter rejection reason..."
                rows={3}
                className="p-3 rounded-xl bg-surface-container-low text-on-surface border border-outline-variant/40 text-sm"
                required
              />
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setIsRejecting(false)} className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold uppercase cursor-pointer">Cancel</button>
                <button type="button" onClick={() => handleReject(activePayment.id)} disabled={actionLoading} className="px-4 py-2 rounded-xl bg-error text-white text-xs font-bold uppercase cursor-pointer">Confirm Reject</button>
              </div>
            </div>
          </div>
        )}

        {/* BROADCAST MODAL */}
        {broadcastOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleBroadcast} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">Send Room Announcement</span>
                <button type="button" onClick={() => setBroadcastOpen(false)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>
              <textarea
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Type an announcement for the lobby..."
                rows={4}
                required
                className="p-3 rounded-xl bg-surface-container-low text-on-surface border border-outline-variant/40 text-sm"
              />
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setBroadcastOpen(false)} className="px-4 py-2 rounded-xl bg-surface-container-high text-xs font-bold uppercase cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase cursor-pointer">Send</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
