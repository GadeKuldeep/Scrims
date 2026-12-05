import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { getSocket } from '../services/socket.js';
import SlotBadge from '../components/SlotBadge.jsx';

export default function SlotBookingPage() {
  const { id: tournamentId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [bookingResult, setBookingResult] = useState(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI / GPay');
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);

  const [countdownText, setCountdownText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    loadTournamentAndSlots();

    const socket = getSocket();
    socket.on('slot:updated', (data) => {
      if (data.tournament_id === tournamentId) {
        setSlots(prev => prev.map(s => {
          if (s.slot_number === data.slot_number) {
            return { ...s, status: data.status, held_until: data.held_until };
          }
          return s;
        }));
      }
    });

    return () => {
      socket.off('slot:updated');
    };
  }, [tournamentId, isAuthenticated]);

  useEffect(() => {
    if (user?.team) {
      setTeamName(user.team.name);
    } else if (user?.username) {
      setTeamName(`${user.username}'s Squad`);
    }
  }, [user]);

  // Live 10-minute hold countdown timer
  useEffect(() => {
    const expiresAt = bookingResult?.holdExpiresAt || bookingResult?.booking?.hold_expires_at;
    if (!expiresAt || paymentSubmitted) {
      setCountdownText('');
      return;
    }

    const updateTimer = () => {
      const diffMs = new Date(expiresAt).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownText('Expired');
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setCountdownText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };

    updateTimer();
    const timerId = setInterval(updateTimer, 1000);
    return () => clearInterval(timerId);
  }, [bookingResult, paymentSubmitted]);

  const loadTournamentAndSlots = async () => {
    try {
      const res = await api.get(`/tournaments/${tournamentId}`);
      if (res.data?.success) {
        setTournament(res.data.tournament);
        setSlots(res.data.tournament.slots || []);
      }

      // Restore user's active booking for this tournament if logged in
      if (isAuthenticated) {
        try {
          const myRes = await api.get('/bookings/my');
          if (myRes.data?.success) {
            const existing = myRes.data.bookings.find(
              b => b.tournament_id === tournamentId && ['PAYMENT_PENDING', 'UNDER_VERIFICATION', 'CONFIRMED'].includes(b.status)
            );
            if (existing) {
              setSelectedSlot(existing.slot_number);
              const waUrl = existing.coordinator_phone && existing.whatsapp_message
                ? `https://wa.me/${existing.coordinator_phone}?text=${encodeURIComponent(existing.whatsapp_message)}`
                : null;
              setBookingResult({
                booking: existing,
                holdExpiresAt: existing.hold_expires_at,
                whatsappUrl: waUrl
              });
              if (existing.status === 'UNDER_VERIFICATION' || existing.status === 'CONFIRMED' || existing.payment) {
                setPaymentSubmitted(true);
                if (existing.payment?.transaction_reference) {
                  setUtrNumber(existing.payment.transaction_reference);
                }
              }
            }
          }
        } catch {
          // ignore if unauthenticated
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to load tournament slots');
    } finally {
      setLoading(false);
    }
  };

  const handleSlotClick = (slot) => {
    setError('');
    setToast('');
    if (bookingResult) {
      setToast('You already have an active slot reservation below. Submit payment UTR or cancel your hold first.');
      return;
    }
    if (slot.status === 'BOOKED') {
      setError(`Slot #${slot.slot_number} is already confirmed by another squad.`);
      return;
    }
    if (slot.status === 'HELD' && !slot.is_held_by_me) {
      setError(`Slot #${slot.slot_number} is temporarily held by another squad. Please pick a green available slot.`);
      return;
    }
    setSelectedSlot(slot.slot_number);
  };

  const handleReserveSlot = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/book/${tournamentId}` } } });
      return;
    }

    if (!selectedSlot) {
      setError('Please select a green available slot above first.');
      return;
    }

    setSubmitting(true);
    setError('');
    setToast('');

    try {
      const res = await api.post('/bookings', {
        tournament_id: tournamentId,
        slot_number: selectedSlot,
        team_name: teamName.trim() || `${user.username}'s Squad`
      });

      if (res.data?.success) {
        setBookingResult(res.data);
        setToast(`Slot #${selectedSlot} locked for 10 minutes! Now submit your payment UTR below.`);
        loadTournamentAndSlots();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Could not reserve slot.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelHold = async () => {
    const bookingId = bookingResult?.booking?.id;
    if (!bookingId) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/bookings/${bookingId}/cancel`);
      if (res.data?.success) {
        setBookingResult(null);
        setSelectedSlot(null);
        setPaymentSubmitted(false);
        setUtrNumber('');
        setToast('Slot hold cancelled. You can now pick another slot.');
        loadTournamentAndSlots();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPaymentProof = async (e) => {
    e.preventDefault();
    if (!bookingResult?.booking?.id || !utrNumber.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/payments', {
        booking_id: bookingResult.booking.id,
        transaction_reference: utrNumber.trim(),
        payment_method: paymentMethod
      });

      if (res.data?.success) {
        setPaymentSubmitted(true);
        setToast('Payment UTR submitted! Your slot will confirm once verified by the Match Master.');
        loadTournamentAndSlots();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Tournament Slots...</span>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="pt-28 text-center min-h-[60vh] px-4">
        <h2 className="text-headline-lg font-bold text-on-surface">Tournament Not Found</h2>
        <p className="text-sm text-on-surface-variant mt-2">This match may have been removed or rescheduled.</p>
        <Link to="/" className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase">
          Browse All Tournaments
        </Link>
      </div>
    );
  }

  const bookedCount = slots.filter(s => s.status === 'BOOKED').length;
  const heldCount = slots.filter(s => s.status === 'HELD').length;
  const availableCount = slots.filter(s => s.status === 'AVAILABLE').length;
  const fillPct = tournament.max_participants > 0 ? Math.round((bookedCount / tournament.max_participants) * 100) : 0;
  const currentStep = paymentSubmitted ? 3 : bookingResult ? 2 : 1;
  const coordinatorName = tournament.matchMaster?.username || 'Super Admin';
  const isConfirmed = bookingResult?.booking?.status === 'CONFIRMED';

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      <div className="relative w-full overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[360px] bg-gradient-to-b from-primary-container/20 via-tertiary-container/10 to-transparent blur-3xl pointer-events-none rounded-full"></div>

        <div className="relative w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-lg flex flex-col gap-space-xl">

          {/* Breadcrumb & 3-Step Visual Guide */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <Link to="/tournaments" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-on-surface-variant hover:text-primary transition-colors self-start">
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Back to Tournaments</span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3 bg-surface-container-low px-4 py-2 rounded-xl border border-outline-variant/30 text-xs font-bold">
              <span className={`flex items-center gap-1.5 ${currentStep >= 1 ? 'text-primary' : 'text-on-surface-variant'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${currentStep >= 1 ? 'bg-primary text-on-primary' : 'bg-surface-container-high'}`}>1</span>
                <span className="hidden sm:inline">Pick Slot</span>
              </span>
              <span className="text-outline-variant">→</span>
              <span className={`flex items-center gap-1.5 ${currentStep >= 2 ? 'text-primary' : 'text-on-surface-variant'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${currentStep >= 2 ? 'bg-primary text-on-primary' : 'bg-surface-container-high'}`}>2</span>
                <span className="hidden sm:inline">Pay &amp; Lock</span>
              </span>
              <span className="text-outline-variant">→</span>
              <span className={`flex items-center gap-1.5 ${currentStep >= 3 ? 'text-emerald-400' : 'text-on-surface-variant'}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${currentStep >= 3 ? 'bg-emerald-500 text-white' : 'bg-surface-container-high'}`}>3</span>
                <span className="hidden sm:inline">Confirmed</span>
              </span>
            </div>
          </div>

          {/* Tournament Summary Card */}
          <section className="relative overflow-hidden rounded-2xl bg-surface-container-low border border-outline-variant/30 shadow-xl p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex flex-col gap-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-primary-container text-on-primary font-label-badge text-xs uppercase font-bold">
                    {tournament.game_id?.toUpperCase()}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-surface-container-high text-on-surface text-xs font-semibold">
                    {tournament.tournament_date} • {tournament.start_time_ist}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-xs font-bold">
                    Organizer: {coordinatorName}
                  </span>
                </div>

                <h1 className="font-headline-xl text-2xl sm:text-3xl text-on-surface tracking-tight font-extrabold uppercase">
                  {tournament.title}
                </h1>

                <div className="flex flex-wrap items-center gap-4 text-sm text-on-surface-variant">
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">payments</span>
                    Entry Fee: <strong className="text-on-surface">₹{tournament.entry_fee}</strong> / Squad
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-amber-400">emoji_events</span>
                    Prize Pool: <strong className="text-amber-400">₹{(tournament.stats?.prizePool || 12000).toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                {/* Prize Split Mini Strip */}
                <div className="grid grid-cols-4 gap-2 max-w-md pt-1 text-center text-xs">
                  <div className="p-2 rounded-lg bg-surface-container border border-outline-variant/30">
                    <span className="text-[10px] text-primary font-bold block">1ST</span>
                    <span className="font-bold text-on-surface">₹5,000</span>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container border border-outline-variant/30">
                    <span className="text-[10px] text-on-surface-variant font-bold block">2ND</span>
                    <span className="font-bold text-on-surface">₹3,000</span>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container border border-outline-variant/30">
                    <span className="text-[10px] text-on-surface-variant font-bold block">3RD</span>
                    <span className="font-bold text-on-surface">₹2,000</span>
                  </div>
                  <div className="p-2 rounded-lg bg-surface-container border border-outline-variant/30">
                    <span className="text-[10px] text-on-surface-variant font-bold block">4TH &amp; 5TH</span>
                    <span className="font-bold text-on-surface">₹1,000 ea</span>
                  </div>
                </div>
              </div>

              {/* Capacity Box */}
              <div className="flex flex-col p-5 rounded-xl bg-surface-container border border-outline-variant/30 min-w-[260px] shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface-variant uppercase">Slots Filled</span>
                  <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-xs font-bold">
                    {availableCount} Open
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="font-display-hero text-3xl text-on-surface font-bold">{bookedCount}</span>
                  <span className="text-lg text-on-surface-variant">/ {tournament.max_participants}</span>
                  <span className="ml-auto text-sm text-primary font-bold">{fillPct}%</span>
                </div>
                <div className="mt-3 w-full h-2.5 rounded-full bg-surface-container-lowest overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${fillPct}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </section>

          {/* Feedback / Error Banners */}
          {error && (
            <div className="p-3.5 rounded-xl bg-error/15 border border-error/40 text-error text-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">error</span>
                <span>{error}</span>
              </div>
              <button type="button" onClick={() => setError('')} className="text-xs font-bold uppercase hover:underline cursor-pointer">Close</button>
            </div>
          )}

          {toast && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>{toast}</span>
              </div>
              <button type="button" onClick={() => setToast('')} className="text-xs font-bold uppercase hover:underline cursor-pointer">Close</button>
            </div>
          )}

          {/* INTERACTIVE SLOTS GRID */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">grid_view</span>
                <h2 className="font-headline-lg text-xl text-on-surface uppercase font-bold">
                  1. Choose Your Slot ({tournament.max_participants} Slots)
                </h2>
              </div>
              <div className="flex items-center gap-4 flex-wrap text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                  Available ({availableCount})
                </span>
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                  Held ({heldCount})
                </span>
                <span className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary"></span>
                  Booked ({bookedCount})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {slots.map((slot) => {
                const isSelected = selectedSlot === slot.slot_number;
                const isBooked = slot.status === 'BOOKED';
                const isHeld = slot.status === 'HELD';

                return (
                  <button
                    key={slot.slot_number}
                    type="button"
                    onClick={() => handleSlotClick(slot)}
                    disabled={isBooked}
                    className={`relative p-4 rounded-xl text-left flex flex-col justify-between min-h-[110px] transition-all border ${
                      isSelected
                        ? 'bg-primary-container/20 border-primary shadow-[0_0_16px_rgba(249,115,22,0.35)] scale-[1.02] cursor-pointer'
                        : isBooked
                        ? 'bg-surface-container-high/60 border-primary-container/40 opacity-85 cursor-not-allowed'
                        : isHeld
                        ? 'bg-amber-500/10 border-amber-500/40 cursor-pointer'
                        : 'bg-surface-container hover:bg-surface-container-high border-outline-variant/30 hover:border-emerald-500/60 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-display-hero text-2xl font-bold leading-none text-on-surface">
                        {slot.slot_number < 10 ? `0${slot.slot_number}` : slot.slot_number}
                      </span>
                      {isBooked ? (
                        <span className="material-symbols-outlined text-primary text-[18px]">lock</span>
                      ) : isHeld ? (
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping"></span>
                      ) : (
                        <span className="material-symbols-outlined text-emerald-400 text-[18px]">check_circle_outline</span>
                      )}
                    </div>

                    <div className="flex flex-col mt-2">
                      <span className="font-headline-sm text-xs font-bold truncate text-on-surface uppercase">
                        {isBooked
                          ? (slot.team_name || `Booked #${slot.slot_number}`)
                          : isHeld
                          ? (slot.is_held_by_me ? 'Held by You' : 'Held (10m)')
                          : 'Tap to Select'}
                      </span>
                      <SlotBadge status={slot.status} className="mt-1" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* BOOKING ACTION DOCK */}
          <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 shadow-2xl">
            {!bookingResult ? (
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-primary uppercase font-bold tracking-wider">
                    Step 2: Enter Squad Name &amp; Lock Your Slot
                  </span>
                  <h3 className="text-xl font-bold text-on-surface uppercase">
                    {selectedSlot ? `Selected: Slot #${selectedSlot}` : 'Tap an available green slot above'}
                  </h3>
                  <p className="text-sm text-on-surface-variant max-w-xl">
                    Clicking &ldquo;Lock Slot&rdquo; holds your spot for 10 minutes so nobody else can take it while you complete your ₹{tournament.entry_fee} UPI payment.
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex flex-col flex-1 sm:flex-none min-w-[220px]">
                    <label className="text-xs font-semibold uppercase text-on-surface-variant mb-1">Your Squad / Team Name</label>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g. Phoenix Squad"
                      className="h-11 px-3.5 bg-surface-container text-on-surface rounded-xl border border-outline-variant/40 focus:outline-none focus:border-primary text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleReserveSlot}
                    disabled={!selectedSlot || submitting}
                    className="h-11 px-6 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? (
                      <span className="w-5 h-5 border-2 border-on-primary border-t-transparent rounded-full animate-spin"></span>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[18px]">lock</span>
                        <span>{isAuthenticated ? `Lock Slot #${selectedSlot || ''} (₹${tournament.entry_fee})` : 'Sign In to Lock Slot'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5 bg-surface-container p-5 rounded-xl border border-primary/40">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
                  <div className="flex items-center gap-3">
                    <span className={`material-symbols-outlined text-3xl ${isConfirmed ? 'text-emerald-400' : 'text-primary'}`}>
                      {isConfirmed ? 'verified' : 'timer'}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-on-surface uppercase">
                          Slot #{bookingResult.booking.slot_number} Reserved ({bookingResult.booking.booking_reference})
                        </span>
                        {countdownText && !isConfirmed && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-xs font-bold">
                            Hold expires in {countdownText}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {isConfirmed
                          ? 'Your slot is confirmed! You can now enter the Tournament Room.'
                          : 'Complete your UPI payment and enter the 12-digit UTR number below.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {bookingResult.whatsappUrl && (
                      <a
                        href={bookingResult.whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs uppercase font-bold transition-all shadow"
                      >
                        <span className="material-symbols-outlined text-[16px]">chat</span>
                        <span>WhatsApp Coordinator</span>
                      </a>
                    )}
                    {!isConfirmed && !paymentSubmitted && (
                      <button
                        type="button"
                        onClick={handleCancelHold}
                        disabled={submitting}
                        className="px-3.5 py-2 rounded-xl bg-error/15 hover:bg-error/25 text-error border border-error/30 text-xs font-bold uppercase cursor-pointer"
                      >
                        Cancel Hold
                      </button>
                    )}
                  </div>
                </div>

                {!paymentSubmitted ? (
                  <form onSubmit={handleSubmitPaymentProof} className="flex flex-col gap-3">
                    <span className="text-xs uppercase text-primary font-bold tracking-wider">
                      Step 3: Submit Payment Reference (UTR / Transaction ID)
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1">
                        <label className="text-xs uppercase text-on-surface-variant font-semibold">Payment App</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="h-11 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                        >
                          <option value="UPI / GPay">UPI / Google Pay</option>
                          <option value="PhonePe">PhonePe</option>
                          <option value="Paytm">Paytm</option>
                          <option value="IMPS / Bank Transfer">IMPS / Net Banking</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1 sm:col-span-2">
                        <label className="text-xs uppercase text-on-surface-variant font-semibold">12-Digit UTR / Transaction ID</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={utrNumber}
                            onChange={(e) => setUtrNumber(e.target.value)}
                            placeholder="e.g. 409281920194"
                            required
                            className="flex-1 h-11 px-3.5 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono focus:outline-none focus:border-primary"
                          />
                          <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold transition-all cursor-pointer disabled:opacity-50"
                          >
                            Submit Proof
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/40 text-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="material-symbols-outlined text-[22px]">
                        {isConfirmed ? 'sports_esports' : 'hourglass_top'}
                      </span>
                      <span className="font-semibold text-sm">
                        {isConfirmed
                          ? `Slot #${bookingResult.booking.slot_number} is confirmed! Head to the Live Arena for Room ID & Password.`
                          : `Payment proof (${utrNumber}) submitted! Waiting for ${coordinatorName} to approve your slot.`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isConfirmed && (
                        <Link
                          to={`/room/${tournamentId}`}
                          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase shadow"
                        >
                          Enter Live Room
                        </Link>
                      )}
                      <Link
                        to="/dashboard"
                        className="px-4 py-2 rounded-xl bg-surface-container text-on-surface text-xs font-bold uppercase hover:bg-surface-container-high border border-outline-variant/30"
                      >
                        My Bookings
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
