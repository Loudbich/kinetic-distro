import { Link } from 'react-router-dom';
import { artists, site } from '../content/site';
import { allClips } from '../content/catalog';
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
 * -----------------------------------------------------------------------------
 */

const accentFor = (slug?: string) => artists.find((a) => a.slug === slug)?.accent ?? '#FF4D12';

export default function Videos() {
  const [lead, ...rest] = allClips;

  if (!lead) return null;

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
        intro="A film for a song. Shot for the records rather than after them — the roster's official videos, gathered in one place."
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

      <section className="bg-ink-800">
        <div className="shell py-20 lg:py-28">
          <Reveal>
            <p className="label mb-12">Everything else</p>
          </Reveal>

          <ul className="grid grid-cols-1 gap-10 md:grid-cols-2">
            {rest.map((clip, i) => (
              <Reveal as="li" key={clip.href} delay={(i % 2) * 70}>
                <VideoPlayer
                  url={clip.href}
                  title={clip.title}
                  accent={accentFor(clip.release.artistSlugs[0])}
                  poster={clip.release.image}
                  posterSrcset={clip.release.imageSrcset}
                  seed={clip.release.slug}
                />
                <p className="mt-4 text-sm text-chrome">
                  {clip.release.artistDisplay} —{' '}
                  <Link to={`/releases/${clip.release.slug}/`} className="link-underline text-paper">
                    {clip.release.title}
                  </Link>
                </p>
              </Reveal>
            ))}
          </ul>

          <Reveal>
            <a
              href={site.links.youtube}
              target="_blank"
              rel="noreferrer noopener"
              className="btn-ghost mt-16 inline-flex"
            >
              Every video on the channel ↗
            </a>
          </Reveal>
        </div>
      </section>
    </>
  );
}
