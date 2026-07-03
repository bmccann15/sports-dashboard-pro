import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

type Competition = {
  id: string;
  name: string;
  shortName: string;
  sport: string;
  league: string;
  group: 'Core' | 'Soccer' | 'Tournaments';
};

type FavoriteTeam = {
  id: string;
  name: string;
  shortName: string;
  competitionId: string;
};

type DisplayMode = 'favorites' | 'all';

type AppSettings = {
  selectedCompetitions: string[];
  competitionModes: Record<string, DisplayMode>;
  favoriteTeams: FavoriteTeam[];
  hideFinals: boolean;
  autoRefresh: boolean;
};

type Game = {
  id: string;
  competitionId: string;
  competitionName: string;
  name: string;
  shortName: string;
  status: string;
  state: string;
  detail: string;
  date: string;
  venue?: string;
  home: TeamScore;
  away: TeamScore;
  favoriteMatch: boolean;
};

type TeamScore = {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  logo?: string;
  score?: string;
  winner?: boolean;
};

const VERSION = '1.0.0';
const STORAGE_KEY = 'sports-dashboard-pro-v1';

const COMPETITIONS: Competition[] = [
  { id: 'nhl', name: 'National Hockey League', shortName: 'NHL', sport: 'hockey', league: 'nhl', group: 'Core' },
  { id: 'nfl', name: 'National Football League', shortName: 'NFL', sport: 'football', league: 'nfl', group: 'Core' },
  { id: 'mlb', name: 'Major League Baseball', shortName: 'MLB', sport: 'baseball', league: 'mlb', group: 'Core' },
  { id: 'nba', name: 'National Basketball Association', shortName: 'NBA', sport: 'basketball', league: 'nba', group: 'Core' },
  { id: 'wnba', name: 'Women’s National Basketball Association', shortName: 'WNBA', sport: 'basketball', league: 'wnba', group: 'Core' },
  { id: 'mls', name: 'Major League Soccer', shortName: 'MLS', sport: 'soccer', league: 'usa.1', group: 'Soccer' },
  { id: 'epl', name: 'English Premier League', shortName: 'EPL', sport: 'soccer', league: 'eng.1', group: 'Soccer' },
  { id: 'uwc', name: 'FIFA World Cup', shortName: 'World Cup', sport: 'soccer', league: 'fifa.world', group: 'Tournaments' },
  { id: 'wwc', name: 'FIFA Women’s World Cup', shortName: 'Women’s WC', sport: 'soccer', league: 'fifa.wwc', group: 'Tournaments' },
  { id: 'uefaeuro', name: 'UEFA European Championship', shortName: 'EURO', sport: 'soccer', league: 'uefa.euro', group: 'Tournaments' },
  { id: 'olympics-soccer-men', name: 'Olympics Men’s Soccer', shortName: 'Olympics Soccer', sport: 'soccer', league: 'fifa.olympics', group: 'Tournaments' },
  { id: 'world-juniors', name: 'World Juniors Hockey', shortName: 'World Juniors', sport: 'hockey', league: 'iihf.world_junior', group: 'Tournaments' }
];

const DEFAULT_SETTINGS: AppSettings = {
  selectedCompetitions: ['nhl', 'nfl', 'mlb', 'nba', 'uwc'],
  competitionModes: { uwc: 'all' },
  favoriteTeams: [
    { id: '1', name: 'Boston Bruins', shortName: 'Bruins', competitionId: 'nhl' },
    { id: '2', name: 'Boston Celtics', shortName: 'Celtics', competitionId: 'nba' },
    { id: '17', name: 'New England Patriots', shortName: 'Patriots', competitionId: 'nfl' },
    { id: '2', name: 'Boston Red Sox', shortName: 'Red Sox', competitionId: 'mlb' },
    { id: '660', name: 'United States', shortName: 'United States', competitionId: 'uwc' }
  ],
  hideFinals: false,
  autoRefresh: true
};

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function getCompetition(id: string) {
  return COMPETITIONS.find((item) => item.id === id) ?? COMPETITIONS[0];
}

function isTodayOrSoon(dateText: string) {
  const date = new Date(dateText);
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 3);
  return date >= start && date <= end;
}

function friendlyDate(dateText: string) {
  const date = new Date(dateText);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date);
}

function teamKey(team: FavoriteTeam) {
  return `${team.competitionId}:${team.id}`;
}

async function fetchCompetitionGames(comp: Competition, settings: AppSettings): Promise<Game[]> {
  const endpoint = `https://site.api.espn.com/apis/site/v2/sports/${comp.sport}/${comp.league}/scoreboard?limit=100`;
  const response = await fetch(endpoint, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load ${comp.shortName}`);
  const data = await response.json();
  const events = Array.isArray(data.events) ? data.events : [];
  const favorites = new Set(settings.favoriteTeams.filter((team) => team.competitionId === comp.id).map((team) => team.id));
  const mode = settings.competitionModes[comp.id] ?? 'favorites';

  return events.map((event: any): Game | null => {
    const competition = event.competitions?.[0];
    const competitors = competition?.competitors ?? [];
    const homeRaw = competitors.find((item: any) => item.homeAway === 'home') ?? competitors[0];
    const awayRaw = competitors.find((item: any) => item.homeAway === 'away') ?? competitors[1];
    if (!homeRaw || !awayRaw) return null;

    const convert = (raw: any): TeamScore => ({
      id: String(raw.team?.id ?? raw.id ?? ''),
      name: raw.team?.displayName ?? raw.team?.name ?? 'Unknown',
      shortName: raw.team?.shortDisplayName ?? raw.team?.name ?? 'Team',
      abbreviation: raw.team?.abbreviation ?? '',
      logo: raw.team?.logo,
      score: raw.score,
      winner: raw.winner
    });

    const home = convert(homeRaw);
    const away = convert(awayRaw);
    const favoriteMatch = favorites.has(home.id) || favorites.has(away.id);
    if (mode === 'favorites' && favorites.size > 0 && !favoriteMatch) return null;
    if (!isTodayOrSoon(event.date)) return null;

    return {
      id: String(event.id),
      competitionId: comp.id,
      competitionName: comp.shortName,
      name: event.name ?? `${away.shortName} at ${home.shortName}`,
      shortName: event.shortName ?? `${away.abbreviation} @ ${home.abbreviation}`,
      status: event.status?.type?.description ?? 'Scheduled',
      state: event.status?.type?.state ?? 'pre',
      detail: event.status?.type?.detail ?? event.status?.type?.shortDetail ?? '',
      date: event.date,
      venue: competition?.venue?.fullName,
      home,
      away,
      favoriteMatch
    };
  }).filter(Boolean) as Game[];
}

function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'today' | 'favorites' | 'settings'>('today');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => saveSettings(settings), [settings]);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const selected = COMPETITIONS.filter((comp) => settings.selectedCompetitions.includes(comp.id));
      const results = await Promise.allSettled(selected.map((comp) => fetchCompetitionGames(comp, settings)));
      const loaded = results.flatMap((result) => result.status === 'fulfilled' ? result.value : []);
      setGames(loaded.sort((a, b) => Number(new Date(a.date)) - Number(new Date(b.date))));
      const failed = results.filter((result) => result.status === 'rejected').length;
      setError(failed ? `${failed} source${failed === 1 ? '' : 's'} could not be reached. The rest loaded normally.` : '');
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load scores.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, [settings.selectedCompetitions.join(','), JSON.stringify(settings.competitionModes), settings.favoriteTeams.length]);

  useEffect(() => {
    if (!settings.autoRefresh) return;
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [settings]);

  const filteredGames = useMemo(() => settings.hideFinals ? games.filter((game) => game.state !== 'post') : games, [games, settings.hideFinals]);
  const live = filteredGames.filter((game) => game.state === 'in');
  const upcoming = filteredGames.filter((game) => game.state === 'pre');
  const finals = filteredGames.filter((game) => game.state === 'post');

  function toggleCompetition(id: string) {
    setSettings((current) => ({
      ...current,
      selectedCompetitions: current.selectedCompetitions.includes(id)
        ? current.selectedCompetitions.filter((item) => item !== id)
        : [...current.selectedCompetitions, id]
    }));
  }

  function setMode(id: string, mode: DisplayMode) {
    setSettings((current) => ({ ...current, competitionModes: { ...current.competitionModes, [id]: mode } }));
  }

  function removeFavorite(key: string) {
    setSettings((current) => ({ ...current, favoriteTeams: current.favoriteTeams.filter((team) => teamKey(team) !== key) }));
  }

  function addQuickFavorite(team: FavoriteTeam) {
    setSettings((current) => {
      if (current.favoriteTeams.some((item) => teamKey(item) === teamKey(team))) return current;
      return { ...current, favoriteTeams: [...current.favoriteTeams, team] };
    });
  }

  return <div className="app-shell">
    <header className="hero">
      <div className="app-mark" aria-hidden="true"><span></span></div>
      <div>
        <p className="eyebrow">McCann Apps · v{VERSION}</p>
        <h1>Sports Dashboard Pro</h1>
        <p>Your teams, tournaments, live scores, and upcoming games in one clean dashboard.</p>
      </div>
    </header>

    <nav className="tabs" aria-label="Main sections">
      <button className={activeTab === 'today' ? 'active' : ''} onClick={() => setActiveTab('today')}>Today</button>
      <button className={activeTab === 'favorites' ? 'active' : ''} onClick={() => setActiveTab('favorites')}>Favorites</button>
      <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>Settings</button>
    </nav>

    {activeTab === 'today' && <main className="stack">
      <section className="summary-grid">
        <Stat label="Live" value={live.length} />
        <Stat label="Upcoming" value={upcoming.length} />
        <Stat label="Finals" value={finals.length} />
      </section>
      <section className="card control-card">
        <div>
          <h2>Scoreboard</h2>
          <p>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Ready to load scores'}</p>
        </div>
        <button className="primary" onClick={refresh}>{loading ? 'Loading…' : 'Refresh'}</button>
      </section>
      {error && <div className="notice">{error}</div>}
      <GameSection title="Live now" games={live} addQuickFavorite={addQuickFavorite} />
      <GameSection title="Upcoming" games={upcoming} addQuickFavorite={addQuickFavorite} />
      <GameSection title="Recent finals" games={finals} addQuickFavorite={addQuickFavorite} />
      {!loading && filteredGames.length === 0 && <EmptyState />}
    </main>}

    {activeTab === 'favorites' && <main className="stack">
      <section className="card">
        <h2>Selected competitions</h2>
        <p className="muted">Turn on leagues or tournaments. For World Cup-style competitions, choose all games or only games involving favorite teams.</p>
        <div className="competition-list">
          {COMPETITIONS.map((comp) => {
            const selected = settings.selectedCompetitions.includes(comp.id);
            return <div className="competition-row" key={comp.id}>
              <button className={selected ? 'pill selected' : 'pill'} onClick={() => toggleCompetition(comp.id)}>{selected ? '✓ ' : '+ '}{comp.shortName}</button>
              <div className="competition-copy"><strong>{comp.name}</strong><span>{comp.group}</span></div>
              {selected && <select value={settings.competitionModes[comp.id] ?? 'favorites'} onChange={(event) => setMode(comp.id, event.target.value as DisplayMode)}>
                <option value="favorites">Favorite teams only</option>
                <option value="all">All games</option>
              </select>}
            </div>;
          })}
        </div>
      </section>

      <section className="card">
        <h2>Favorite teams</h2>
        <p className="muted">Quick start favorites are included. Add more by tapping ☆ on any loaded game.</p>
        <div className="favorite-list">
          {settings.favoriteTeams.map((team) => <div className="favorite-chip" key={teamKey(team)}>
            <span>{team.shortName}</span><small>{getCompetition(team.competitionId).shortName}</small>
            <button onClick={() => removeFavorite(teamKey(team))}>×</button>
          </div>)}
        </div>
      </section>
    </main>}

    {activeTab === 'settings' && <main className="stack">
      <section className="card settings-grid">
        <label><input type="checkbox" checked={settings.autoRefresh} onChange={(event) => setSettings({ ...settings, autoRefresh: event.target.checked })} /> Auto-refresh every minute while open</label>
        <label><input type="checkbox" checked={settings.hideFinals} onChange={(event) => setSettings({ ...settings, hideFinals: event.target.checked })} /> Hide completed games</label>
      </section>
      <section className="card">
        <h2>Data note</h2>
        <p className="muted">Scores are pulled from public ESPN scoreboard feeds in your browser. If a competition has no current feed or no games in the next few days, it may appear empty.</p>
      </section>
    </main>}
  </div>;
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong></div>;
}

function GameSection({ title, games, addQuickFavorite }: { title: string; games: Game[]; addQuickFavorite: (team: FavoriteTeam) => void }) {
  if (!games.length) return null;
  return <section className="stack-small">
    <h2 className="section-title">{title}</h2>
    {games.map((game) => <GameCard key={`${game.competitionId}-${game.id}`} game={game} addQuickFavorite={addQuickFavorite} />)}
  </section>;
}

function GameCard({ game, addQuickFavorite }: { game: Game; addQuickFavorite: (team: FavoriteTeam) => void }) {
  const teams = [game.away, game.home];
  return <article className={`game-card ${game.state}`}>
    <div className="game-topline"><span>{game.competitionName}</span><strong>{game.state === 'pre' ? friendlyDate(game.date) : game.detail || game.status}</strong></div>
    <div className="teams">
      {teams.map((team) => <div className={`team-row ${team.winner ? 'winner' : ''}`} key={team.id}>
        <button className="star" title="Add favorite" onClick={() => addQuickFavorite({ id: team.id, name: team.name, shortName: team.shortName, competitionId: game.competitionId })}>☆</button>
        {team.logo && <img src={team.logo} alt="" />}
        <div><strong>{team.shortName}</strong><span>{team.abbreviation}</span></div>
        <b>{team.score ?? '-'}</b>
      </div>)}
    </div>
    {game.venue && <p className="venue">{game.venue}</p>}
  </article>;
}

function EmptyState() {
  return <section className="card empty">
    <h2>No games found</h2>
    <p>Try switching a competition to “All games” or adding more favorites from currently loaded leagues.</p>
  </section>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sports-dashboard-pro/sw.js').catch(() => undefined);
  });
}
