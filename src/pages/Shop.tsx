import { Link } from 'react-router-dom';
import { site } from '../content/site';
import { allReleases } from '../content/catalog';
import { artists } from '../content/site';
import Cover from '../components/Cover';
import PageHeader from '../components/PageHeader';
import Reveal from '../components/Reveal';
import Seo from '../components/Seo';
import { shopSeo } from '../lib/seo';
import { fmtYear } from '../lib/format';

/**
 * WHAT IS ACTUALLY FOR SALE — nothing else.
 * -----------------------------------------------------------------------------
 * The label sells through Bandcamp and presses through elasticstage; this page
 * is a window onto those, not a checkout. So it lists only records with a
 * verified page of their own: a record whose link falls back to the shop front
 * is not an item for sale, it is a detour, and listing it here would be worse
 * than leaving it out.
 *
 * Both lists are derived, so a record joins this page the moment its URL enters
 * the `vinyl` or `bandcamp` table — there is no second place to update.
 * -----------------------------------------------------------------------------
 */

const sorted = [...allReleases].sort((a, b) => (a.date < b.date ? 1 : -1));

const pressings = sorted.filter((r) => r.vinylUrl);
const downloads = sorted.filter((r) => r.bandcampUrl);

const accentFor = (slug?: string) => artists.find((a) => a.slug === slug)?.accent ?? '#FF4D12';

type CardProps = {
  release: (typeof sorted)[number];
  href: string;
  action: string;
  note: string;
};

function Item({ release, href, action, note }: CardProps) {
  const accent = accentFor(release.artistSlugs[0]);

  return (
    <article className="group bg-ink-800">
      <Link to={`/releases/${release.slug}/`} className="block">
        <Cover
          seed={release.slug}
          accent={accent}
          image={release.image}
          srcset={release.imageSrcset}
          label={`${release.artistDisplay} — ${release.title}`}
          className="aspect-square w-full"
        />
      </Link>

      <div className="flex flex-col gap-5 p-6">
        <div>
          <p className="label">
            {release.catalog} · {fmtYear(release.date)}
          </p>
          <Link to={`/releases/${release.slug}/`} className="mt-3 block">
            <span className="display-tight block break-words text-xl leading-tight transition-colors duration-300 group-hover:text-[color:var(--accent)]">
              {release.title}
            </span>
          </Link>
          <p className="mt-2 text-sm text-chrome-400">{release.artistDisplay}</p>
        </div>

        <div className="mt-auto">
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="btn-signal w-full justify-center"
          >
            {action} ↗
          </a>
          <p className="mt-3 text-center text-xs text-chrome-400">{note}</p>
        </div>
      </div>
    </article>
  );
}

export default function Shop() {
  return (
    <>
      <Seo route={shopSeo()} />

      <PageHeader
        eyebrow="Shop"
        title={
          <>
            Take it
            <br />
            home<span className="accent-text">.</span>
          </>
        }
        intro="Records pressed to vinyl, and the catalogue in full quality. Payment, VAT and delivery are handled by Bandcamp and elasticstage — buying here supports the artist directly."
        meta={[
          { k: 'On vinyl', v: String(pressings.length) },
          { k: 'Digital', v: String(downloads.length) },
          { k: 'Pays', v: 'Artist first' },
        ]}
      />

      {pressings.length > 0 && (
        <section className="border-b border-white/10">
          <div className="shell py-20 lg:py-28">
            <Reveal>
              <div className="mb-14 max-w-2xl">
                <p className="label mb-6">Vinyl</p>
                <h2 className="display text-4xl leading-[0.95] sm:text-5xl">
                  Pressed, not streamed.
                </h2>
                <p className="mt-6 leading-relaxed text-chrome">
                  Cut on demand by elasticstage, so a record is never out of print and nothing is
                  pressed that nobody wanted.
                </p>
              </div>
            </Reveal>

            <ul className="grid grid-cols-1 gap-px border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {pressings.map((r, i) => (
                <Reveal as="li" key={r.slug} delay={(i % 3) * 70}>
                  <Item
                    release={r}
                    href={r.vinylUrl!}
                    action="Order the vinyl"
                    note="Pressed and shipped by elasticstage"
                  />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="border-b border-white/10 bg-ink-800">
        <div className="shell py-20 lg:py-28">
          <Reveal>
            <div className="mb-14 max-w-2xl">
              <p className="label mb-6">Digital</p>
              <h2 className="display text-4xl leading-[0.95] sm:text-5xl">
                Lossless, yours to keep.
              </h2>
              <p className="mt-6 leading-relaxed text-chrome">
                Every record below has its own page on Bandcamp — buy once, download in any format,
                including WAV and FLAC.
              </p>
            </div>
          </Reveal>

          <ul className="grid grid-cols-1 gap-px border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {downloads.map((r, i) => (
              <Reveal as="li" key={r.slug} delay={(i % 3) * 70}>
                <Item
                  release={r}
                  href={r.bandcampUrl!}
                  action="Buy on Bandcamp"
                  note="Instant download · DRM-free"
                />
              </Reveal>
            ))}
          </ul>

          {/* The catalogue is far larger than what is purchasable, and saying so
              is more useful than quietly implying these are all of it. */}
          <Reveal>
            <p className="mt-12 max-w-2xl leading-relaxed text-chrome">
              The rest of the {allReleases.length}-record catalogue streams free on SoundCloud and
              YouTube.{' '}
              <a
                href={site.links.bandcamp}
                target="_blank"
                rel="noreferrer noopener"
                className="link-underline text-paper"
              >
                The label's Bandcamp
              </a>{' '}
              carries everything that is for sale, as it is added.
            </p>
          </Reveal>
        </div>
      </section>

      <section>
        <div className="shell py-20 lg:py-28">
          <Reveal>
            <p className="label mb-6">Elsewhere</p>
            <h2 className="display max-w-2xl text-3xl leading-[0.95] sm:text-4xl">
              Prefer to stream?
            </h2>
            <p className="mt-6 max-w-2xl leading-relaxed text-chrome">
              Most of the catalogue is on the usual services, and each record's page lists where.
            </p>
            <Link to="/releases/" className="btn-ghost mt-10 inline-flex">
              Browse the catalogue
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
