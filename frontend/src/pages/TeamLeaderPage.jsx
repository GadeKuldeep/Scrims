import React, { useState, useEffect } from 'react';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function TeamLeaderPage() {
  const { user, updateUserProfile } = useAuth();
  const [team, setTeam] = useState(null);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create Team Form State
  const [createTeamName, setCreateTeamName] = useState('');
  const [createTeamTag, setCreateTeamTag] = useState('');
  const [createTeamBio, setCreateTeamBio] = useState('');

  // Invite Member State
  const [inviteInput, setInviteInput] = useState('');
  const [inviting, setInviting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadTeam();
  }, []);

  const loadTeam = async () => {
    setLoading(true);
    try {
      const [teamRes, invRes] = await Promise.all([
        api.get('/teams/my'),
        api.get('/teams/invitations/my').catch(() => ({ data: { invitations: [] } }))
      ]);
      if (teamRes.data?.success) {
        setTeam(teamRes.data.team);
      }
      if (invRes.data?.invitations) {
        setPendingInvites(invRes.data.invitations || []);
      }
    } catch {
      setError('Failed to load squad details.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await api.post('/teams', {
        name: createTeamName.trim(),
        tag: createTeamTag.trim(),
        bio: createTeamBio.trim(),
        in_game_id: user?.in_game_id
      });
      if (res.data?.success) {
        if (user?.role === 'PLAYER') {
          updateUserProfile({ role: 'TEAM_LEADER' });
        }
        setFeedback(`Squad "${res.data.team.name}" created! You can now invite teammates.`);
        loadTeam();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!inviteInput.trim() || !team?.id) return;

    setInviting(true);
    setError('');
    setFeedback('');

    try {
      const res = await api.post(`/teams/${team.id}/invite`, {
        username_or_email: inviteInput.trim()
      });
      if (res.data?.success) {
        setFeedback(`Invitation sent to ${inviteInput.trim()}.`);
        setInviteInput('');
        loadTeam();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setInviting(false);
    }
  };

  const handleRespondInvite = async (invId, action) => {
    setError('');
    try {
      const res = await api.post(`/teams/invitations/${invId}/respond`, { action });
      if (res.data?.success) {
        setFeedback(res.data.message);
        loadTeam();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    if (!window.confirm('Remove this player from your squad?')) return;
    setError('');
    try {
      const res = await api.delete(`/teams/${team.id}/members/${memberUserId}`);
      if (res.data?.success) {
        setFeedback('Player removed from squad.');
        loadTeam();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Squad...</span>
      </div>
    );
  }

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-md flex flex-col gap-space-lg">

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

        {!team ? (
          <div className="max-w-xl mx-auto w-full flex flex-col gap-6 my-6">
            {pendingInvites.length > 0 && (
              <div className="bg-surface-container rounded-2xl p-6 border border-primary/40 shadow-xl space-y-3">
                <h2 className="text-base font-bold uppercase text-primary flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">mail</span>
                  You Have Squad Invitations!
                </h2>
                {pendingInvites.map((inv) => (
                  <div key={inv.id} className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-on-surface block">
                        {inv.team?.name || 'Squad'} [{inv.team?.tag || 'TAG'}]
                      </span>
                      <span className="text-xs text-on-surface-variant">From @{inv.invited_by_username}</span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv.id, 'ACCEPT')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondInvite(inv.id, 'DECLINE')}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-high text-on-surface-variant text-xs font-bold uppercase cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-surface-container rounded-2xl p-6 sm:p-8 border border-outline-variant/30 shadow-2xl flex flex-col gap-5">
              <div className="flex flex-col gap-1 pb-3 border-b border-outline-variant/20">
                <span className="text-xs text-primary uppercase font-bold">Squad Setup</span>
                <h1 className="font-headline-lg text-2xl uppercase font-bold text-on-surface">
                  Create Your Squad
                </h1>
                <p className="text-sm text-on-surface-variant">
                  Create a team roster to book tournament slots and invite up to 3 teammates.
                </p>
              </div>

              <form onSubmit={handleCreateTeam} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Squad Name</label>
                  <input
                    type="text"
                    value={createTeamName}
                    onChange={(e) => setCreateTeamName(e.target.value)}
                    placeholder="e.g. Phoenix Esports"
                    required
                    className="h-11 px-3.5 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary text-sm"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Short Tag (2-5 Letters)</label>
                  <input
                    type="text"
                    value={createTeamTag}
                    onChange={(e) => setCreateTeamTag(e.target.value)}
                    placeholder="e.g. PHX"
                    maxLength={5}
                    required
                    className="h-11 px-3.5 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary text-sm uppercase font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs uppercase text-on-surface font-semibold">Squad Bio (Optional)</label>
                  <textarea
                    value={createTeamBio}
                    onChange={(e) => setCreateTeamBio(e.target.value)}
                    placeholder="Tell other players about your squad..."
                    rows={3}
                    className="p-3 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm uppercase font-bold shadow-lg transition-all active:scale-[0.99] cursor-pointer"
                >
                  Create Squad
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">

            {/* Squad Hero Banner */}
            <section className="w-full bg-surface-container-low rounded-2xl p-6 border border-outline-variant/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={team.logo_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150'}
                  alt={team.name}
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-primary/40 shadow-md"
                />
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h1 className="font-headline-lg text-2xl uppercase font-bold text-on-surface">
                      {team.name}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded bg-primary text-on-primary text-xs font-bold">
                      [{team.tag}]
                    </span>
                  </div>
                  <span className="text-sm text-on-surface-variant max-w-xl">
                    {team.bio || 'Official SCRIMS Registered Squad'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-3.5 py-1.5 rounded-xl bg-surface-container text-sm text-emerald-400 font-bold border border-emerald-500/30">
                  {team.members?.length || 1} / 4 Players
                </span>
              </div>
            </section>

            {/* Split Grid: Roster List / Invite Form */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

              <section className="lg:col-span-7">
                <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
                  <div className="p-4 bg-surface-container-high border-b border-outline-variant/30 flex items-center justify-between">
                    <span className="text-sm uppercase font-bold text-on-surface">
                      Squad Members ({team.members?.length || 1})
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-surface-container-low border-b border-outline-variant/20 text-[11px] uppercase text-on-surface-variant">
                        <tr>
                          <th className="py-3 px-4">Player</th>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4">In-Game ID</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/20">
                        {team.members?.map((m) => (
                          <tr key={m.id} className="hover:bg-surface-container-high/60 transition-colors">
                            <td className="py-3 px-4 flex items-center gap-2.5 font-bold text-on-surface">
                              <img
                                src={m.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                                alt=""
                                className="w-7 h-7 rounded-full object-cover"
                              />
                              <span>{m.username}</span>
                            </td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded bg-surface-container-high text-[11px] uppercase font-bold text-primary">
                                {m.role}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">{m.in_game_id || 'Not Linked'}</td>
                            <td className="py-3 px-4 text-right">
                              {m.role !== 'LEADER' && user?.id === team.leader_id && (
                                <button
                                  onClick={() => handleRemoveMember(m.user_id)}
                                  className="text-xs text-error hover:underline uppercase font-bold cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <section className="lg:col-span-5">
                <form onSubmit={handleInviteMember} className="rounded-xl bg-surface-container border border-outline-variant/30 p-6 shadow-xl flex flex-col gap-4">
                  <div className="flex flex-col gap-1 pb-2 border-b border-outline-variant/20">
                    <span className="text-sm uppercase font-bold text-primary">Invite a Player</span>
                    <p className="text-xs text-on-surface-variant">
                      Enter a registered player&apos;s username or Gmail address to invite them to your squad.
                    </p>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs uppercase text-on-surface font-semibold">Username or Email</label>
                    <input
                      type="text"
                      value={inviteInput}
                      onChange={(e) => setInviteInput(e.target.value)}
                      placeholder="e.g. player@gmail.com"
                      required
                      className="h-11 px-3.5 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={inviting}
                    className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold shadow transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {inviting ? 'Sending Invite...' : 'Send Squad Invite'}
                  </button>
                </form>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
