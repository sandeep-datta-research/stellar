import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search as SearchIcon, User, X } from 'lucide-react';
import { useMochy } from '../store/MochyContext';
import { MOODS, fetchSuggestions, searchMusic } from '../services/musicApi';
import { Track } from '../types';
import { TrackRow } from '../components/TrackRow';
import { makeFallbackCover } from '../utils';

export const SearchScreen: React.FC = () => {
  const { setRoute, registerTracks, trending, discoverTracks } = useMochy();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeMood, setActiveMood] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const [tracks, suggs] = await Promise.all([
        searchMusic(trimmed),
        activeMood ? Promise.resolve([]) : fetchSuggestions(trimmed),
      ]);
      registerTracks(tracks);
      setResults(tracks);
      setSuggestions(suggs);
      setLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, registerTracks, activeMood]);

  const coverPool = [...trending, ...discoverTracks].map((t) => t.artwork).filter(Boolean);

  return (
    <div>
      <header className="mochy-topbar">
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--faint)', letterSpacing: '0.04em' }}>DISCOVER</span>
        <button type="button" className="icon-circle press" onClick={() => setRoute('profile')} aria-label="Profile">
          <User size={18} />
        </button>
      </header>

      <div className="page-wrap">
        <h1 className="page-title">Search</h1>

        <div className="search-pill">
          <SearchIcon size={19} color="var(--faint)" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setActiveMood(null);
              setQuery(e.target.value);
            }}
            placeholder="Search songs, artists, or albums..."
          />
          {loading && <Loader2 size={18} className="vinyl-spin" color="var(--soft)" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveMood(null);
                setResults([]);
              }}
              aria-label="Clear search"
              style={{ color: 'var(--soft)' }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Clean autocomplete suggestions (no source/provider clutter) */}
        {suggestions.length > 0 && query.trim() && (
          <div className="chip-row" style={{ marginTop: 12 }}>
            {suggestions.slice(0, 6).map((s) => (
              <button
                key={s}
                type="button"
                className="chip press"
                style={{ fontSize: 12.5, padding: '6px 13px', background: 'rgba(255,255,255,0.06)' }}
                onClick={() => setQuery(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Results or Moods & moments */}
        {query.trim() ? (
          <section style={{ marginTop: 22 }}>
            <div className="section-head" style={{ marginTop: 10 }}>
              <h2>{activeMood ? `${activeMood}` : `Top results`}</h2>
              <span style={{ fontSize: 12.5, color: 'var(--faint)' }}>
                {results.length} track{results.length === 1 ? '' : 's'}
              </span>
            </div>
            {results.length === 0 && !loading ? (
              <div className="mochy-card" style={{ textAlign: 'center', color: 'var(--soft)', padding: 36 }}>
                No tracks found. Try another search term.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {results.map((track, idx) => (
                  <TrackRow key={track.id} track={track} list={results} index={idx} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <section style={{ marginTop: 28 }}>
            <div className="section-head" style={{ marginTop: 0, borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
              <h2>Moods & moments</h2>
            </div>
            <div className="mood-grid">
              {MOODS.map((mood, idx) => {
                const c1 = coverPool[(idx * 2) % Math.max(1, coverPool.length)] || makeFallbackCover(mood.label, idx);
                const c2 = coverPool[(idx * 2 + 1) % Math.max(1, coverPool.length)] || makeFallbackCover(mood.label, idx + 7);
                return (
                  <button
                    key={mood.id}
                    type="button"
                    className="mood-card press"
                    style={{ background: mood.gradient }}
                    onClick={() => {
                      setActiveMood(mood.label);
                      setQuery(mood.query);
                    }}
                  >
                    <span className="mood-card-label">{mood.label}</span>
                    <div className="mood-card-tiles">
                      <img className="mood-card-tile" src={c1} alt="" referrerPolicy="no-referrer" />
                      <img className="mood-card-tile" src={c2} alt="" referrerPolicy="no-referrer" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
