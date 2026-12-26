import { Link } from 'react-router-dom';
import { artists, site } from '../content/site';
import { allClips, allReleases } from '../content/catalog';
import Cover from '../components/Cover';
import PageHeader from '../components/PageHeader';
import Reveal from '../components/Reveal';
import Seo from '../components/Seo';
import VideoPlayer from '../components/VideoPlayer';
import { videosSeo } from '../lib/seo';

/**
 * THE FILMS — played here, hosted there.
 * -----------------------------------------------------------------------------
 * Every clip is on the label's YouTube channel and stays there: the site hosts
 * no video of its own, so this page costs nothing to load however many films
 * are on it. Each one is a still of the record's sleeve until someone presses
 * play, which is when — and the only time — YouTube is contacted.
 *
 * The list is derived from the records, so a clip appears here the moment its
 * URL is added to a release. There is no second list to keep in step.
 *
 * It is grouped by record rather than poured into one grid. Two albums now
 * come with a film for nearly every track, and in a flat wall of thumbnails a
 * thirteen-part visual album reads as thirteen unrelated clips — the one thing
 * it is not. Each record keeps its own running order.
 * -----------------------------------------------------------------------------
 */

const accentFor = (slug?: string) => artists.find((a) => a.slug === slug)?.accent ?? '#FF4D12';

export default function Videos() {
  const [lead] = allClips;

  if (!lead) return null;

  // Records that have films, newest first — allReleases is already in that
  // order. The lead film is shown full width above, and is not repeated.
  const reels = allReleases
    .map((release) => ({
      release,
      clips: (release.videos ?? []).filter((c) => c.href !== lead.href),
    }))
    .filter((r) => r.clips.length > 0);

  return (
    <>
      <Seo route={videosSeo()} />

      <PageHeader
        eyebrow="Films"
        title={
          <>
            Watch
            <br />
            the lot<span className="accent-text">.</span>
          </>
        }
        intro="A film for a song. Shot for the records rather than after them — the roster's official videos, gathered here record by record."
        meta={[
          { k: 'Videos', v: String(allClips.length) },
          { k: 'Records', v: String(new Set(allClips.map((c) => c.release.slug)).size) },
          { k: 'Artists', v: String(new Set(allClips.flatMap((c) => c.release.artistSlugs)).size) },
        ]}
      />

      {/* The newest film gets the width: a wall of equal thumbnails says
          nothing about what to watch first. */}
      <section className="border-b border-white/10">
        <div className="shell py-16 lg:py-20">
          <Reveal>
            <p className="label mb-8">Latest film</p>
          </Reveal>
          <Reveal delay={80}>
            <VideoPlayer
              url={lead.href}
              title={lead.title}
              accent={accentFor(lead.release.artistSlugs[0])}
              poster={lead.release.image}
              posterSrcset={lead.release.imageSrcset}
              seed={lead.release.slug}
              className="mx-auto max-w-4xl"
            />
          </Reveal>
          <Reveal delay={140}>
            <p className="mt-6 text-center text-sm text-chrome">
              {lead.release.artistDisplay} —{' '}
              <Link to={`/releases/${lead.release.slug}/`} className="link-underline text-paper">
                {lead.release.title}
              </Link>
            </p>
          </Reveal>
        </div>
      </section>

      {reels.map(({ release, clips }, index) => {
        const accent = accentFor(release.artistSlugs[0]);
        return (
          <section
            key={release.slug}
            className={`border-b border-white/10 ${index % 2 === 0 ? 'bg-ink-800' : ''}`}
            style={{ ['--accent' as string]: accent }}
          >
            <div className="shell py-16 lg:py-20">
              {/* The record leads its own films: sleeve, who made it, and how
                  many there are, so a run of thirteen reads as one work. */}
              <Reveal>
                <div className="mb-12 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-center gap-5">
                    <Link
                      to={`/releases/${release.slug}/`}
                      className="block w-20 shrink-0 sm:w-24"
                      aria-hidden="true"
                      tabIndex={-1}
                    >
                      <Cover
                        seed={release.slug}
                        accent={accent}
                        label={`${release.artistDisplay} — ${release.title}`}
                        image={release.image}
                        srcset={release.imageSrcset}
                        className="aspect-square w-full border border-white/10"
                      />
                    </Link>
                    <div>
                      <p className="label mb-3">
                        {release.artistDisplay}
                        <span className="mx-2.5 text-chrome-400">·</span>
                        {clips.length + (release.slug === lead.release.slug ? 1 : 0)} films
                      </p>
                      <h2 className="display-tight text-balance text-2xl leading-tight sm:text-3xl">
                        <Link
                          to={`/releases/${release.slug}/`}
                          className="transition-colors hover:text-[color:var(--accent)]"
                        >
                          {release.title}
                        </Link>
                      </h2>
                    </div>
                  </div>
                </div>
              </Reveal>

              <ul className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
                {clips.map((clip, i) => (
                  <Reveal as="li" key={clip.href} delay={(i % 3) * 70}>
                    <VideoPlayer
                      url={clip.href}
                      title={clip.title}
                      accent={accent}
                      poster={release.image}
                      posterSrcset={release.imageSrcset}
                      seed={`${release.slug}-${i}`}
                    />
                  </Reveal>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <section>
        <div className="shell py-16 lg:py-20">
          <Reveal>
            <a
              href={site.links.youtube}
              target="_blank"
              rel="noreferrer noopener"
              className="btn-ghost inline-flex"
            >
              Every video on the channel ↗
            </a>
          </Reveal>
        </div>
      </section>
    </>
  );
}
