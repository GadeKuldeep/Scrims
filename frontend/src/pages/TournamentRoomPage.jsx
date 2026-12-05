import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { getSocket } from '../services/socket.js';
import RoleBadge from '../components/RoleBadge.jsx';

export default function TournamentRoomPage() {
  const { id: routeTournamentId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [tournamentsList, setTournamentsList] = useState([]);
  const [activeTournamentId, setActiveTournamentId] = useState(routeTournamentId || '');
  const [tournament, setTournament] = useState(null);
  const [credentials, setCredentials] = useState(null);
  const [activeTab, setActiveTab] = useState('scoreboard'); // 'scoreboard' or 'chat'
  const [activeMap, setActiveMap] = useState('Cumulative'); // 'Cumulative', 'Erangel', 'Livik', 'Rondo', 'Miramar'

  const [mapScores, setMapScores] = useState([]);
  const [aggregateLeaderboard, setAggregateLeaderboard] = useState([]);

  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const chatEndRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Sync route param changes
  useEffect(() => {
    if (routeTournamentId) {
      setActiveTournamentId(routeTournamentId);
    }
  }, [routeTournamentId]);

  // Fetch tournaments list on mount so /room without :id picks a real tournament
  useEffect(() => {
    async function initTournaments() {
      try {
        const res = await api.get('/tournaments');
        if (res.data?.success) {
          const list = res.data.tournaments || [];
          setTournamentsList(list);
          if (!routeTournamentId && list.length > 0) {
            setActiveTournamentId(list[0].id);
          } else if (!routeTournamentId && list.length === 0) {
            setLoading(false);
          }
        }
      } catch {
        setLoading(false);
      }
    }
    initTournaments();
  }, [routeTournamentId]);

  useEffect(() => {
    if (!activeTournamentId) return;

    setLoading(true);
    loadTournamentAndRoom();
    loadScores();
    loadChat();

    const socket = getSocket();
    socket.emit('room:join', { tournamentId: activeTournamentId });

    socket.on('chat:message', (msg) => {
      if (msg.tournament_id === activeTournamentId) {
        setChatMessages(prev => [...prev, msg]);
        scrollToBottom();
      }
    });

    socket.on('score:updated', (data) => {
      if (data.tournamentId === activeTournamentId) {
        loadScores();
      }
    });

    socket.on('scoreboard:refresh', (data) => {
      if (!data?.tournamentId || data.tournamentId === activeTournamentId) {
        loadScores();
      }
    });

    return () => {
      socket.emit('room:leave', { tournamentId: activeTournamentId });
      socket.off('chat:message');
      socket.off('score:updated');
      socket.off('scoreboard:refresh');
    };
  }, [activeTournamentId, activeMap, isAuthenticated]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadTournamentAndRoom = async () => {
    try {
      const res = await api.get(`/tournaments/${activeTournamentId}`);
      if (res.data?.success) {
        setTournament(res.data.tournament);
      } else {
        setTournament(null);
      }

      if (isAuthenticated) {
        try {
          const credRes = await api.get(`/tournaments/${activeTournamentId}/room-credentials`);
          if (credRes.data?.success) {
            setCredentials(credRes.data);
          }
        } catch {
          setCredentials(null);
        }
      } else {
        setCredentials(null);
      }
    } catch {
      setTournament(null);
    } finally {
      setLoading(false);
    }
  };

  const loadScores = async () => {
    if (!activeTournamentId) return;
    try {
      if (activeMap === 'Cumulative') {
        const res = await api.get(`/scores/${activeTournamentId}/leaderboard`);
        if (res.data?.success) {
          setAggregateLeaderboard(res.data.leaderboard || []);
        }
      } else {
        const res = await api.get(`/scores/${activeTournamentId}/map/${activeMap}`);
        if (res.data?.success) {
          setMapScores(res.data.scores || []);
        }
      }
    } catch {
      // ignore empty scoreboards
    }
  };

  const loadChat = async () => {
    if (!isAuthenticated || !activeTournamentId) return;
    try {
      const res = await api.get(`/chat/${activeTournamentId}/messages`);
      if (res.data?.success) {
        setChatMessages(res.data.messages || []);
        setTimeout(scrollToBottom, 200);
      }
    } catch {
      setChatMessages([]);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !isAuthenticated || !activeTournamentId) return;

    const socket = getSocket();
    socket.emit('chat:send', {
      tournamentId: activeTournamentId,
      message: newMessage.trim(),
      message_type: isAnnouncement ? 'ANNOUNCEMENT' : 'CHAT'
    });

    setNewMessage('');
    setIsAnnouncement(false);
  };

  const copyCreds = () => {
    if (credentials?.room_id) {
      navigator.clipboard.writeText(`Room ID: ${credentials.room_id} | Password: ${credentials.room_password || 'N/A'}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-container border-t-transparent rounded-full animate-spin"></div>
        <span className="font-label-badge text-primary uppercase animate-pulse">Loading Live Arena...</span>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-[70vh] pt-20 flex flex-col items-center justify-center gap-4 text-center px-4">
        <div className="w-16 h-16 rounded-2xl bg-surface-container-high border border-outline-variant/30 flex items-center justify-center text-primary mb-2 shadow-lg">
          <span className="material-symbols-outlined text-4xl">stadium</span>
        </div>
        <h2 className="font-headline-lg text-2xl uppercase font-bold text-on-surface tracking-wider">
          No Active Matches Right Now
        </h2>
        <p className="text-sm text-on-surface-variant max-w-md">
          Once a tournament is scheduled, you can view live 4-map standings, room IDs &amp; passwords, and team chat right here.
        </p>
        <div className="flex gap-3 mt-4">
          <Link to="/tournaments" className="px-5 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant/40 hover:border-primary text-on-surface text-xs font-bold uppercase tracking-wider transition-all">
            Browse Tournaments
          </Link>
          {user?.role === 'SUPER_ADMIN' && (
            <Link to="/admin" className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold uppercase tracking-wider shadow-lg hover:bg-primary-container transition-all">
              Create Tournament
            </Link>
          )}
        </div>
      </div>
    );
  }

  const isStaff = user && ['SUPER_ADMIN', 'MATCH_MASTER', 'SCORE_MASTER'].includes(user.role);

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between pb-space-3xl">
      {/* TOURNAMENT HEADER */}
      <section className="relative w-full bg-surface-container-lowest px-margin-mobile md:px-margin py-space-xl border-b border-outline-variant/30 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[340px] bg-primary-container/15 blur-[120px] pointer-events-none rounded-full"></div>

        <div className="relative max-w-[1440px] mx-auto flex flex-col gap-5">
          {/* Top Bar & Tournament Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase border ${
                tournament.is_room_unlocked
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}>
                <span className="w-2 h-2 rounded-full bg-current animate-ping"></span>
                {tournament.is_room_unlocked ? 'Room Unlocked' : 'Filling Slots'}
              </span>

              {tournamentsList.length > 1 && (
                <select
                  value={activeTournamentId}
                  onChange={(e) => {
                    setActiveTournamentId(e.target.value);
                    navigate(`/room/${e.target.value}`);
                  }}
                  className="h-9 px-3 bg-surface-container text-on-surface rounded-xl border border-outline-variant/40 text-xs font-bold cursor-pointer focus:outline-none focus:border-primary"
                >
                  {tournamentsList.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.start_time_ist})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container text-on-surface border border-outline-variant/30">
                <span className="material-symbols-outlined text-[15px] text-primary">verified_user</span>
                <span className="text-on-surface-variant">Host:</span>
                <strong className="text-on-surface">{tournament.matchMaster?.username || 'Super Admin'}</strong>
              </div>
              {tournament.scoreMaster && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container text-on-surface border border-outline-variant/30">
                  <span className="material-symbols-outlined text-[15px] text-amber-400">fact_check</span>
                  <span className="text-on-surface-variant">Scorer:</span>
                  <strong className="text-on-surface">{tournament.scoreMaster.username}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Title & Schedule Card */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1 max-w-3xl">
              <p className="text-xs text-primary uppercase tracking-wider font-bold">
                {tournament.game_id?.toUpperCase()} • {tournament.stats?.bookedSlots || 0}/{tournament.max_participants} Squads Confirmed
              </p>
              <h1 className="font-headline-xl text-2xl sm:text-3xl text-on-surface tracking-tight uppercase font-extrabold">
                {tournament.title}
              </h1>
              <p className="text-sm text-on-surface-variant">
                {tournament.description || 'Check live standings across maps and stay connected in room chat.'}
              </p>
            </div>

            <div className="flex items-center gap-4 bg-surface-container-low px-5 py-3 rounded-xl shadow-md border border-outline-variant/30 shrink-0">
              <div>
                <span className="text-[11px] text-on-surface-variant uppercase block">Prize Pool</span>
                <span className="text-xl text-primary font-extrabold">₹{(tournament.stats?.prizePool || 12000).toLocaleString('en-IN')}</span>
              </div>
              <div className="w-px h-10 bg-outline-variant/30"></div>
              <div>
                <span className="text-[11px] text-on-surface-variant uppercase block">Match Time</span>
                <span className="text-lg text-on-surface font-bold">{tournament.start_time_ist}</span>
              </div>
            </div>
          </div>

          {/* ROOM CREDENTIALS BANNER */}
          {credentials ? (
            <div className="w-full bg-gradient-to-r from-primary-container/20 via-surface-container to-surface-container-high rounded-xl p-5 shadow-lg border border-primary/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-md">
                  <span className="material-symbols-outlined text-[26px]">key</span>
                </div>
                <div>
                  <span className="text-xs uppercase text-primary tracking-wider font-bold block">
                    Custom Room Details
                  </span>
                  {credentials.room_id ? (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 mt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-on-surface-variant uppercase">Room ID:</span>
                        <span className="font-mono text-lg text-on-surface font-bold tracking-wider">{credentials.room_id}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-on-surface-variant uppercase">Password:</span>
                        <span className="font-mono text-lg text-primary font-bold tracking-wider">{credentials.room_password || 'N/A'}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-on-surface-variant mt-1">
                      {credentials.instructions}
                    </p>
                  )}
                </div>
              </div>

              {credentials.room_id && (
                <button
                  type="button"
                  onClick={copyCreds}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase tracking-wider font-bold transition-all shadow-md cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>{copied ? 'Copied!' : 'Copy ID & Password'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="w-full bg-surface-container rounded-xl p-4 border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface-variant shrink-0">
                  <span className="material-symbols-outlined text-[22px]">lock</span>
                </div>
                <div>
                  <span className="text-sm text-on-surface font-bold block">Room ID &amp; Password Protected</span>
                  <span className="text-xs text-on-surface-variant">
                    Only confirmed squads can view Room ID &amp; Password once all {tournament.max_participants} slots are filled.
                  </span>
                </div>
              </div>

              <Link
                to={`/book/${activeTournamentId}`}
                className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold shrink-0 shadow"
              >
                Book / Check Slot
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* MAIN DUAL VIEW: SCOREBOARD & CHAT TABS */}
      <div className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-lg flex flex-col gap-space-md">

        <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('scoreboard')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm uppercase font-bold transition-all cursor-pointer ${
                activeTab === 'scoreboard'
                  ? 'bg-primary text-on-primary shadow-md'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">leaderboard</span>
              <span>Live Standings</span>
            </button>

            <button
              onClick={() => setActiveTab('chat')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm uppercase font-bold transition-all cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-primary text-on-primary shadow-md'
                  : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">chat</span>
              <span>Lobby Chat</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Live Updates Active</span>
          </div>
        </div>

        {/* TAB 1: SCOREBOARD */}
        {activeTab === 'scoreboard' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {['Cumulative', 'Erangel', 'Livik', 'Rondo', 'Miramar'].map((map) => (
                <button
                  key={map}
                  onClick={() => setActiveMap(map)}
                  className={`px-4 py-2 rounded-xl text-xs uppercase font-bold transition-all shrink-0 cursor-pointer ${
                    activeMap === map
                      ? 'bg-surface-container-high border-2 border-primary text-primary shadow'
                      : 'bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant/30'
                  }`}
                >
                  {map === 'Cumulative' ? '🏆 Overall Standings' : `Map: ${map}`}
                </button>
              ))}
            </div>

            <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                {activeMap === 'Cumulative' ? (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                      <tr>
                        <th className="py-3 px-4">Rank</th>
                        <th className="py-3 px-4">Squad Name</th>
                        <th className="py-3 px-4 text-center">Matches</th>
                        <th className="py-3 px-4 text-center">Wins</th>
                        <th className="py-3 px-4 text-center">Kill Pts</th>
                        <th className="py-3 px-4 text-center">Placement Pts</th>
                        <th className="py-3 px-4 text-right">Total Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {aggregateLeaderboard.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-10 text-center text-on-surface-variant">
                            No match scores have been posted yet. Standings update here automatically during the match!
                          </td>
                        </tr>
                      ) : (
                        aggregateLeaderboard.map((team, idx) => (
                          <tr
                            key={team.slot_number}
                            className={`hover:bg-surface-container-high/60 transition-colors ${idx === 0 ? 'bg-primary-container/10 font-bold' : ''}`}
                          >
                            <td className="py-3 px-4 font-bold">
                              {idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : idx === 2 ? '🥉 #3' : `#${idx + 1}`}
                            </td>
                            <td className="py-3 px-4 uppercase font-bold text-on-surface flex items-center gap-2">
                              <span>{team.squad_name}</span>
                              <span className="text-[11px] text-outline">(Slot {team.slot_number})</span>
                            </td>
                            <td className="py-3 px-4 text-center">{team.matchesPlayed}</td>
                            <td className="py-3 px-4 text-center text-primary font-bold">{team.chickenDinners}</td>
                            <td className="py-3 px-4 text-center">{team.killPoints}</td>
                            <td className="py-3 px-4 text-center">{team.placementPoints}</td>
                            <td className="py-3 px-4 text-right text-base text-primary font-extrabold">{team.totalPoints}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-container-high border-b border-outline-variant/30 text-[11px] uppercase text-on-surface-variant">
                      <tr>
                        <th className="py-3 px-4">Placement</th>
                        <th className="py-3 px-4">Slot</th>
                        <th className="py-3 px-4">Squad Name</th>
                        <th className="py-3 px-4 text-center">Kills</th>
                        <th className="py-3 px-4 text-center">Kill Pts</th>
                        <th className="py-3 px-4 text-center">Place Pts</th>
                        <th className="py-3 px-4 text-right">Map Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {mapScores.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="py-10 text-center text-on-surface-variant">
                            Scores for {activeMap} have not been posted yet.
                          </td>
                        </tr>
                      ) : (
                        mapScores.map((s) => (
                          <tr key={s.slot_number} className="hover:bg-surface-container-high/60 transition-colors">
                            <td className="py-3 px-4 font-bold">
                              {s.placement === 1 ? '🥇 #1' : s.placement === 2 ? '🥈 #2' : s.placement === 3 ? '🥉 #3' : `#${s.placement || '-'}`}
                            </td>
                            <td className="py-3 px-4 font-semibold">Slot #{s.slot_number}</td>
                            <td className="py-3 px-4 uppercase font-bold text-on-surface">{s.squad_name}</td>
                            <td className="py-3 px-4 text-center font-bold">{s.kills}</td>
                            <td className="py-3 px-4 text-center">{s.kill_points}</td>
                            <td className="py-3 px-4 text-center">{s.placement_points}</td>
                            <td className="py-3 px-4 text-right text-primary font-bold">{s.total_points}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ROOM CHAT */}
        {activeTab === 'chat' && (
          <div className="rounded-xl bg-surface-container border border-outline-variant/30 overflow-hidden shadow-2xl flex flex-col h-[540px]">
            <div className="p-4 bg-surface-container-high border-b border-outline-variant/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">forum</span>
                <span className="text-sm uppercase font-bold text-on-surface">
                  {tournament.title} — Lobby Chat
                </span>
              </div>
              <span className="text-xs text-on-surface-variant">
                Verified Members &amp; Organizers
              </span>
            </div>

            <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3 bg-surface-container-low/50">
              {chatMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-on-surface-variant text-sm text-center px-4">
                  {isAuthenticated
                    ? 'No messages yet. Say hello or check announcements here!'
                    : 'Sign in with a confirmed booking to read and send room messages.'}
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col p-3 rounded-xl max-w-2xl ${
                      msg.message_type === 'ANNOUNCEMENT'
                        ? 'bg-primary-container/20 border border-primary-container/40 self-center w-full'
                        : msg.user_id === user?.id
                        ? 'bg-surface-container-high border border-outline-variant/40 self-end ml-12'
                        : 'bg-surface-container border border-outline-variant/20 self-start mr-12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-on-surface">{msg.username}</span>
                        <RoleBadge role={msg.user_role} />
                      </div>
                      <span className="text-[10px] text-outline">
                        {new Date(msg.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-sm text-on-surface leading-relaxed">{msg.message}</p>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {isAuthenticated ? (
              <form onSubmit={handleSendMessage} className="p-3 bg-surface-container-high border-t border-outline-variant/30 flex flex-col gap-2">
                {isStaff && (
                  <label className="flex items-center gap-2 text-xs uppercase text-primary font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnnouncement}
                      onChange={(e) => setIsAnnouncement(e.target.checked)}
                      className="accent-primary-container"
                    />
                    <span>Send as Official Announcement</span>
                  </label>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 h-11 px-4 bg-surface-container-low text-on-surface rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary text-sm"
                  />
                  <button
                    type="submit"
                    className="px-5 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs uppercase font-bold flex items-center gap-1.5 shadow transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Send</span>
                    <span className="material-symbols-outlined text-[16px]">send</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3 bg-surface-container text-center text-sm text-on-surface-variant">
                <Link to="/login" className="text-primary hover:underline font-semibold">Sign In</Link> to join lobby chat.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
