'use client';

import { useState } from 'react';
import Sk from '@/components/ui/Sk';
import Doors from './Doors';
import HeroPoster from './HeroPoster';
import { usePathname } from 'next/navigation';
import { tappedFilm } from '@/lib/flight';

const PLOT = 'A group of friends head into the woods for one quiet weekend and find that somebody, or something, has been living in the cabin they rented. By the second night they start to understand why it was so cheap.';
const CAST = ['Shauna Macdonald', 'Natalie Mendoza', 'Alex Reid', 'Saskia Mulder', 'MyAnna Buring', 'Nora-Jane Noone', 'Oliver Milburn', 'Molly Kayll'];
const FACTS = [['Status', 'Released'], ['Released', '16 Sep 2026'], ['Runtime', '1h 34m'], ['Director', 'Neil Marshall'], ['Language', 'English'], ['TMDB', '7.5 / 10 · 3,000 votes']];
const PARTS = ['Atmosphere', 'Story', 'Characters', 'Pacing', 'Visuals', 'Thrill', 'Sound', 'Impact'];

const Button = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <span className={`btn-secondary skeleton sk ${className}`}><i className="sk-icon" />{children}</span>
);

/** The cast strip, also used by the player page skeleton. */
export function CastSkeleton() {
  return (
    <section className="vdetail-section">
      <p className="vdetail-h2">Cast</p>
      <ul className="cast-row detail-skel-cast">
        {CAST.map(name => (
          <li key={name}>
            <div className="cast-card">
              <div className="cast-avatar skeleton" />
              <div className="cast-info"><p className="cast-name"><Sk>{name}</Sk></p><p className="cast-character"><Sk>Sarah</Sk></p></div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * A film page while it loads: one of ours (`vault`) or a title on Stream. If a card was tapped to
 * get here, its poster and title are already known, and so is whether the film has been scored,
 * which decides what sits under the hero. Otherwise it draws a verdict without a score, the usual case.
 */
export default function DetailSkeleton({ kind }: { kind: 'vault' | 'stream' }) {
  const path = usePathname();
  const [film] = useState(() => (typeof window === 'undefined' ? null : tappedFilm(path)));
  const stream = kind === 'stream';
  const scored = !stream && film?.scored === true, unscored = !stream && film?.scored === false;

  return (
    <div className={`vdetail detail-skeleton${stream ? ' stream-detail' : ''}`} aria-busy="true" aria-label="Loading film">
      <div className="vdetail-hero vdetail-skel-hero">
        {!stream && <Doors shut />}
        <div className="vdetail-hero-shade" aria-hidden="true" />
        <div className="vdetail-hero-inner" aria-hidden="true">
          <span className="vdetail-back skeleton sk"><i className="sk-icon" />{stream ? 'Back to stream' : 'Back to vault'}</span>
          <div className="vdetail-hero-row">
            <HeroPoster />
            <div className="vdetail-hero-body">
              <p className="vdetail-title">{film?.title ?? <Sk>Last Shift</Sk>}</p>
              <p className="vdetail-meta"><Sk>2014 · Anthony DiBlasi · 1h 28m</Sk></p>
              <div className="vdetail-genre-row">
                <span className="vdetail-genre is-static skeleton sk"><i className="vault-dot" />Supernatural</span>
                {stream && <span className="vdetail-genre is-static skeleton sk">Thriller</span>}
              </div>
              {!stream && (
                <div className="vdetail-score-row">
                  {scored && (
                    <p className="vdetail-score">
                      <span className="skeleton vdetail-score-dial detail-skel-dial" />
                      <span className="vdetail-score-value"><Sk>8.5</Sk></span>
                      <span className="vdetail-score-denom"><Sk>/ 10</Sk></span>
                    </p>
                  )}
                  <span className="verdict-mark">
                    <span className="verdict-mark-label"><Sk>Verdict</Sk></span>
                    <span className="verdict-mark-word"><Sk>Peak</Sk></span>
                    <span className="skeleton verdict-mark-gauge detail-skel-gauge" />
                  </span>
                </div>
              )}
              <div className="vdetail-actions">
                {stream ? (
                  <>
                    <span className="btn-primary vdetail-watch-btn skeleton sk"><i className="sk-icon" />Play</span>
                    <Button className="for-member">Add to vault</Button>
                    <Button className="stream-detail-watchlist for-member">Watch later</Button>
                    <span className="btn-secondary watch-icon-action skeleton sk" />
                  </>
                ) : (
                  <>
                    <span className="btn-primary vdetail-watch-btn skeleton sk for-member"><i className="sk-icon" />Watch now</span>
                    <Button className="for-friend">Add to my vault</Button>
                    <Button className="for-member vdetail-desk">Save to stack</Button>
                    <Button className="for-owner vdetail-desk">Mark must watch</Button>
                    <Button className="for-owner">{scored ? 'Edit' : 'Score it'}</Button>
                    <Button className="for-guest">Share</Button>
                    <span className="vdetail-icon-actions vdetail-desk for-member">
                      <span className="icon-btn skeleton sk" /><span className="icon-btn skeleton sk" /><span className="icon-btn skeleton sk for-owner" />
                    </span>
                    <span className="more-menu vdetail-more for-member"><span className="icon-btn more-menu-btn skeleton sk" /></span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`vdetail-body${scored ? ' is-scored' : ''}`} aria-hidden="true">
        <div className="vdetail-top">
          <p className="vdetail-plot"><Sk>{PLOT}</Sk></p>
          {!stream && (
            <div className="custom-tags-panel for-owner">
              <div className="custom-tags-header"><span className="custom-tags-label">Your tags</span></div>
              <ul className="custom-tags-chips"><li className="custom-tag-input-item"><span className="custom-tag-input detail-skel-tag-pill">+ Add tag</span></li></ul>
            </div>
          )}
        </div>

        {stream && (
          <div className="vdetail-side">
            <p className="vdetail-side-title">Details</p>
            <dl className="vdetail-facts">
              {FACTS.map(([k, v]) => <div key={k} className="vdetail-fact"><dt>{k}</dt><dd><Sk>{v}</Sk></dd></div>)}
            </dl>
          </div>
        )}

        {unscored && (
          <div className="vdetail-side detail-skel-verdict">
            <p className="detail-skel-verdict-line"><Sk>One of 40 films marked garbage.</Sk></p>
            <p><Sk>2 of them are supernatural, this one included.</Sk></p>
            <div className="skeleton detail-skel-verdict-bar" />
          </div>
        )}

        {scored && (
          <section className="autopsy">
            <div className="autopsy-dial"><div className="detail-skel-apart"><i /></div></div>
            <div className="autopsy-report">
              <p className="autopsy-title">The <em>autopsy</em></p>
              <p className="autopsy-line"><Sk>Atmosphere and sound got full marks.</Sk></p>
              <ul className="autopsy-parts">{PARTS.map(p => <li key={p}><span>{p}</span><b><Sk>1</Sk></b></li>)}</ul>
              <dl className="autopsy-scores">
                {['Score', 'IMDb', 'Bonus point'].map(t => <div key={t}><dt><Sk>{t}</Sk></dt><dd><Sk>8.5</Sk></dd></div>)}
              </dl>
              <p className="autopsy-foot"><Sk>Logged 4 December 2026.</Sk></p>
            </div>
          </section>
        )}

        {(stream || scored || unscored) && <div className="vdetail-rest"><CastSkeleton /></div>}
      </div>
    </div>
  );
}
