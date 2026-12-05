import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import RoleBadge from '../components/RoleBadge.jsx';

export default function PlayerDashboardPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [utrModalBooking, setUtrModalBooking] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI / GPay');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [bookRes, invRes] = await Promise.all([
        api.get('/bookings/my'),
        api.get('/teams/invitations/my').catch(() => ({ data: { invitations: [] } }))
      ]);
      if (bookRes.data?.success) {
        setBookings(bookRes.data.bookings || []);
      }
      if (invRes.data?.invitations) {
        setInvitations(invRes.data.invitations || []);
      }
    } catch {
      setError('Could not load your bookings. Please refresh.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!utrModalBooking || !utrInput.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/payments', {
        booking_id: utrModalBooking.id,
        transaction_reference: utrInput.trim(),
        payment_method: paymentMethod
      });
      if (res.data?.success) {
        setFeedback(`Payment proof submitted for Slot #${utrModalBooking.slot_number}. Organizer notified!`);
        setUtrModalBooking(null);
        setUtrInput('');
        loadDashboardData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (booking) => {
    setError('');
    try {
      const res = await api.post(`/bookings/${booking.id}/cancel`);
      if (res.data?.success) {
        setFeedback(`Hold released for Slot #${booking.slot_number}.`);
        loadDashboardData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleInviteRespond = async (invId, action) => {
    setError('');
    try {
      const res = await api.post(`/teams/invitations/${invId}/respond`, { action });
      if (res.data?.success) {
        setFeedback(res.data.message);
        loadDashboardData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Your Dashboard...</span>
      </div>
    );
  }

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-md flex flex-col gap-space-lg">

        {/* Welcome Banner */}
        <section className="w-full bg-surface-container-low rounded-2xl p-6 border border-outline-variant/30 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <img
              src={user?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
              alt="Profile"
              className="w-16 h-16 rounded-2xl object-cover ring-2 ring-primary/40"
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-headline-lg text-2xl uppercase font-bold text-on-surface">
                  {user?.full_name || user?.username}
                </h1>
                <RoleBadge role={user?.role} staffCode={user?.staff_code} />
              </div>
              <span className="text-sm text-on-surface-variant">
                @{user?.username} • In-Game ID: <strong className="text-on-surface">{user?.in_game_id || 'Not Set'}</strong>
              </span>
              <div className="flex items-center gap-3 mt-1 text-xs">
                <span className="text-on-surface-variant">{user?.email}</span>
                {user?.mobile_number ? (
                  <span className="text-emerald-400 font-semibold">{user.mobile_number}</span>
                ) : (
                  <Link to="/profile" className="text-amber-400 font-semibold hover:underline">
                    + Add Mobile Number
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <Link
              to="/tournaments"
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold transition-all shadow-md"
            >
              Browse Tournaments
            </Link>
            <Link
              to="/team"
              className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs uppercase font-bold transition-all border border-outline-variant/30"
            >
              My Squad
            </Link>
            <Link
              to="/profile"
              className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-primary text-xs uppercase font-bold transition-all border border-outline-variant/30"
            >
              Edit Profile
            </Link>
          </div>
        </section>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>{feedback}</span>
            </div>
            <button onClick={() => setFeedback('')} className="text-xs uppercase font-bold hover:underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-error/15 border border-error/40 text-error text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-xs uppercase font-bold hover:underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* Quick Overview Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col gap-1 shadow-md">
            <span className="text-xs text-on-surface-variant uppercase font-semibold">Total Bookings</span>
            <span className="font-display-hero text-2xl font-bold text-on-surface">{bookings.length}</span>
            <span className="text-xs text-emerald-400 font-medium">All time</span>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col gap-1 shadow-md">
            <span className="text-xs text-on-surface-variant uppercase font-semibold">Confirmed Slots</span>
            <span className="font-display-hero text-2xl font-bold text-emerald-400">
              {bookings.filter(b => b.status === 'CONFIRMED').length}
            </span>
            <span className="text-xs text-on-surface-variant">Ready to play</span>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col gap-1 shadow-md">
            <span className="text-xs text-on-surface-variant uppercase font-semibold">Pending Approval</span>
            <span className="font-display-hero text-2xl font-bold text-amber-400">
              {bookings.filter(b => b.status === 'UNDER_VERIFICATION' || b.status === 'PAYMENT_PENDING').length}
            </span>
            <span className="text-xs text-amber-400/80">Action needed / reviewing</span>
          </div>
          <div className="p-5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col gap-1 shadow-md">
            <span className="text-xs text-on-surface-variant uppercase font-semibold">Squad Invites</span>
            <span className="font-display-hero text-2xl font-bold text-primary">{invitations.length}</span>
            <span className="text-xs text-on-surface-variant">Pending invitations</span>
          </div>
        </section>

        {/* PENDING SQUAD INVITATIONS */}
        {invitations.length > 0 && (
          <section className="rounded-2xl bg-surface-container border border-primary/40 p-5 shadow-lg space-y-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-xl">mail</span>
              <h2 className="text-base font-bold uppercase text-on-surface">Pending Squad Invitations</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {invitations.map((inv) => (
                <div key={inv.id} className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-bold text-on-surface block">
                      {inv.team?.name || 'Squad'} [{inv.team?.tag || 'TAG'}]
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Invited by @{inv.invited_by_username}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInviteRespond(inv.id, 'ACCEPT')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInviteRespond(inv.id, 'DECLINE')}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-error/20 text-on-surface-variant hover:text-error text-xs font-bold uppercase cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* MY ACTIVE BOOKINGS TABLE */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[22px]">confirmation_number</span>
              <h2 className="font-headline-lg text-xl uppercase font-bold text-on-surface">
                My Tournament Bookings
              </h2>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4">Booking Ref</th>
                    <th className="py-3 px-4">Tournament</th>
                    <th className="py-3 px-4">Slot</th>
                    <th className="py-3 px-4">Squad Name</th>
                    <th className="py-3 px-4">Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Payment UTR</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {bookings.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-on-surface-variant">
                        <span className="block text-base font-bold uppercase mb-1">No Bookings Yet</span>
                        <p className="text-sm text-outline max-w-sm mx-auto mb-4">
                          Pick an open tournament to reserve your squad slot.
                        </p>
                        <Link
                          to="/tournaments"
                          className="inline-block px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs uppercase font-bold shadow"
                        >
                          Browse Tournaments
                        </Link>
                      </td>
                    </tr>
                  ) : (
                    bookings.map((b) => {
                      const isConfirmed = b.status === 'CONFIRMED';
                      const isPending = b.status === 'PAYMENT_PENDING' || b.status === 'UNDER_VERIFICATION';
                      const isRejected = b.status === 'REJECTED';

                      return (
                        <tr key={b.id} className="hover:bg-surface-container-high/60 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-primary">{b.booking_reference}</td>
                          <td className="py-3 px-4 font-bold text-on-surface">{b.tournament?.title || b.tournament_id}</td>
                          <td className="py-3 px-4 font-bold text-on-surface">Slot #{b.slot_number}</td>
                          <td className="py-3 px-4 text-on-surface font-semibold">{b.team_name}</td>
                          <td className="py-3 px-4 font-bold text-primary">₹{b.entry_fee}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] uppercase font-bold ${
                                isConfirmed
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : isPending
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  : isRejected
                                  ? 'bg-error/20 text-error border border-error/30'
                                  : 'bg-surface-container-high text-on-surface-variant'
                              }`}
                            >
                              {b.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {b.payment?.transaction_reference ? (
                              <span className="font-mono bg-surface-container-low px-2 py-1 rounded">
                                {b.payment.transaction_reference}
                              </span>
                            ) : b.status === 'PAYMENT_PENDING' ? (
                              <button
                                onClick={() => setUtrModalBooking(b)}
                                className="text-primary hover:underline font-bold cursor-pointer"
                              >
                                + Enter UTR
                              </button>
                            ) : (
                              <span className="text-outline">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {isConfirmed && (
                                <Link
                                  to={`/room/${b.tournament_id}`}
                                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs uppercase font-bold hover:bg-primary-container shadow"
                                >
                                  Enter Room
                                </Link>
                              )}
                              {b.status === 'PAYMENT_PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelBooking(b)}
                                  className="px-2.5 py-1 rounded-lg bg-error/15 hover:bg-error/25 text-error text-xs font-bold uppercase cursor-pointer"
                                >
                                  Cancel Hold
                                </button>
                              )}
                              {b.coordinator_phone && b.whatsapp_message && (
                                <a
                                  href={`https://wa.me/${b.coordinator_phone}?text=${encodeURIComponent(b.whatsapp_message)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-emerald-400 transition-colors"
                                  title="Message Coordinator on WhatsApp"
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

        {/* SUBMIT UTR MODAL */}
        {utrModalBooking && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleSubmitProof} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">
                  Submit Payment Reference (UTR)
                </span>
                <button type="button" onClick={() => setUtrModalBooking(null)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">
                  ✕
                </button>
              </div>

              <p className="text-sm text-on-surface-variant">
                Enter your payment transaction ID for Slot #{utrModalBooking.slot_number} (Ref: {utrModalBooking.booking_reference}).
              </p>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-semibold"
                >
                  <option value="UPI / GPay">UPI / Google Pay</option>
                  <option value="PhonePe">PhonePe</option>
                  <option value="Paytm">Paytm</option>
                  <option value="IMPS / Bank Transfer">IMPS / Net Banking</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">12-Digit UTR Number</label>
                <input
                  type="text"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="e.g. 409281920194"
                  required
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUtrModalBooking(null)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs uppercase font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit UTR'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
