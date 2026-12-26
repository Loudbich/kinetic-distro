import { useState } from 'react';
import art from '../content/covers.generated.json';
import Cover from './Cover';

/**
 * YOUTUBE PLAYBACK — loaded on demand, never before.
 * -----------------------------------------------------------------------------
 * Same standard as the SoundCloud player beside it: the embed is a third-party
 * iframe, so nothing reaches YouTube until a visitor presses play.
 *
 * The facade is the clip's own frame — the one YouTube shows — but served from
 * this site. Pointing at i.ytimg.com would have put a request to Google on
 * every page carrying a player, which is the exact thing click-to-load avoids;
 * `npm run thumbs` pulls the frames down once instead. Where a clip has no
 * frame yet, the record's sleeve stands in. Playback goes through
 * youtube-nocookie.com, and `autoplay` means pressing play once plays once.
 *
 * Without JavaScript the surrounding markup keeps its ordinary link out to
 * YouTube; this only ever adds a way to stay.
 * -----------------------------------------------------------------------------
 */

type Props = {
  /** A watch URL, a youtu.be link or a bare id — whatever the label pasted. */
  url: string;
  /** The song, named in the button, the caption and the iframe title. */
  title: string;
  accent: string;
  /** The record's sleeve — the fallback when the clip has no frame of its own. */
  poster?: string;
  posterSrcset?: string;
  /** Seeds the generative sleeve when the record has no artwork. */
  seed: string;
  className?: string;
};

/** The id, from any of the shapes a YouTube link comes in. */
const videoId = (url: string): string | undefined => {
  const byParam = url.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (byParam) return byParam[1];
  const byPath = url.match(/(?:youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  if (byPath) return byPath[1];
  return /^[A-Za-z0-9_-]{11}$/.test(url) ? url : undefined;
};

type Thumb = { url: string; srcset?: string };

const thumbs = (art as { videoThumbs?: Record<string, Thumb> }).videoThumbs ?? {};

export default function VideoPlayer({
  url,
  title,
  accent,
  poster,
  posterSrcset,
  seed,
  className = '',
}: Props) {
  const [playing, setPlaying] = useState(false);
  const id = videoId(url);

  // A link the component cannot read is not worth a broken player; the page's
  // own YouTube link still stands.
  if (!id) return null;

  // The clip's own frame where there is one; the sleeve otherwise, so a video
  // added before `npm run thumbs` runs still shows a picture.
  const thumb = thumbs[id];

  if (!playing) {
    return (
      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={`Play ${title} on this page`}
        className={`group/video relative block w-full overflow-hidden border border-white/10 ${className}`}
      >
        <Cover
          seed={seed}
          accent={accent}
          image={thumb?.url ?? poster}
          srcset={thumb?.srcset ?? posterSrcset}
          label=""
          className="aspect-video w-full"
        />
        <span
          className={`pointer-events-none absolute inset-0 transition-colors duration-300 ${thumb ? 'bg-ink/25 group-hover/video:bg-ink/10' : 'bg-ink/45 group-hover/video:bg-ink/30'}`}
          aria-hidden="true"
        />
        <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-full transition-transform duration-300 group-hover/video:scale-110"
            style={{ background: accent }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="ml-[3px] h-6 w-6 fill-ink">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          {/* Every frame the label publishes already carries the song title,
              so printing it again over the top collided with it word for word.
              The title is written here only when the facade falls back to the
              record's sleeve, which identifies the record and not the clip.
              The button keeps its accessible name either way. */}
          {!thumb && <span className="label max-w-[85%] text-center text-balance">{title}</span>}
        </span>
      </button>
    );
  }

  return (
    <iframe
      title={`${title} — YouTube player`}
      src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      loading="lazy"
      className={`aspect-video w-full border border-white/10 ${className}`}
    />
  );
}
