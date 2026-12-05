import React, { useState, useEffect } from 'react';
import api from '../services/api.js';
import RoleBadge from '../components/RoleBadge.jsx';

export default function SuperAdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [payments, setPayments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('tournaments'); // 'tournaments', 'payments', 'users', 'audit'

  // Create Tournament Modal
  const [newTournModal, setNewTournModal] = useState(false);
  const [tournTitle, setTournTitle] = useState('');
  const [tournGame, setTournGame] = useState('bgmi');
  const [tournStartIST, setTournStartIST] = useState('09:00 PM IST');
  const [tournEndIST, setTournEndIST] = useState('11:00 PM IST');
  const [tournFee, setTournFee] = useState(1200);
  const [tournDesc, setTournDesc] = useState('');

  // Assign Staff Modal
  const [assignModal, setAssignModal] = useState(null);
  const [selectedMM, setSelectedMM] = useState('');
  const [selectedSM, setSelectedSM] = useState('');

  // Room Credentials Modal
  const [roomModal, setRoomModal] = useState(null);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [roomPassInput, setRoomPassInput] = useState('');
  const [roomUnlockedInput, setRoomUnlockedInput] = useState(false);

  // Payment Reject Modal
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, tournRes, auditRes, payRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/users'),
        api.get('/tournaments'),
        api.get('/admin/audit-logs'),
        api.get('/payments')
      ]);

      if (statsRes.data?.success) setStats(statsRes.data.stats);
      if (usersRes.data?.success) setUsers(usersRes.data.users || []);
      if (tournRes.data?.success) setTournaments(tournRes.data.tournaments || []);
      if (auditRes.data?.success) setAuditLogs(auditRes.data.logs || []);
      if (payRes.data?.success) setPayments(payRes.data.payments || []);
    } catch {
      setError('Failed to load admin console data.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFreeze = async () => {
    setError('');
    try {
      const res = await api.post('/admin/emergency-freeze');
      if (res.data?.success) {
        setFeedback(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleCreateTournament = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/tournaments', {
        title: tournTitle.trim(),
        game_id: tournGame,
        description: tournDesc.trim(),
        entry_fee: Number(tournFee),
        start_time_ist: tournStartIST.trim(),
        end_time_ist: tournEndIST.trim(),
        tournament_date: new Date().toISOString().split('T')[0]
      });

      if (res.data?.success) {
        setFeedback(`Tournament "${tournTitle}" created and published!`);
        setNewTournModal(false);
        setTournTitle('');
        setTournDesc('');
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleDeleteTournament = async (tournament) => {
    if (!window.confirm(`Delete tournament "${tournament.title}"? This removes all its slots and bookings.`)) return;
    setError('');
    try {
      const res = await api.delete(`/admin/tournaments/${tournament.id}`);
      if (res.data?.success) {
        setFeedback(`Tournament "${tournament.title}" deleted.`);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleSaveRoomCreds = async (e) => {
    e.preventDefault();
    if (!roomModal?.id) return;
    setError('');
    try {
      const res = await api.put(`/tournaments/${roomModal.id}`, {
        room_id: roomIdInput.trim(),
        room_password: roomPassInput.trim(),
        is_room_unlocked: roomUnlockedInput
      });
      if (res.data?.success) {
        setFeedback(`Room credentials updated for "${roomModal.title}".`);
        setRoomModal(null);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();
    if (!assignModal?.id) return;
    setError('');

    try {
      const res = await api.put(`/admin/tournaments/${assignModal.id}/staff`, {
        match_master_id: selectedMM || undefined,
        score_master_id: selectedSM || undefined
      });
      if (res.data?.success) {
        setFeedback('Staff assigned successfully.');
        setAssignModal(null);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setError('');
    try {
      const res = await api.put(`/admin/users/${userId}/role`, { role: newRole });
      if (res.data?.success) {
        setFeedback(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleVerifyPayment = async (paymentId) => {
    setError('');
    try {
      const res = await api.post(`/payments/${paymentId}/verify`);
      if (res.data?.success) {
        setFeedback(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleRejectPayment = async (e) => {
    e.preventDefault();
    if (!rejectModal || !rejectionReason.trim()) return;
    setError('');
    try {
      const res = await api.post(`/payments/${rejectModal.id}/reject`, {
        rejection_reason: rejectionReason.trim()
      });
      if (res.data?.success) {
        setFeedback(res.data.message);
        setRejectModal(null);
        setRejectionReason('');
        loadAdminData();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const matchMasters = users.filter(u => u.role === 'MATCH_MASTER' || u.role === 'SUPER_ADMIN');
  const scoreMasters = users.filter(u => u.role === 'SCORE_MASTER' || u.role === 'SUPER_ADMIN');
  const pendingPaymentsCount = payments.filter(p => p.verification_status === 'UNDER_VERIFICATION').length;

  const filteredUsers = users.filter(u => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      u.username?.toLowerCase().includes(q) ||
      u.full_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  if (loading && !stats) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Admin Control Center...</span>
      </div>
    );
  }

  return (
    <div className="w-full pt-20 bg-surface-container-lowest min-h-screen text-on-surface pb-space-3xl">
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-md flex flex-col gap-space-lg">

        {/* TOP OVERVIEW CARDS */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-surface-container-low border border-outline-variant/30 shadow-md">
            <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold block">
              Expected Gross Pool
            </span>
            <span className="font-headline-lg text-2xl font-bold text-on-surface mt-1 block">
              ₹{(stats?.expectedGrossEntry ?? 0).toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-emerald-400 font-medium mt-1 block">
              Verified Funds: ₹{(stats?.verifiedPaymentsTotal ?? 0).toLocaleString('en-IN')}
            </span>
          </div>

          <div className="p-5 rounded-xl bg-surface-container-low border border-outline-variant/30 shadow-md">
            <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold block">
              Tournaments
            </span>
            <span className="font-headline-lg text-2xl font-bold text-on-surface mt-1 block">
              {stats?.totalTournaments ?? tournaments.length} Active
            </span>
            <span className="text-xs text-on-surface-variant mt-1 block">
              BGMI, Free Fire MAX, CoC
            </span>
          </div>

          <div className="p-5 rounded-xl bg-surface-container-low border border-outline-variant/30 shadow-md">
            <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold block">
              Registered Users
            </span>
            <span className="font-headline-lg text-2xl font-bold text-on-surface mt-1 block">
              {stats?.totalUsers ?? users.length}
            </span>
            <span className="text-xs text-on-surface-variant mt-1 block">
              Players &amp; Organizers
            </span>
          </div>

          <div className="p-5 rounded-xl bg-surface-container-low border border-outline-variant/30 shadow-md">
            <span className="text-xs uppercase tracking-wider text-on-surface-variant font-semibold block">
              Bookings &amp; Approvals
            </span>
            <span className="font-headline-lg text-2xl font-bold text-on-surface mt-1 block">
              {stats?.confirmedBookings ?? 0} / {stats?.totalBookings ?? 0}
            </span>
            <span className="text-xs text-amber-400 font-semibold mt-1 block">
              Pending Approval: {pendingPaymentsCount}
            </span>
          </div>
        </section>

        {/* QUICK ACTIONS STRIP */}
        <section className="w-full p-5 rounded-2xl bg-surface-container border border-outline-variant/30 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0 text-primary">
              <span className="material-symbols-outlined text-[24px]">admin_panel_settings</span>
            </div>
            <div>
              <h1 className="text-lg uppercase font-bold text-on-surface">
                Super Admin Control Center
              </h1>
              <p className="text-xs text-on-surface-variant">
                Create tournaments, approve UPI payments, manage Room IDs, and assign staff.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleToggleFreeze}
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs uppercase font-bold transition-all cursor-pointer ${
                stats?.isRegistrationFrozen
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-error/15 hover:bg-error/25 text-error border border-error/40'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">app_blocking</span>
              <span>{stats?.isRegistrationFrozen ? 'Resume Bookings' : 'Pause All Bookings'}</span>
            </button>

            <button
              onClick={() => setNewTournModal(true)}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold transition-all shadow cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span>Create Tournament</span>
            </button>
          </div>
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

        {/* NAVIGATION TABS */}
        <div className="flex items-center gap-2 border-b border-outline-variant/30 pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveTab('tournaments')}
            className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'tournaments' ? 'bg-primary text-on-primary shadow' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Tournaments ({tournaments.length})
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'payments' ? 'bg-primary text-on-primary shadow' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span>Payments Queue</span>
            {pendingPaymentsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-extrabold">
                {pendingPaymentsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'users' ? 'bg-primary text-on-primary shadow' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Users &amp; Roles ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer ${
              activeTab === 'audit' ? 'bg-primary text-on-primary shadow' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Activity Log ({auditLogs.length})
          </button>
        </div>

        {/* TAB 1: TOURNAMENTS */}
        {activeTab === 'tournaments' && (
          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-4">Game</th>
                    <th className="py-3 px-4">Schedule (IST)</th>
                    <th className="py-3 px-4">Slots</th>
                    <th className="py-3 px-4">Fee</th>
                    <th className="py-3 px-4">Staff</th>
                    <th className="py-3 px-4">Room Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {tournaments.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-on-surface-variant">
                        <p className="mb-3">No tournaments created yet.</p>
                        <button
                          onClick={() => setNewTournModal(true)}
                          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase cursor-pointer"
                        >
                          + Create Your First Tournament
                        </button>
                      </td>
                    </tr>
                  ) : (
                    tournaments.map((t) => (
                      <tr key={t.id} className="hover:bg-surface-container-high/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-on-surface">
                          {t.title}
                          <span className="block text-[10px] font-mono text-primary">#{t.id}</span>
                        </td>
                        <td className="py-3 px-4 uppercase text-xs font-semibold">{t.game_id}</td>
                        <td className="py-3 px-4 text-xs font-semibold">{t.start_time_ist}</td>
                        <td className="py-3 px-4 font-mono text-xs">
                          {t.stats?.bookedSlots || 0} / {t.max_participants}
                        </td>
                        <td className="py-3 px-4 font-bold text-primary">₹{t.entry_fee}</td>
                        <td className="py-3 px-4 text-xs">
                          <div>MM: {t.matchMaster?.username || 'Super Admin'}</div>
                          <div>SM: {t.scoreMaster?.username || 'Super Admin'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            t.is_room_unlocked ? 'bg-emerald-500/15 text-emerald-400' : 'bg-surface-container-high text-on-surface-variant'
                          }`}>
                            {t.is_room_unlocked ? 'Unlocked' : 'Locked'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setRoomModal(t);
                                setRoomIdInput('');
                                setRoomPassInput('');
                                setRoomUnlockedInput(Boolean(t.is_room_unlocked));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 text-xs uppercase font-bold text-primary cursor-pointer"
                            >
                              Room ID
                            </button>
                            <button
                              onClick={() => {
                                setAssignModal(t);
                                setSelectedMM(t.assigned_match_master_id || '');
                                setSelectedSM(t.assigned_score_master_id || '');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-bright text-xs uppercase font-bold text-on-surface cursor-pointer"
                            >
                              Assign
                            </button>
                            <button
                              onClick={() => handleDeleteTournament(t)}
                              className="px-2.5 py-1 rounded-lg bg-error/15 hover:bg-error/25 text-xs uppercase font-bold text-error cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: PAYMENTS QUEUE */}
        {activeTab === 'payments' && (
          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                  <tr>
                    <th className="py-3 px-4">Tournament &amp; Slot</th>
                    <th className="py-3 px-4">Squad / Player</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">UTR Reference</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-10 text-center text-on-surface-variant">
                        No payment submissions yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => {
                      const isPending = p.verification_status === 'UNDER_VERIFICATION';
                      return (
                        <tr key={p.id} className="hover:bg-surface-container-high/60 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-bold text-on-surface block">{p.tournament?.title || 'Tournament'}</span>
                            <span className="text-xs text-primary font-mono">Slot #{p.booking?.slot_number}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-on-surface block">{p.booking?.team_name}</span>
                            <span className="text-xs text-on-surface-variant">@{p.player?.username} • {p.player?.mobile_number || 'No phone'}</span>
                          </td>
                          <td className="py-3 px-4 font-bold text-primary">₹{p.amount}</td>
                          <td className="py-3 px-4 font-mono text-xs">{p.transaction_reference}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold ${
                              p.verification_status === 'VERIFIED'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : isPending
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-error/20 text-error'
                            }`}>
                              {p.verification_status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isPending && (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleVerifyPayment(p.id)}
                                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => setRejectModal(p)}
                                  className="px-3 py-1 rounded-lg bg-error/20 hover:bg-error/30 text-error text-xs font-bold uppercase cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: USER & ROLE MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, username, or email..."
                className="w-full max-w-sm h-10 px-3.5 bg-surface-container text-on-surface rounded-xl border border-outline-variant/40 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                    <tr>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Email &amp; Mobile</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Staff Code</th>
                      <th className="py-3 px-4 text-right">Change Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-surface-container-high/60 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-bold text-on-surface block">{u.full_name}</span>
                          <span className="text-xs text-on-surface-variant">@{u.username}</span>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-mono">{u.email}</div>
                          <div className="text-on-surface-variant">{u.mobile_number || 'No mobile linked'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <RoleBadge role={u.role} staffCode={u.staff_code} />
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-primary">{u.staff_code || '-'}</td>
                        <td className="py-3 px-4 text-right">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className="h-8 px-2.5 bg-surface-container-low text-on-surface rounded-lg border border-outline-variant/30 text-xs font-semibold cursor-pointer"
                          >
                            <option value="PLAYER">PLAYER</option>
                            <option value="TEAM_LEADER">TEAM_LEADER</option>
                            <option value="MATCH_MASTER">MATCH_MASTER</option>
                            <option value="SCORE_MASTER">SCORE_MASTER</option>
                            <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ACTIVITY LOGS */}
        {activeTab === 'audit' && (
          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl p-5">
            <h3 className="text-sm uppercase font-bold text-on-surface mb-3">
              Platform Activity Log
            </h3>
            <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
              {auditLogs.length === 0 ? (
                <p className="text-sm text-on-surface-variant py-6 text-center">No activity logged yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-0.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary uppercase text-xs">{log.action}</span>
                      <span className="text-[11px] text-outline">
                        {new Date(log.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </span>
                    </div>
                    <span className="text-on-surface text-xs">Target: {log.target_type} (#{log.target_id}) • Actor: {log.actor_role}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* CREATE TOURNAMENT MODAL */}
        {newTournModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleCreateTournament} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">
                  Create New Tournament
                </span>
                <button type="button" onClick={() => setNewTournModal(false)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Tournament Title</label>
                <input
                  type="text"
                  value={tournTitle}
                  onChange={(e) => setTournTitle(e.target.value)}
                  placeholder="e.g. Evening BGMI Squad Scrims"
                  required
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Game</label>
                  <select
                    value={tournGame}
                    onChange={(e) => setTournGame(e.target.value)}
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                  >
                    <option value="bgmi">BGMI (16 Slots)</option>
                    <option value="freefire">Free Fire MAX (12 Slots)</option>
                    <option value="clashofclans">Clash of Clans (2 Slots)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Entry Fee (₹)</label>
                  <input
                    type="number"
                    value={tournFee}
                    onChange={(e) => setTournFee(e.target.value)}
                    required
                    min="0"
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Start Time (IST)</label>
                  <input
                    type="text"
                    value={tournStartIST}
                    onChange={(e) => setTournStartIST(e.target.value)}
                    placeholder="09:00 PM IST"
                    required
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                  />
                  <span className="text-[10px] text-outline">11:00 AM - 11:00 PM IST</span>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">End Time (IST)</label>
                  <input
                    type="text"
                    value={tournEndIST}
                    onChange={(e) => setTournEndIST(e.target.value)}
                    placeholder="11:00 PM IST"
                    required
                    className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Description (Optional)</label>
                <input
                  type="text"
                  value={tournDesc}
                  onChange={(e) => setTournDesc(e.target.value)}
                  placeholder="e.g. 4-map classic squad scrims"
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setNewTournModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs uppercase font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold cursor-pointer"
                >
                  Publish Tournament
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SET ROOM CREDENTIALS MODAL */}
        {roomModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleSaveRoomCreds} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">
                  Room ID &amp; Password ({roomModal.title})
                </span>
                <button type="button" onClick={() => setRoomModal(null)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Custom Room ID</label>
                <input
                  type="text"
                  value={roomIdInput}
                  onChange={(e) => setRoomIdInput(e.target.value)}
                  placeholder="e.g. 4829104"
                  required
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Room Password</label>
                <input
                  type="text"
                  value={roomPassInput}
                  onChange={(e) => setRoomPassInput(e.target.value)}
                  placeholder="e.g. scrims2026"
                  required
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-mono"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={roomUnlockedInput}
                  onChange={(e) => setRoomUnlockedInput(e.target.checked)}
                  className="accent-primary"
                />
                <span>Unlock Room Credentials for Confirmed Players Now</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setRoomModal(null)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs uppercase font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold cursor-pointer"
                >
                  Save Room Info
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ASSIGN STAFF MODAL */}
        {assignModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleAssignStaff} className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-primary uppercase font-bold">
                  Assign Staff ({assignModal.title})
                </span>
                <button type="button" onClick={() => setAssignModal(null)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Match Master</label>
                <select
                  value={selectedMM}
                  onChange={(e) => setSelectedMM(e.target.value)}
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-semibold"
                >
                  <option value="">Select Match Master</option>
                  {matchMasters.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.username} ({m.staff_code || 'MM'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs uppercase text-on-surface font-semibold">Score Master</label>
                <select
                  value={selectedSM}
                  onChange={(e) => setSelectedSM(e.target.value)}
                  className="h-10 px-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm font-semibold"
                >
                  <option value="">Select Score Master</option>
                  {scoreMasters.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.username} ({s.staff_code || 'SM'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs uppercase font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold cursor-pointer"
                >
                  Save Staff
                </button>
              </div>
            </form>
          </div>
        )}

        {/* REJECT PAYMENT MODAL */}
        {rejectModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleRejectPayment} className="bg-surface-container border border-error/40 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-outline-variant/20">
                <span className="text-base text-error uppercase font-bold">Reject Payment</span>
                <button type="button" onClick={() => setRejectModal(null)} className="text-on-surface-variant hover:text-on-surface cursor-pointer">✕</button>
              </div>
              <p className="text-xs text-on-surface-variant">
                Rejecting payment for Slot #{rejectModal.booking?.slot_number} ({rejectModal.booking?.team_name}) releases the slot back to Available.
              </p>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason (e.g. UTR not found in bank statement)"
                rows={3}
                required
                className="p-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 text-sm"
              />
              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={() => setRejectModal(null)} className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold uppercase cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-error text-white text-xs font-bold uppercase cursor-pointer">
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
