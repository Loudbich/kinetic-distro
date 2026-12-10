import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { artists } from '../content/site';
import art from './../content/covers.generated.json';
import Reveal from './Reveal';

/**
 * ARTIST CAROUSEL — the label's key visuals, on the home page.
 * -----------------------------------------------------------------------------
 * Slides come from the artwork manifest, so adding one is dropping a file in
 * assets/Caroussel named after the artist. Only artists on the roster can have
 * one, and the order follows the roster rather than the filesystem.
 *
 * Every slide is rendered in the markup and the inactive ones are hidden with
 * opacity, so the prerendered HTML carries all of them: a crawler with no
 * JavaScript still sees each artist and each link. The first is fetched
 * eagerly, the rest lazily.
 *
 * It advances on its own, but stops for anyone who is reading — pointer over
 * it, keyboard focus inside it, tab in the background — and never starts at all
 * under `prefers-reduced-motion`, where auto-advancing carousels are exactly
 * the pattern the setting exists to prevent.
 * -----------------------------------------------------------------------------
 */

type Variant = { url: string; width?: number; height?: number; srcset?: string };
type Clip = { mp4: string; webm: string; width?: number; height?: number };
type Slide = {
  slug: string;
  name: string;
  tagline: string;
  accent: string;
  wide: Variant;
  mobile?: Variant;
  clip?: Clip;
};

const manifest = art.carousel as Record<string, { wide?: Variant; mobile?: Variant }>;
const clips = (art as { carouselVideo?: Record<string, Clip> }).carouselVideo ?? {};

/** Roster order, not filesystem order, and only artists that actually have art. */
const slides: Slide[] = artists
  .filter((a) => manifest[a.slug]?.wide)
  .map((a) => ({
    slug: a.slug,
    name: a.name,
    tagline: a.tagline,
    accent: a.accent,
    wide: manifest[a.slug]!.wide!,
    mobile: manifest[a.slug]!.mobile,
    clip: clips[a.slug],
  }));

const INTERVAL = 6500;

/**
 * The tall phone layout is only worth it once every slide has a portrait crop.
 * Squeezing a 2.39:1 key visual into a 4:5 box shows about a sixth of its
 * width, which loses whatever the picture was about; 16:9 trims it without
 * gutting it. Drop files in assets/Caroussel/mobile and this switches itself.
 */
const hasMobileArt = slides.every((s) => s.mobile);
// The portrait crops are 9:16, so the box takes that shape and shows them
// whole. Without them a 2.39:1 visual is trimmed to 16:9 — a 9:16 box would
// show a vertical sliver of its middle.
const mobileRatio = hasMobileArt ? 'aspect-[9/16]' : 'aspect-[16/9]';

/**
 * As the first thing on the page the carousel has to fill the screen, but the
 * wide art cannot be stretched to phone height without showing a sliver of its
 * middle. So the tall treatment waits for the portrait crops; until they exist
 * a phone gets a shorter band that still leads the page.
 */
// Sized so the whole section — header padding and controls included — lands
// just under the viewport, leaving the next block visible as a hint to scroll.
// With portrait art the 9:16 box is already tall enough to lead the page, so
// only the short fallback needs a floor.
const heroHeight = hasMobileArt ? 'sm:min-h-[74svh]' : 'min-h-[52svh] sm:min-h-[74svh]';

/**
 * The clip for one slide.
 *
 * Plays only while its slide is the one on screen, and only when the visitor
 * has not asked for less motion. It is paused and rewound the moment the slide
 * leaves, so thirteen clips never decode at once, and `preload="none"` means a
 * slide nobody reaches costs nothing — which matters on a phone, where this is
 * the first thing the page loads.
 */
function SlideVideo({ clip, active }: { clip: Clip; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [calm, setCalm] = useState(true);

  // Read once, on the client: the prerendered HTML must not bake in an
  // assumption about a preference it cannot know.
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setCalm(q.matches);
    sync();
    q.addEventListener('change', sync);
    return () => q.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (!active || calm) {
      el.pause();
      // Back to the first frame, so returning to this slide starts the clip
      // rather than resuming it mid-gesture.
      if (el.currentTime) el.currentTime = 0;
      return;
    }

    // Autoplay can still be refused; the still underneath is the fallback.
    void el.play().catch(() => {});
  }, [active, calm]);

  if (calm) return null;

  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      width={clip.width}
      height={clip.height}
      className="absolute inset-0 h-full w-full object-cover"
    >
      <source src={clip.webm} type="video/webm" />
      <source src={clip.mp4} type="video/mp4" />
    </video>
  );
}

export default function Carousel({ hero = false }: { hero?: boolean }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const region = useRef<HTMLDivElement>(null);

  const go = useCallback((next: number) => setIndex(((next % slides.length) + slides.length) % slides.length), []);

  useEffect(() => {
    if (slides.length < 2 || paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      // A background tab would otherwise queue up advances and jump on return.
      if (!document.hidden) setIndex((i) => (i + 1) % slides.length);
    }, INTERVAL);
    return () => window.clearInterval(timer);
  }, [paused]);

  if (!slides.length) return null;

  const current = slides[index];

  return (
    <section
      className={`relative border-b border-white/10 bg-ink ${hero ? "pt-[68px]" : ""}`}
      aria-roledescription="carousel"
      aria-label="Kinetic Distro artists"
    >
      <div
        ref={region}
        className="relative overflow-hidden"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(e) => {
          if (!region.current?.contains(e.relatedTarget as Node)) setPaused(false);
        }}
      >
        {/* The ratio is set by the box, not the image, so switching to a
            portrait crop on small screens cannot shift the layout. */}
        <div
          className={`relative w-full ${mobileRatio} sm:aspect-[21/9] lg:aspect-[2.39/1] ${hero ? heroHeight : ''}`}
        >
          {slides.map((slide, i) => (
            <div
              key={slide.slug}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                i === index ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
              aria-hidden={i === index ? undefined : true}
            >
              <picture>
                {slide.mobile && (
                  <source
                    media="(max-width: 639px)"
                    srcSet={slide.mobile.srcset ?? slide.mobile.url}
                    sizes="100vw"
                  />
                )}
                <img
                  src={slide.wide.url}
                  srcSet={slide.wide.srcset}
                  // Slightly over 100vw on purpose. The slide runs edge to edge,
                  // but `object-cover` scales the picture to fill a box that is
                  // taller than its own ratio, so the painted image is wider
                  // than the viewport — measured at 110vw on a 1440 screen. A
                  // flat 100vw hint makes the browser pick one candidate too
                  // small and upscale it.
                  sizes="115vw"
                  alt={`${slide.name} — ${slide.tagline}`}
                  width={slide.wide.width}
                  height={slide.wide.height}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </picture>
              {/* Motion sits over the still, which stays underneath as the
                  poster: if the clip is slow, blocked or unsupported, the slide
                  looks exactly as it does today rather than going black. */}
              {slide.clip && <SlideVideo clip={slide.clip} active={i === index} />}
              {/* Keeps the caption legible over whatever the artwork does. */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent"
                aria-hidden="true"
              />
            </div>
          ))}

          <div className="absolute inset-x-0 bottom-0">
            <div className="shell pb-8 lg:pb-12">
              <Reveal>
                <p className="label mb-3" style={{ color: current.accent }}>
                  {current.name}
                </p>
                <p className="max-w-lg text-balance text-lg leading-snug sm:text-xl lg:text-2xl">
                  {current.tagline}
                </p>
                <Link
                  to={`/roster/${current.slug}/`}
                  className="label link-underline mt-5 inline-block hover:!text-paper"
                >
                  See {current.name} →
                </Link>
              </Reveal>
            </div>
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="shell flex items-center justify-between gap-6 py-5">
          <ul className="flex items-center gap-2.5">
            {slides.map((slide, i) => (
              <li key={slide.slug}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={slide.name}
                  aria-current={i === index ? 'true' : undefined}
                  className="h-2.5 w-2.5 border transition-colors"
                  style={{
                    borderColor: i === index ? slide.accent : 'rgba(255,255,255,0.25)',
                    background: i === index ? slide.accent : 'transparent',
                  }}
                />
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => go(index - 1)} aria-label="Previous artist" className="btn-ghost !px-4 !py-2">
              ←
            </button>
            <button type="button" onClick={() => go(index + 1)} aria-label="Next artist" className="btn-ghost !px-4 !py-2">
              →
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
