import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { radioQueue } from '../content/catalog';
import type { FeedTrack } from '../content/catalog';
import Cover from '../components/Cover';
import PageHeader from '../components/PageHeader';
import RadioVisual from '../components/RadioVisual';
import Reveal from '../components/Reveal';
import Seo from '../components/Seo';
import { radioSeo } from '../lib/seo';

/**
 * KINETIC RADIO — the whole catalogue, shuffled, one track after another.
 * -----------------------------------------------------------------------------
 * Playback is SoundCloud's widget, driven from here through its JS API: the
 * iframe is a single pixel in the corner and never seen, and this page is the
 * transport. That keeps every play counted on the artist's own track, which an
 * audio file copied onto this server would not.
 *
 * Nothing reaches SoundCloud until someone presses start — not the iframe, not
 * even the API script, which is itself a third-party request. That is the same
 * rule the embedded players on the record pages follow.
 *
 * The visual beside it is generative and does not listen to the audio; it
 * cannot, through a cross-origin iframe. RadioVisual says why at length.
 * -----------------------------------------------------------------------------
 */

const API = 'https://w.soundcloud.com/player/api.js';

type Widget = {
  bind: (event: string, fn: (payload?: { currentPosition?: number }) => void) => void;
  load: (url: string, options: Record<string, unknown>) => void;
  play: () => void;
  pause: () => void;
  getDuration: (fn: (ms: number) => void) => void;
};

declare global {
  interface Window {
    SC?: {
      Widget: ((el: HTMLIFrameElement) => Widget) & {
        Events: { READY: string; FINISH: string; PLAY_PROGRESS: string; PLAY: string; PAUSE: string };
      };
    };
  }
}

/** Fisher–Yates. Runs in the browser only — see radioQueue on why. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const widgetSrc = (url: string, accent: string) =>
  `https://w.soundcloud.com/player/?${new URLSearchParams({
    url,
    color: accent.replace('#', ''),
    auto_play: 'true',
    hide_related: 'true',
    show_comments: 'false',
    show_user: 'false',
    show_teaser: 'false',
    visual: 'false',
  })}`;

const mmss = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export default function Radio() {
  const catalogue = useMemo(() => radioQueue(), []);

  const [queue, setQueue] = useState<FeedTrack[]>([]);
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const widgetRef = useRef<Widget | null>(null);
  // The handlers below are bound once, inside the widget's READY event, so they
  // close over the first render. The queue and position live in refs so those
  // handlers always see the current ones.
  const queueRef = useRef<FeedTrack[]>([]);
  const indexRef = useRef(0);
  useEffect(() => {
    queueRef.current = queue;
    indexRef.current = index;
  }, [queue, index]);

  const track = queue[index];
  const accent = track?.accent ?? '#FF4D12';

  const playAt = useCallback((next: number) => {
    const list = queueRef.current;
    const item = list[((next % list.length) + list.length) % list.length];
    if (!item || !widgetRef.current) return;
    setIndex(((next % list.length) + list.length) % list.length);
    setElapsed(0);
    setDuration(0);
    widgetRef.current.load(item.url, {
      auto_play: true,
      color: item.accent.replace('#', ''),
      hide_related: true,
      show_comments: false,
      show_user: false,
    });
  }, []);

  /* ---- start: shuffle, then load the script and the iframe ------------- */
  const start = useCallback(() => {
    const order = shuffle(catalogue);
    queueRef.current = order;
    setQueue(order);
    setIndex(0);
    setStarted(true);
  }, [catalogue]);

  useEffect(() => {
    if (!started || !iframeRef.current || widgetRef.current) return;

    let cancelled = false;

    const attach = () => {
      if (cancelled || !iframeRef.current || !window.SC) return;
      const widget = window.SC.Widget(iframeRef.current);
      widgetRef.current = widget;
      const events = window.SC.Widget.Events;

      widget.bind(events.READY, () => {
        widget.getDuration((ms) => setDuration(ms / 1000));
      });
      widget.bind(events.PLAY, () => {
        setPlaying(true);
        widget.getDuration((ms) => setDuration(ms / 1000));
      });
      widget.bind(events.PAUSE, () => setPlaying(false));
      widget.bind(events.PLAY_PROGRESS, (payload) => {
        if (payload?.currentPosition != null) setElapsed(payload.currentPosition / 1000);
      });
      // The whole point of a radio: it does not stop at the end of a track.
      widget.bind(events.FINISH, () => playAt(indexRef.current + 1));
    };

    if (window.SC) {
      attach();
      return;
    }
    const script = document.createElement('script');
    script.src = API;
    script.async = true;
    script.addEventListener('load', attach);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [started, playAt]);

  const toggle = useCallback(() => {
    const widget = widgetRef.current;
    if (!widget) return;
    if (playing) widget.pause();
    else widget.play();
  }, [playing]);

  // Space plays and pauses, arrows skip — a radio you have to aim a mouse at
  // is a worse radio.
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'ArrowRight') playAt(indexRef.current + 1);
      else if (e.key === 'ArrowLeft') playAt(indexRef.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, toggle, playAt]);

  const progress = duration > 0 ? Math.min(elapsed / duration, 1) : 0;

  return (
    <>
      <Seo route={radioSeo()} />

      <PageHeader
        eyebrow="Radio"
        title={
          <>
            Press play
            <br />
            and leave it<span className="accent-text">.</span>
          </>
        }
        intro="The whole catalogue on shuffle, one track after another, for as long as you let it run."
        meta={[
          { k: 'Tracks', v: String(catalogue.length) },
          { k: 'Artists', v: String(new Set(catalogue.map((t) => t.artistSlug)).size) },
          {
            k: 'Running time',
            v: `${Math.round(catalogue.reduce((n, t) => n + (t.durationSec ?? 0), 0) / 3600)} h`,
          },
        ]}
      />

      <section className="border-b border-white/10" style={{ ['--accent' as string]: accent }}>
        <div className="shell py-12 lg:py-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
            {/* ------------------------------------------------- the stage */}
            <div className="lg:col-span-7">
              <div className="relative aspect-square w-full overflow-hidden border border-white/10 bg-ink-800 sm:aspect-[4/3] lg:aspect-square">
                <RadioVisual
                  seed={track?.id ?? 'kinetic'}
                  accent={accent}
                  progress={progress}
                  playing={playing}
                />

                {!started && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-ink/70 px-8 text-center backdrop-blur-sm">
                    <button type="button" onClick={start} className="btn-signal">
                      Start the radio ▶
                    </button>
                    <p className="max-w-sm text-xs leading-relaxed text-chrome-400">
                      Plays through SoundCloud. Nothing is requested from them until you press
                      this.
                    </p>
                  </div>
                )}
              </div>

              {started && (
                <div className="mt-5 flex items-center gap-5">
                  <button
                    type="button"
                    onClick={() => playAt(index - 1)}
                    className="label transition-colors hover:!text-paper"
                    aria-label="Previous track"
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    onClick={toggle}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/20 text-paper transition-colors hover:border-[color:var(--accent)]"
                    aria-label={playing ? 'Pause' : 'Play'}
                  >
                    {playing ? '❚❚' : '▶'}
                  </button>
                  <button
                    type="button"
                    onClick={() => playAt(index + 1)}
                    className="label transition-colors hover:!text-paper"
                    aria-label="Next track"
                  >
                    ⏭
                  </button>

                  <div className="ml-2 flex-1">
                    <div className="h-px w-full bg-white/15">
                      <div
                        className="h-px transition-[width] duration-500 ease-linear"
                        style={{ width: `${progress * 100}%`, background: accent }}
                      />
                    </div>
                  </div>

                  <p className="shrink-0 font-mono text-xs text-chrome-400">
                    {mmss(elapsed)} / {duration ? mmss(duration) : '—:—'}
                  </p>
                </div>
              )}
            </div>

            {/* -------------------------------------------- what is playing */}
            <div className="lg:col-span-5">
              <p className="label mb-7">{started ? 'Now playing' : 'Up first'}</p>

              {started && track ? (
                <>
                  <div className="flex items-start gap-5">
                    <div className="w-24 shrink-0 sm:w-28">
                      <Cover
                        seed={track.id}
                        accent={accent}
                        label={`${track.artistName} — ${track.title}`}
                        image={track.artwork}
                        srcset={track.artworkSrcset}
                        className="aspect-square w-full border border-white/10"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="display-tight text-balance break-words text-2xl leading-tight sm:text-3xl">
                        {track.title}
                      </h2>
                      <p className="mt-3 font-mono text-sm text-chrome">
                        <Link
                          to={`/roster/${track.artistSlug}/`}
                          className="link-underline hover:text-paper"
                        >
                          {track.artistName}
                        </Link>
                      </p>
                      {track.releaseSlug && track.releaseTitle && (
                        <p className="mt-2 font-mono text-sm text-chrome-400">
                          from{' '}
                          <Link
                            to={`/releases/${track.releaseSlug}/`}
                            className="link-underline hover:text-paper"
                          >
                            {track.releaseTitle}
                          </Link>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-8 flex flex-wrap gap-3">
                    {/* The record's own page, never the label front page:
                        sending someone who just heard a track to a shop index
                        makes them hunt for what they were listening to. */}
                    {track.bandcampUrl && (
                      <a
                        href={track.bandcampUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="btn-ghost"
                      >
                        Buy this record ↗
                      </a>
                    )}
                    <a
                      href={track.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="btn-ghost"
                    >
                      Open on SoundCloud ↗
                    </a>
                  </div>

                  {/* What is queued behind it, so the radio is not a black box. */}
                  <p className="label mb-5 mt-12">Next</p>
                  <ol className="space-y-px bg-white/10">
                    {[1, 2, 3, 4].map((offset) => {
                      const up = queue[(index + offset) % queue.length];
                      if (!up) return null;
                      return (
                        <li key={up.id} className="bg-ink">
                          <button
                            type="button"
                            onClick={() => playAt(index + offset)}
                            className="group flex w-full items-baseline gap-4 px-4 py-3 text-left transition-colors hover:bg-ink-800"
                          >
                            <span className="label w-6 shrink-0">{offset}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm text-paper">{up.title}</span>
                              <span className="block truncate font-mono text-xs text-chrome-400">
                                {up.artistName}
                              </span>
                            </span>
                            <span
                              className="shrink-0 font-mono text-xs text-chrome-400"
                              style={{ color: up.accent }}
                            >
                              ▶
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : (
                <p className="max-w-md leading-relaxed text-chrome">
                  {catalogue.length} tracks from the whole roster, shuffled fresh every time the
                  page loads. Press start and it runs on its own — space to pause, arrow keys to
                  skip.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* The player itself. One pixel, out of the way: this page is the
            transport, and the widget's own interface would be a second set of
            controls disagreeing with the first. */}
        {started && track && (
          <iframe
            ref={iframeRef}
            title="Kinetic Distro radio player"
            src={widgetSrc(queue[0].url, queue[0].accent)}
            allow="autoplay"
            className="pointer-events-none absolute h-px w-px opacity-0"
            aria-hidden="true"
          />
        )}
      </section>

      {/* --------------------------------------------------------- the why */}
      <section className="bg-ink-800">
        <div className="shell grid grid-cols-1 gap-12 py-20 lg:grid-cols-12 lg:py-24">
          <Reveal className="lg:col-span-4">
            <p className="label">What this is</p>
          </Reveal>
          <div className="space-y-6 leading-relaxed text-chrome lg:col-span-8">
            <Reveal>
              <p className="text-balance text-xl leading-snug text-paper sm:text-2xl">
                A label is easier to understand in an hour of listening than in an hour of
                reading about it.
              </p>
            </Reveal>
            <Reveal delay={60}>
              <p>
                The radio holds every track the label has released — {catalogue.length} of them,
                across {new Set(catalogue.map((t) => t.artistSlug)).size} artists — and plays them
                in a different order each time. Nothing is programmed, nothing is sequenced for
                effect. A doom soul record follows a filter house track because that is what came
                out of the shuffle, and the collisions are usually the point.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <p>
                Everything plays through SoundCloud, from the artist&rsquo;s own track rather than
                a copy sitting on this server, so every listen is counted where it should be.
                Nothing is requested from them — not the player, not the script that drives it —
                until you press start.
              </p>
            </Reveal>
            <Reveal delay={180}>
              <p>
                The shape turning beside the music is drawn here, from the track&rsquo;s own
                identity and how far through it you are. It is not reading the audio: a player
                inside a frame from another site cannot be listened to by the page around it. It
                is a signal, not a spectrum, and it would be easy and dishonest to claim
                otherwise.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <p>
                If something stops you in your tracks, the artist and the record it came from are
                named beside it, and both go where you would expect.
              </p>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
