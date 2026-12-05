import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import CinematicHero3D from '../components/CinematicHero3D.jsx';

export default function TournamentHub() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [tournaments, setTournaments] = useState([]);
  const [selectedGame, setSelectedGame] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewTourn, setPreviewTourn] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTournaments();
  }, []);

  // Scroll to tournaments section when navigating to /tournaments or #tournaments-grid
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const gameParam = params.get('game');
    if (gameParam && ['bgmi', 'freefire', 'clashofclans'].includes(gameParam)) {
      setSelectedGame(gameParam);
    }

    if (location.pathname === '/tournaments' || location.hash === '#tournaments-grid') {
      const timer = setTimeout(() => {
        document.getElementById('tournaments-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, location.hash, location.search]);

  const loadTournaments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tournaments');
      if (res.data?.success) {
        setTournaments(res.data.tournaments || []);
      }
    } catch {
      // keep empty state cleanly
    } finally {
      setLoading(false);
    }
  };

  const filteredTournaments = tournaments.filter((t) => {
    if (selectedGame !== 'all' && t.game_id !== selectedGame) return false;
    if (statusFilter === 'open' && t.status !== 'REGISTRATION_OPEN') return false;
    if (statusFilter === 'full' && t.status !== 'FULL' && !t.is_room_unlocked) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchesTitle = t.title?.toLowerCase().includes(q);
      const matchesGame = t.game_id?.toLowerCase().includes(q);
      const matchesId = t.id?.toLowerCase().includes(q);
      if (!matchesTitle && !matchesGame && !matchesId) return false;
    }
    return true;
  });

  const featured = tournaments[0] || null;

  const gameCounts = {
    all: tournaments.length,
    bgmi: tournaments.filter(t => t.game_id === 'bgmi').length,
    freefire: tournaments.filter(t => t.game_id === 'freefire').length,
    clashofclans: tournaments.filter(t => t.game_id === 'clashofclans').length
  };

  return (
    <div className="w-full pt-20 bg-background flex-1 flex flex-col justify-between">
      {/* Dynamic Ambient Background Glows */}
      <div className="relative w-full overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-gradient-to-b from-primary/15 via-amber-500/10 to-transparent rounded-full blur-[140px] -z-10"></div>
        <div className="pointer-events-none absolute top-[40%] -right-40 w-[500px] h-[500px] bg-secondary-container/10 rounded-full blur-[120px] -z-10"></div>
        <div className="pointer-events-none absolute top-[60%] -left-40 w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] -z-10"></div>

        <section className="w-full max-w-[1440px] mx-auto px-margin-mobile md:px-margin py-space-xl lg:py-space-2xl flex flex-col gap-space-2xl">

          {/* HERO SECTION */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-xl items-center">

            <div className="lg:col-span-6 flex flex-col gap-space-lg">
              {/* Live Status Pill */}
              <div className="inline-flex items-center gap-space-xs self-start px-space-sm py-1.5 rounded-full bg-surface-container-high/80 backdrop-blur-md text-primary border border-primary/30 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span className="font-label-badge text-label-badge uppercase tracking-widest text-primary font-bold">
                  {tournaments.length > 0
                    ? `${tournaments.length} Live Tournament${tournaments.length > 1 ? 's' : ''} Open`
                    : 'Competitive Esports Scrims Platform'}
                </span>
              </div>

              {/* Punchy Headline */}
              <div className="flex flex-col gap-space-xs">
                <h1 className="font-display-hero text-display-hero-mobile sm:text-display-hero text-on-surface tracking-tight uppercase leading-[1.05] font-extrabold">
                  DROP IN.
                  <br />
                  <span className="bg-gradient-to-r from-primary via-amber-400 to-amber-500 bg-clip-text text-transparent">
                    COMPETE.
                  </span>
                  <br />
                  CLAIM THE CUP.
                </h1>

                <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl leading-relaxed mt-2">
                  Pick your match, lock your squad slot in seconds, receive room ID &amp; password automatically, and track live 4-map leaderboards.
                </p>
              </div>

              {/* Call to Actions */}
              <div className="flex flex-wrap items-center gap-space-md pt-space-xs">
                <a
                  href="#tournaments-grid"
                  className="inline-flex items-center justify-center gap-space-xs px-space-xl py-3.5 rounded-xl bg-gradient-to-r from-primary to-primary-container hover:from-primary-container hover:to-secondary-container text-on-primary font-headline-sm text-headline-sm uppercase tracking-wider font-bold transition-all shadow-[0_4px_20px_rgba(234,88,12,0.35)] active:scale-95"
                >
                  <span className="material-symbols-outlined text-[18px]">sports_esports</span>
                  <span>Browse Tournaments</span>
                </a>

                {user?.role === 'SUPER_ADMIN' ? (
                  <Link
                    to="/admin"
                    className="inline-flex items-center justify-center gap-space-xs px-space-lg py-3.5 rounded-xl border border-primary/50 hover:border-primary bg-primary/10 text-primary font-headline-sm text-headline-sm uppercase tracking-wider font-bold transition-all active:scale-95 shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[18px]">add_circle</span>
                    <span>Manage &amp; Create Match</span>
                  </Link>
                ) : isAuthenticated ? (
                  <Link
                    to={featured ? `/room/${featured.id}` : '/dashboard'}
                    className="inline-flex items-center justify-center gap-space-xs px-space-lg py-3.5 rounded-xl border border-outline-variant/50 hover:border-primary/60 bg-surface-container-low text-on-surface hover:text-primary font-headline-sm text-headline-sm uppercase tracking-wider font-bold transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[18px] text-amber-400">dashboard</span>
                    <span>{featured ? 'Enter Live Arena' : 'View My Bookings'}</span>
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-space-xs px-space-lg py-3.5 rounded-xl border border-outline-variant/50 hover:border-primary/60 bg-surface-container-low text-on-surface hover:text-primary font-headline-sm text-headline-sm uppercase tracking-wider font-bold transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[18px] text-amber-400">person_add</span>
                    <span>Sign In / Register</span>
                  </Link>
                )}
              </div>

              {/* Quick 3-Step Player Guide Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-space-md border-t border-outline-variant/20 max-w-xl">
                <div className="p-3 rounded-xl bg-surface-container-low/80 border border-outline-variant/20 flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[11px] flex items-center justify-center font-bold">1</span>
                    Pick a Slot
                  </span>
                  <span className="text-[11px] text-on-surface-variant">10-minute hold while you pay</span>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low/80 border border-outline-variant/20 flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 text-[11px] flex items-center justify-center font-bold">2</span>
                    Verify UPI / UTR
                  </span>
                  <span className="text-[11px] text-on-surface-variant">Fast WhatsApp confirmation</span>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low/80 border border-outline-variant/20 flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 text-[11px] flex items-center justify-center font-bold">3</span>
                    Join Room &amp; Win
                  </span>
                  <span className="text-[11px] text-on-surface-variant">Room ID unlocks automatically</span>
                </div>
              </div>
            </div>

            {/* 3D Radiant Gold Trophy Canvas */}
            <div className="lg:col-span-6">
              <CinematicHero3D />
            </div>

          </div>

          {/* TOURNAMENTS SECTION */}
          <div id="tournaments-grid" className="scroll-mt-24 flex flex-col gap-space-lg pt-space-md">

            {/* Section Header, Search & Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md border-b border-outline-variant/20 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm bg-primary"></span>
                  <h2 className="font-headline-xl text-headline-xl text-on-surface font-extrabold uppercase tracking-tight">
                    Live &amp; Upcoming Tournaments
                  </h2>
                </div>
                <p className="text-body-sm text-on-surface-variant mt-0.5">
                  Choose a game and book your squad slot before capacity fills up.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Search Input */}
                <div className="relative flex-1 sm:flex-none sm:w-56">
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search matches..."
                    className="w-full h-9 pl-9 pr-3 bg-surface-container-low text-on-surface placeholder:text-outline/60 text-xs rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary"
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 px-3 bg-surface-container-low text-on-surface text-xs font-semibold rounded-xl border border-outline-variant/30 focus:outline-none focus:border-primary cursor-pointer"
                >
                  <option value="all">All Status</option>
                  <option value="open">Open Slots</option>
                  <option value="full">Full / Active</option>
                </select>

                {/* Game Filter Pills */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/30 overflow-x-auto">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'bgmi', label: 'BGMI' },
                    { id: 'freefire', label: 'Free Fire' },
                    { id: 'clashofclans', label: 'CoC' }
                  ].map(game => (
                    <button
                      key={game.id}
                      onClick={() => setSelectedGame(game.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        selectedGame === game.id
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      <span>{game.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        selectedGame === game.id ? 'bg-black/20 text-on-primary' : 'bg-surface-container-high text-on-surface-variant'
                      }`}>
                        {gameCounts[game.id]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tournament Content Display */}
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-on-surface-variant">
                <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                <span className="font-mono text-xs uppercase tracking-wider">Loading Tournaments...</span>
              </div>
            ) : filteredTournaments.length === 0 ? (
              <div className="relative rounded-3xl bg-surface-container-lowest border border-outline-variant/30 p-space-xl md:p-space-2xl overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-primary/15 via-transparent to-transparent rounded-full blur-3xl pointer-events-none"></div>

                <div className="relative max-w-2xl mx-auto flex flex-col items-center text-center gap-space-md">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-primary/20 to-surface-container border border-primary/40 flex items-center justify-center text-primary shadow-xl">
                    <span className="material-symbols-outlined text-4xl text-amber-400">emoji_events</span>
                  </div>

                  <h3 className="font-display-hero text-headline-xl md:text-display-sm uppercase font-extrabold tracking-tight text-on-surface">
                    {tournaments.length === 0 ? 'Next Matches Opening Soon' : 'No Matching Tournaments'}
                  </h3>

                  <p className="font-body-md text-body-md text-on-surface-variant max-w-lg leading-relaxed">
                    {tournaments.length === 0
                      ? 'New daily scrims and tournaments are published here by our organizers. Create your squad or complete your profile now so you are ready to book as soon as slots open!'
                      : 'Try clearing your search or selecting a different game filter.'}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                    {tournaments.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => { setSelectedGame('all'); setStatusFilter('all'); setSearchQuery(''); }}
                        className="px-6 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-sm uppercase tracking-wider font-bold shadow-lg transition-all cursor-pointer"
                      >
                        Show All Tournaments
                      </button>
                    ) : user?.role === 'SUPER_ADMIN' ? (
                      <Link
                        to="/admin"
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-headline-sm text-sm uppercase tracking-wider font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">add_circle</span>
                        <span>Create First Tournament</span>
                      </Link>
                    ) : (
                      <>
                        <Link
                          to={isAuthenticated ? '/team' : '/login'}
                          className="px-6 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-sm uppercase tracking-wider font-bold shadow-lg transition-all active:scale-95 flex items-center gap-2"
                        >
                          <span className="material-symbols-outlined text-[18px]">{isAuthenticated ? 'groups' : 'login'}</span>
                          <span>{isAuthenticated ? 'Build Your Squad' : 'Sign In to Play'}</span>
                        </Link>
                        {isAuthenticated && (
                          <Link
                            to="/profile"
                            className="px-6 py-3 rounded-xl bg-surface-container-high hover:bg-surface-bright border border-outline-variant/40 text-on-surface font-headline-sm text-sm uppercase tracking-wider font-bold transition-all flex items-center gap-2"
                          >
                            <span className="material-symbols-outlined text-[18px]">person</span>
                            <span>Complete Profile</span>
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* DYNAMIC TOURNAMENT CARDS GRID */
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-lg">
                {filteredTournaments.map((t) => {
                  const fillPct = t.stats?.fillPercentage || 0;
                  const booked = t.stats?.bookedSlots || 0;
                  const available = t.stats?.availableSlots ?? (t.max_participants - booked);
                  const total = t.max_participants || 16;
                  const isFull = booked >= total || t.status === 'FULL';

                  return (
                    <div
                      key={t.id}
                      className="group relative rounded-2xl bg-surface-container-lowest border border-outline-variant/30 hover:border-primary/60 p-5 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(0,0,0,0.45)] overflow-hidden"
                    >
                      {/* Top Banner Tag */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-md bg-surface-container-high border border-outline-variant/30 text-[10px] font-bold uppercase tracking-wider text-primary">
                            {t.game_id?.toUpperCase() || 'ESPORTS'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isFull
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-primary/15 text-primary border border-primary/30'
                          }`}>
                            {isFull ? 'Room Ready' : `${available} Left`}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-on-surface-variant font-semibold">
                          {t.start_time_ist}
                        </span>
                      </div>

                      {/* Tournament Title & Description */}
                      <div className="flex flex-col gap-1.5">
                        <h3 className="font-headline-md text-headline-md font-bold text-on-surface group-hover:text-primary transition-colors">
                          {t.title}
                        </h3>
                        <p className="text-body-sm text-on-surface-variant line-clamp-2">
                          {t.description || 'Official competitive tournament with verified live leaderboard scoring.'}
                        </p>
                      </div>

                      {/* Prize Distribution Breakdown */}
                      <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-400 uppercase">
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[15px]">emoji_events</span>
                            Total Prize Pool
                          </span>
                          <span>₹{(t.stats?.prizePool || 12000).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-[10px] text-center font-bold">
                          <span className="p-1 rounded bg-surface-container-high text-on-surface">1st ₹5,000</span>
                          <span className="p-1 rounded bg-surface-container-high text-on-surface">2nd ₹3,000</span>
                          <span className="p-1 rounded bg-surface-container-high text-on-surface">3rd ₹2,000</span>
                        </div>
                      </div>

                      {/* Slot Capacity Progress Bar */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex justify-between items-center text-[11px] font-bold text-on-surface-variant uppercase">
                          <span>Booked Slots</span>
                          <span className="font-mono text-primary">{booked} / {total} Teams</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${fillPct}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Action Bar */}
                      <div className="pt-3 border-t border-outline-variant/20 flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="text-[10px] text-on-surface-variant uppercase font-mono">Entry Fee</span>
                          <span className="text-base font-extrabold text-on-surface">₹{t.entry_fee}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewTourn(t)}
                            className="px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-bold uppercase transition-colors border border-outline-variant/30 cursor-pointer"
                          >
                            Details
                          </button>

                          <Link
                            to={isFull ? `/room/${t.id}` : `/book/${t.id}`}
                            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1 shadow-md active:scale-95"
                          >
                            <span>{isFull ? 'Live Room' : 'Book Slot'}</span>
                            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>

        </section>
      </div>

      {/* Quick Tournament Details & Rules Modal */}
      {previewTourn && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewTourn(null)}
        >
          <div
            className="bg-surface-container border border-outline-variant/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-outline-variant/20">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {previewTourn.game_id?.toUpperCase()} • {previewTourn.tournament_date}
                </span>
                <h3 className="text-xl font-bold text-on-surface mt-0.5">{previewTourn.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTourn(null)}
                className="p-1 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                <span className="text-on-surface-variant block">Schedule (IST)</span>
                <span className="font-bold text-on-surface text-sm">{previewTourn.start_time_ist} - {previewTourn.end_time_ist}</span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                <span className="text-on-surface-variant block">Entry Fee / Squad</span>
                <span className="font-bold text-primary text-sm">₹{previewTourn.entry_fee}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 space-y-1">
              <span className="text-xs font-bold uppercase text-on-surface">Rules &amp; Scoring</span>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {previewTourn.rules || 'Standard fair-play touch-only competition rules apply. 1st: ₹5,000 | 2nd: ₹3,000 | 3rd: ₹2,000 | 4th & 5th: ₹1,000 each.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Link
                to={`/room/${previewTourn.id}`}
                onClick={() => setPreviewTourn(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-bold uppercase border border-outline-variant/30"
              >
                Open Live Arena
              </Link>
              <Link
                to={`/book/${previewTourn.id}`}
                onClick={() => setPreviewTourn(null)}
                className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold uppercase shadow-lg"
              >
                Select a Slot
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
