# Kinetic Distro — site officiel

Site vitrine du label **Kinetic Distro** : roster, catalogue, services de distribution,
soumission de démos, contact. Contenu 100 % anglais.

Stack : **Vite 8 + React 19 + TypeScript + Tailwind CSS 3 + React Router 7**
— la même famille technique que le site Grafenberg de Téo, donc reprenable par lui sans friction.

---

## 1. Démarrage

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # artwork, typecheck, compile, pré-rend 83 pages HTML, sitemap
npm run preview:static  # sert dist/ comme le fera la prod (à utiliser pour vérifier)
npm run audit      # audit SEO du dist/ construit
npm run sync       # récupère le catalogue depuis SoundCloud
npm run assets     # ré-encode assets/ vers public/ et écrit le manifeste d'images
npm test           # tests hors-ligne des parsers de synchro
```

Node 20+ requis. L'adresse publique du site est dans `.env` (`VITE_SITE_URL`) — c'est le
seul endroit à changer si le domaine évolue.

---

## 2. Où se trouve le contenu

**Tout le contenu éditorial est dans un seul fichier : `src/content/site.ts`.**
Aucun composant n'a besoin d'être modifié pour ajouter un artiste, une sortie ou un lien.

| Bloc | Ce qu'il contrôle |
|---|---|
| `site` | Nom, emails, liens réseaux, manifesto, année de création |
| `artists[]` | Le roster complet — une entrée = une page `/roster/<slug>` créée automatiquement |
| `attribution.ts` | À qui appartient chaque disque publié sur le compte du label (voir §9) |
| `releases[]` | Le catalogue — une entrée = une page `/releases/<slug>` créée automatiquement |
| `releases[].notes` | Les notes de pochette — reprises automatiquement du descriptif SoundCloud |
| `nav[]` | Le menu principal (header + footer + drawer mobile) |

### Ajouter un artiste

```ts
{
  slug: 'nouveau-projet',          // ← devient l'URL /roster/nouveau-projet
  name: 'Nouveau Projet',
  accent: '#00E5FF',               // ← couleur d'accent propre à l'artiste
  genre: 'Ambient / Drone',
  origin: 'France',
  since: '2026',
  tagline: 'Une phrase, pas deux.',
  bio: ['Paragraphe 1.', 'Paragraphe 2.'],
  traits: ['Trait 1', 'Trait 2', 'Trait 3'],
  links: [{ label: 'Bandcamp', href: 'https://…' }],
  featured: true,                  // optionnel
  image: '/artists/nouveau.jpg',   // optionnel
}
```

### Les descriptifs des disques

Deux textes cohabitent, et ils n'ont pas le même rôle :

- **`blurb`** — une ou deux phrases. C'est ce qui alimente les vignettes du catalogue et la
  meta description de la page. Écrit à la main pour les entrées curées, sinon repris du
  premier paragraphe du descriptif SoundCloud.
- **`notes`** — le descriptif complet, découpé en paragraphes, affiché en section « Notes »
  sur la page du disque. **Repris automatiquement du descriptif SoundCloud**, y compris
  pour les disques décrits à la main : tu écris ton texte de sortie une fois sur
  SoundCloud, il apparaît aux deux endroits.

Pour forcer un texte différent de celui de SoundCloud, renseigne `notes: ['…', '…']` sur la
sortie dans `site.ts` — un tableau de paragraphes, qui l'emporte sur la synchro.

### Ajouter une sortie

```ts
{
  slug: 'titre-du-disque',
  catalog: 'KD-007',
  title: 'Titre Du Disque',
  artistSlugs: ['nouveau-projet'],       // doit correspondre aux slugs du roster
  artistDisplay: 'Nouveau Projet',
  date: '2026-09-15',                    // ISO — sert au tri et au sitemap
  format: 'Digital · 8 tracks',
  type: 'Album',                         // Album | EP | Single | Compilation | Remix album
  blurb: 'Deux ou trois phrases.',
  tracklist: ['Track 1', 'Track 2'],     // optionnel
  listenUrl: 'https://…',
  image: '/covers/kd-007.jpg',           // optionnel — voir §3
}
```

---

## 3. Les pochettes

Tant qu'aucun visuel réel n'est fourni, le composant `src/components/Cover.tsx` génère une
**pochette procédurale déterministe** : le même slug produit toujours exactement la même image,
construite à partir de la couleur d'accent de l'artiste. Cinq compositions différentes.

Pour passer aux vraies pochettes, **dépose simplement le fichier dans `assets/`** :

```
assets/covers/<...n'importe quelle arborescence...>/<Artiste> - <Titre du disque>.webp
assets/artists/<Artiste>.webp
assets/Caroussel/<Artiste>.webp          ← visuel large du carrousel (home)
assets/Caroussel/mobile/<Artiste>.webp   ← version verticale, optionnelle
assets/brand/logo.webp
assets/brand/logo_seul.webp
```

**L'arborescence sous `assets/covers/` est libre.** Le script descend à n'importe quelle
profondeur et **ne lit que le nom du fichier** — tu peux donc classer par artiste, par
artiste puis par album (`Broken Shaman/01 - Dirt temple/…`), ou à plat. Seul le nom du
fichier compte.

C'est tout. `npm run build` lance `npm run assets`, qui normalise les noms
(minuscules, tirets, accents retirés), **ré-encode chaque image**, écrit le résultat dans
`public/` et met à jour `src/content/covers.generated.json`. Le catalogue rattache
l'image au disque **en comparant les titres**, donc rien à modifier dans `site.ts`.

### Le ré-encodage

Dépose ce que ton logiciel exporte, sans t'occuper du poids : chaque image est servie
en WebP à une largeur que la maquette utilise réellement, et **jamais agrandie** — une
source petite reste petite plutôt que d'être gonflée en fichier plus lourd et plus flou.
Les sources dans `assets/` ne sont jamais modifiées.

**Un fichier déjà en WebP et déjà à peu près à la bonne taille est copié tel quel**, sans
ré-encodage — la tolérance est de 25 % au-dessus de la largeur cible. Un second passage
avec perte sur une image qui en a déjà subi un ne fait que l'adoucir sans rien gagner, et
sur un WebP déjà efficace il l'alourdit : une pochette de 202 ko ressortait à 227 ko, une
diapositive verticale de 189 ko à 239 ko. Tes exports WebP sont donc publiés à l'octet
près.

| Élément | Largeurs produites | Pourquoi |
|---|---|---|
| Carrousel (large) | 768 / 1280 / 1920 | Pleine largeur : c'est la seule image dont la taille d'affichage varie vraiment |
| Carrousel (mobile) | 640 / 960 | Visuels verticaux 9:16, dans `assets/Caroussel/mobile/` |
| Pochettes | 1000 | ~700 px sur grand écran, ~380 sur mobile — 1000 couvre les deux en 2× |
| Portraits | 800 | Image de colonne, jamais plus de ~400 px |
| Logo (lockup) | 640 | Affiché à 208 px |
| Marque | 256 | Affichée à 28 px, et sert de favicon |

Le carrousel reçoit un `srcset` : un téléphone télécharge le fichier de 768 px, pas celui
de 1920 destiné à un écran large. Les autres n'en ont qu'une seule largeur — un second
fichier y coûterait plus en requêtes qu'il ne ferait gagner en octets.

Ordres de grandeur constatés : la marque passe de 769 à **25 ko**, une diapositive de
carrousel large de ~580 ko à **66 ko** en version téléphone. L'encodage ajoute une dizaine
de secondes au build.

**Le format mobile du carrousel suit les fichiers.** Sans visuel vertical, la boîte se
contente d'un 16:9 ; dès que les 11 artistes en ont un, elle passe en 9:16 et les affiche
entiers. Sur une page artiste le même visuel sert de bandeau en 4:5 — plus court, pour que
le nom de l'artiste ne soit pas repoussé hors de l'écran.

Deux règles à connaître :

- **Le titre du fichier doit correspondre au titre du disque.** L'appariement tolère la
  casse, les accents, la ponctuation et l'équivalence `&` / `and` (`Fire & Ice` =
  `Fire and Ice`), mais pas une faute de frappe. Toute image non
  rattachée est signalée au build sans le faire échouer :
  `⚠ 1 cover(s) match no record`.
- **`assets/` est la source, `public/covers`, `public/artists` et `public/logo.webp`
  sont générés** et ignorés par git. `public/covers` et `public/artists` sont **vidés à
  chaque build** : un fichier renommé ou supprimé dans `assets/` disparaît vraiment, il ne
  reste pas déployé indéfiniment. Ne dépose donc rien directement dans `public/`.
- **Le nom d'un portrait doit correspondre à un artiste du roster** (`Broken Shaman.webp`
  → `broken-shaman`). Un fichier qui ne correspond à personne est signalé et **n'est pas
  copié** — sans ça, une image déposée par erreur se retrouve publiée sans qu'aucune page
  ne puisse l'afficher.
- **`assets/brand/`** est à part : ces fichiers atterrissent à la racine du site sous leur
  propre nom.
  - `logo.webp` — le lockup complet. Utilisé en pied de page, comme logo dans le JSON-LD,
    et **comme image de partage par défaut** : c'est ce qui remplace `og-cover.svg`, que
    Facebook, LinkedIn, WhatsApp et Slack ignoraient purement et simplement (ils ne rendent
    pas le SVG dans les cartes).
  - `logo_seul.webp` — la marque seule. Utilisée dans l'en-tête et comme favicon.

  **La transparence est détectée au build**, pas supposée. Un fichier détouré est posé
  tel quel ; un fichier livré sur fond noir est affiché en `mix-blend-mode: screen`, ce qui
  fait disparaître exactement le fond sur le `#08090A` du site sans toucher au dégradé
  argenté. Tu peux donc ré-exporter un logo en transparent : le rendu se corrige seul,
  sans toucher au code. Les dimensions sont lues dans le fichier pour la même raison — un
  ré-export à une autre taille ne peut pas laisser un ratio périmé dans le HTML.

  Si plusieurs formats du même logo cohabitent (`Logo.png` et `logo.webp`), le script
  choisit **le transparent d'abord, puis le plus léger**.

Une pochette fournie à la main l'emporte toujours sur celle de SoundCloud. À défaut
d'image, la pochette générative prend le relais.

Les pochettes reprises de SoundCloud sont demandées en **1080 px** (`-t1080x1080`) et non
en 500 : une page album affiche sa pochette autour de 500 px CSS, ce qu'un fichier de
500 px ne peut pas remplir sur un écran HiDPI — le rendu était visiblement plus mou que
celui des visuels fournis en 1000 px.

Formats acceptés : `.webp`, `.avif`, `.jpg`, `.png`. Préfère le WebP carré en 1400 px —
le PNG passe, mais pèse dix fois plus lourd pour un rendu identique.

---

### Le carrousel de la page d'accueil

**Le carrousel est le premier élément de la page** : c'est le roster qu'un visiteur doit
rencontrer en arrivant. Le bloc d'identité du label (et le `h1`) suit immédiatement en
dessous — les visuels portent déjà le nom de l'artiste en grande typo, un second titrage
par-dessus serait illisible.

Une image nommée d'après un artiste dans `assets/Caroussel/` devient une diapositive. Rien
d'autre à faire : l'ordre suit le roster (pas le disque), et un fichier qui ne correspond à
aucun artiste est signalé au build sans être publié — c'est ce qui écarte les masters PNG
de 23 Mo et les sorties d'upscaler qui traînent dans le dossier.

Le même visuel coiffe la page de l'artiste : une seule source, donc une diapositive et la
page vers laquelle elle mène ne peuvent pas diverger.

La section est dimensionnée à ~88 % de la hauteur d'écran : elle domine l'arrivée, mais
laisse apparaître le début du bloc suivant pour signaler qu'il y a une suite.

Les visuels larges (~2.39:1) deviennent une bande très fine sur un téléphone. Deux
comportements, choisis automatiquement :

- **Sans version mobile** — la boîte passe en 16:9 sur petit écran. Le visuel est rogné,
  mais reste lisible. Un 4:5 n'en montrerait qu'un sixième de la largeur.
- **Avec une version mobile** dans `assets/Caroussel/mobile/` — la boîte passe en 4:5 et
  utilise ce fichier sous 640 px. Le passage se fait tout seul dès que **tous** les
  artistes en ont une.

Le carrousel avance seul toutes les 6,5 s, mais s'arrête au survol, au focus clavier et
quand l'onglet passe en arrière-plan. Il **ne démarre pas du tout** si le visiteur a activé
`prefers-reduced-motion`. Toutes les diapositives sont dans le HTML pré-rendu, donc un
crawler sans JavaScript voit chaque artiste et chaque lien.

---

## 4. Système de design

| Token | Valeur | Usage |
|---|---|---|
| `ink` | `#08090A` | Fond principal |
| `ink-800` | `#0E1012` | Fond des sections alternées |
| `paper` | `#F4F2ED` | Texte principal |
| `chrome` | `#B8BEC7` | Texte secondaire |
| `signal` | `#FF4D12` | Accent du label |

**Le label est monochrome. La couleur vient des artistes.** Chaque artiste porte son propre
`accent`, injecté dans la variable CSS `--accent` sur ses pages (roster + release). C'est le
principe central de la DA : Kinetic Distro fournit le cadre, l'artiste fournit la couleur.

Typographie : **Archivo Variable** (axe de chasse `wdth` exploité — 120 % pour les titres,
78 % pour les sous-titres) + **JetBrains Mono** pour les labels et métadonnées.
Les deux polices sont **auto-hébergées** (`@fontsource-variable`) : aucune requête vers Google
Fonts, donc pas de sujet CNIL/RGPD sur les transferts d'IP.

Classes utilitaires maison dans `src/index.css` : `.display`, `.display-tight`, `.label`,
`.shell`, `.btn-signal`, `.btn-ghost`, `.link-underline`, `.grid-lines`, `.noise`.

---

## 5. SEO, Knowledge Graph & performance

### Le site est pré-rendu, pas un SPA aveugle

`npm run build` génère **83 vrais fichiers HTML**, un par URL, chacun avec son propre
`<title>`, sa meta description, son canonical, ses balises Open Graph et son JSON-LD —
plus le corps de page entièrement rendu.

C'est le point qui change tout. Googlebot exécute le JavaScript, mais **l'extraction
d'entités pour le Knowledge Graph, les crawlers sociaux (Facebook, LinkedIn, Slack,
Discord, WhatsApp) et les robots derrière les assistants IA ne l'exécutent pas**. Avec un
seul `index.html` et des metas injectées en JS, ces robots voient exactement la même page
d'accueil générique pour les 24 URLs. Ici, chaque URL est servie complète et autonome.

```
dist/
├── index.html                              /
├── 404.html                                (statut HTTP 404 réel)
├── roster/index.html                       /roster
├── roster/grafenberg/index.html            /roster/grafenberg
├── releases/index.html                     /releases
└── releases/chrome-syndicate-dreams/index.html
```

Vérifie-le toi-même : `npm run preview:static` puis coupe JavaScript dans ton navigateur.
La page reste entière. *(N'utilise pas `npm run preview` pour ce test : `vite preview`
applique un fallback SPA qui sert `index.html` pour toutes les URLs et masque le
pré-rendu.)*

### Le graphe d'entités

Chaque page porte un `@graph` schema.org dont les entités se référencent par `@id` stable
plutôt que d'être dupliquées. **885 entités uniques, 2262 références, 0 référence orpheline.**

| Type de page | Entités déclarées |
|---|---|
| Toutes | `Organization` (le label) + `WebSite` |
| Accueil | + `WebPage`, `ItemList` du roster |
| Roster | + `CollectionPage`, `ItemList` de 10 `MusicGroup` |
| Page artiste | + `ProfilePage`, `BreadcrumbList`, `MusicGroup` complet, ses `MusicAlbum` |
| Catalogue | + `CollectionPage`, `ItemList` de tous les `MusicAlbum` |
| Page album | + `ItemPage`, `BreadcrumbList`, `MusicAlbum` + un `MusicRecording` par piste |
| About | + `AboutPage` pointant sur l'`Organization` |
| Contact | + `ContactPage`, 3 `ContactPoint` |

Le label est le **hub du graphe** : chaque album pointe vers lui via `recordLabel`, chaque
artiste aussi, chaque page via `publisher`. C'est exactement la topologie qu'un moteur
attend pour consolider une entité « maison de disques » et lui rattacher son roster.

L'`Organization` porte `additionalType: wikidata.org/wiki/Q18127` (le concept « label
discographique ») — un signal de désambiguïsation explicite pour la réconciliation
d'entités.

L'`Organization` déclare aussi **`Teopolis Records` en `alternateName`**. C'est le nom sous
lequel le label a publié avant d'être renommé, et il reste le crédit ℗ de tous les disques
de cette période — sur les plateformes de streaming comme dans les métadonnées SoundCloud.
Sans cette déclaration, un moteur voit deux labels là où il n'y en a qu'un, et les 29
disques concernés alimentent une seconde entité à moitié construite au lieu de consolider
celle-ci.

### Ce qui manque encore pour un vrai Knowledge Panel

Le balisage est complet, mais un panneau de connaissances ne se déclenche pas sur du
balisage seul. Il faut des **corroborations externes**, et c'est du travail hors-site :

1. **Remplir `site.links`** dans `site.ts` — Instagram, YouTube, Spotify sont encore à `#`
   et sont donc exclus du `sameAs` du **label**. Le `sameAs` est le mécanisme principal de
   réconciliation : plus il est fourni, mieux l'entité est identifiée.

   Côté **artistes**, c'est déjà en place : les profils de streaming ajoutés dans
   `artists[].links` alimentent automatiquement leur `sameAs`. Grafenberg en compte huit
   (site officiel, SoundCloud, Bandcamp, Spotify, Apple Music, Deezer, Tidal, Qobuz), ce
   qui est exactement ce qu'un moteur attend pour rattacher un artiste à son entité.
   Les URLs sont volontairement **sans préfixe de langue** : une entité canonique ne doit
   pas être liée à une région, et la forme neutre redirige vers le pays du visiteur.
   Exception, Qobuz, qui renvoie 404 sans locale — le lien y garde `fr-fr`.
2. **Créer une entrée MusicBrainz** pour le label et chaque artiste, puis ajouter les URLs
   au `sameAs`. MusicBrainz alimente une bonne partie des bases d'entités musicales.
3. **Créer un élément Wikidata** pour Kinetic Distro (avec la propriété P856 « site
   officiel »), et remplacer `additionalType` par `sameAs: ['https://www.wikidata.org/wiki/Qxxxxx']`.
4. **Revendiquer le profil Google Business / Search Console** et soumettre le sitemap.
5. **Obtenir des mentions tierces cohérentes** — presse, blogs, agrégateurs — utilisant
   exactement la même graphie « Kinetic Distro ».

Points 1 à 4 : quelques heures. Point 5 : c'est le vrai travail, et aucun balisage ne le
remplace.

### L'audit automatique

```bash
npm run audit
```

Contrôle sur le `dist/` construit, sans navigateur ni réseau, ce que reçoit un crawler
qui n'exécute pas JS : title et description **uniques** par URL et de longueur correcte,
canonical, directive robots, Open Graph, JSON-LD parsable, exactement un `<h1>`, du texte
réellement rendu, des liens internes, l'intégrité des références `@id` et la complétude du
sitemap. Le job GitHub Actions le lance à chaque build : **une régression SEO fait échouer
le déploiement** au lieu de passer inaperçue.

### Autres points

- `sitemap.xml` régénéré à chaque build, avec un `<lastmod>` réel (date de sortie pour un
  album, date de la dernière sortie pour un artiste) et non la date du jour.
- `robots.txt` autorise explicitement GPTBot, PerplexityBot et ClaudeBot — le balisage est
  fait pour eux aussi.
- URLs propres, en anglais, sans paramètre, stables : `/roster/<slug>`, `/releases/<slug>`.
- Bundle : ~148 kB gzip JS, ~9 kB gzip CSS. Polices woff2 variables auto-hébergées.
  Le catalogue synchronisé est volontairement élagué avant d'entrer dans le bundle
  (12 titres par artiste, playlists miroirs retirées) : sans cela il pesait 185 kB, et les tracklists sont désormais complètes.
- Le HTML pré-rendu s'affiche avant même que le JS ne charge → LCP très bas.
- Accessibilité : skip link, focus visible, `prefers-reduced-motion`, contrastes AA,
  navigation clavier, `aria-label` sur les contrôles. Les animations d'apparition sont
  conditionnées à une classe `html.js` : **sans JavaScript, rien n'est masqué en
  `opacity: 0`** — aucun risque de « texte caché » aux yeux d'un crawler.

> **Image de partage :** `assets/brand/logo.webp` (1024 × 559) remplace désormais
> `og-cover.svg`. Les réseaux recommandent 1200 × 630 — le logo actuel passe, mais une
> version à cette taille serait légèrement mieux rendue.

---

## 6. Déploiement — GitHub Pages sur www.kinetic-distro.com

Le site est configuré pour **GitHub Pages avec le domaine `www.kinetic-distro.com`**.
Tout est déjà en place dans le dépôt : il reste à créer le repo, pousser, activer Pages
et régler le DNS.

### 6.1 Créer le dépôt et pousser

Sur github.com : **New repository** → nom au choix (par ex. `kinetic-distro`) →
**Public** (Pages sur un dépôt privé exige un compte Pro/Team) → ne coche **rien**
(pas de README, pas de .gitignore, pas de licence : le projet les apporte).

Puis, depuis le dossier du projet :

```bash
git init
git add .
git commit -m "Kinetic Distro — site officiel"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/kinetic-distro.git
git push -u origin main
```

### 6.2 Activer GitHub Pages

Dans le dépôt : **Settings → Pages**.

- **Source** : choisir **GitHub Actions** (⚠️ pas « Deploy from a branch » — le site a
  besoin d'une étape de build, la branche seule ne suffirait pas).

C'est tout. Le workflow `.github/workflows/deploy.yml` prend le relais : il teste,
synchronise SoundCloud, build, **audite le SEO**, et publie. Si l'audit échoue, rien
n'est déployé.

### 6.3 Le DNS chez ton registrar

Deux séries d'enregistrements. Le `CNAME` fait vivre le site, les `A`/`AAAA` font que
`kinetic-distro.com` sans le `www` redirige automatiquement vers `www` (GitHub s'en
charge dès que les deux sont configurés).

**Le sous-domaine www** — l'adresse réelle du site :

| Type | Nom | Valeur |
|---|---|---|
| CNAME | `www` | `TON-PSEUDO.github.io` |

**Le domaine nu** — pour la redirection vers www :

| Type | Nom | Valeur |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |

Vérifier depuis un terminal (peut prendre jusqu'à 24 h) :

```bash
dig www.kinetic-distro.com +noall +answer
dig kinetic-distro.com +noall +answer
```

### 6.4 Le HTTPS

Une fois le DNS propagé, retourne dans **Settings → Pages** et coche
**Enforce HTTPS**. GitHub génère un certificat Let's Encrypt automatiquement — la case
reste grisée tant que le DNS n'est pas résolu, c'est normal, il suffit d'attendre.

### 6.5 Ce que Pages gère nativement

Le fichier `public/CNAME` contient `www.kinetic-distro.com` : **ne le supprime pas**,
c'est lui qui déclare le domaine à chaque déploiement. Un `.nojekyll` est généré au build
pour empêcher Pages de faire tourner Jekyll (qui ignorerait silencieusement les fichiers
commençant par `_`). Le `404.html` est reconnu nativement par Pages et renvoie un vrai
statut 404.

### 6.6 Les URLs se terminent par un slash

Chaque page est un dossier avec son `index.html` :
`/roster/grafenberg/` → `dist/roster/grafenberg/index.html`.

Tous les hôtes statiques — Pages compris — servent cette forme en 200 et redirigent en
301 la forme sans slash. Les canonicals, le sitemap, les `@id` du JSON-LD **et les liens
internes** utilisent donc tous le slash final : aucun crawler ne traverse de redirection.
L'audit vérifie cette cohérence à chaque build et échoue si un canonical dérive.

### 6.7 Changer de domaine plus tard

Une seule ligne, dans `.env` :

```
VITE_SITE_URL=https://www.kinetic-distro.com
```

Canonicals, Open Graph, `@id` du graphe d'entités, sitemap et robots.txt en découlent
tous. Pense aussi à mettre à jour `public/CNAME`.

### 6.8 Si tu quittes GitHub Pages un jour

Le projet reste portable : `deploy/apache/.htaccess` contient la configuration Apache
équivalente (réécritures, gzip, cache immuable sur les assets hashés) pour un hébergement
mutualisé type OVH. Il n'est pas copié dans `dist/` — déplace-le dans `public/` si tu en
as besoin.

---

## 7. Écouter sur le site

Le lecteur SoundCloud est intégré, mais **il ne se charge qu'au clic**.

C'est un choix délibéré et cohérent avec le reste : les polices sont auto-hébergées pour
éviter tout transfert d'IP vers un tiers, or un iframe SoundCloud posé sur chaque page
transmettrait l'adresse IP de chaque visiteur et poserait ses cookies **avant que
quiconque ait demandé à écouter**. Ici, rien ne contacte SoundCloud tant qu'on n'a pas
appuyé sur lecture — et aucune page ne paie le coût d'un lecteur que personne n'utilise.

| Où | Quoi |
|---|---|
| Page d'un disque | Le disque entier, avec sa tracklist (`variant="set"`) |
| Flux d'un artiste | Chaque titre, lecture sur place |
| Flux de la home | Chaque titre, lecture sur place |

Un seul lecteur à la fois par flux : appuyer sur un second titre remplace le premier au
lieu d'en empiler deux.

**`streamUrl` et `listenUrl` sont deux choses différentes.** `listenUrl` est la
destination des boutons — Bandcamp, le site de l'artiste, ce que tu veux. `streamUrl` est
le permalien SoundCloud du disque, rempli automatiquement par la synchro, et c'est lui que
le lecteur utilise. Sans cette séparation, le lecteur de *No Saints, No Proof* jouait le
profil de l'artiste au lieu de l'album.

Le lecteur ne s'affiche que si un `streamUrl` existe. Un disque absent de SoundCloud garde
simplement ses liens sortants.

---

## 8. Structure

```
src/
├── components/
│   ├── Layout.tsx      header fixe + drawer mobile + footer + scroll restoration
│   ├── Cover.tsx       pochettes génératives déterministes
│   ├── Reveal.tsx      apparition au scroll (IntersectionObserver)
│   ├── Marquee.tsx     bandeaux défilants
│   ├── PageHeader.tsx  en-tête éditorial commun aux pages internes
│   ├── Logo.tsx        mark + wordmark SVG
│   ├── TrackFeed.tsx   modules "Latest on SoundCloud" (home + page artiste)
│   └── Seo.tsx         head + JSON-LD pendant la navigation SPA
├── content/
│   ├── site.ts         ← TOUT LE CONTENU CURATÉ
│   ├── sources.ts      profils SoundCloud + userId de chaque artiste
│   ├── attribution.ts  ← crédits des disques hébergés par le label (§9)
│   ├── catalog.ts      fusion curaté + synchronisé
│   ├── catalog.generated.json   ← écrit par npm run sync, ne pas éditer
│   └── covers.generated.json    ← écrit par npm run assets, ne pas éditer
├── lib/
│   ├── seo.ts          ← LE GRAPHE D'ENTITÉS + les metas par route
│   └── format.ts
├── App.tsx             routes partagées client + pré-rendu
├── entry-server.tsx    entrée de pré-rendu
├── pages/              Home, Roster, ArtistPage, Releases, ReleasePage,
│                       About, Contact, NotFound
├── index.css           design system
└── main.tsx            hydratation

scripts/
├── prerender.mjs         génère les 83 pages HTML + le sitemap
├── audit-seo.mjs         audit SEO du dist/ construit
├── serve-static.mjs      serveur local fidèle à la prod
├── sync-soundcloud.mjs   la synchro
├── sync-assets.mjs       assets/ → public/ + manifeste d'images
├── build-attribution.mjs (re)génère le squelette de attribution.ts
├── resolve-user-id.mjs   résout un profil → userId
├── test-parsers.mjs      25 tests hors-ligne
└── lib/                  parsers RSS, api-v2, attribution

.github/workflows/
└── deploy.yml            job quotidien : test → sync → commit → build → audit → deploy
```


---

## 9. Mise à jour automatique depuis SoundCloud

Le site sait aller chercher tout seul ce que les artistes publient. Concrètement :
tu postes un titre ou un album sur SoundCloud → le site le reprend au prochain build,
sans que personne ne touche au code.

### Comment ça marche

```
SoundCloud                scripts/sync-soundcloud.mjs        le site
──────────                ───────────────────────────        ───────
flux RSS public     ──►   parse + agrège              ──►    catalog.generated.json
page /sets          ──►   playlists (albums)          ──►    fusionné avec site.ts
```

Chaque artiste a un **flux RSS public** que SoundCloud génère automatiquement :

```
https://feeds.soundcloud.com/users/soundcloud:users:<userId>/sounds.rss
```

C'est la partie **stable** du système : c'est le flux podcast officiel de SoundCloud,
il ne demande ni clé d'API ni compte développeur. Il ne contient que des titres.

Les **albums** viennent d'ailleurs. Historiquement ils étaient lus dans le HTML de la page
`/sets` du profil ; SoundCloud a cessé d'y injecter ses playlists, et cette méthode est
**définitivement cassée** (elle ne remontait plus aucun album). Ils sont désormais lus sur
`api-v2.soundcloud.com`, l'API interne du lecteur web, authentifiée par un `client_id`
que `scripts/lib/scapi.mjs` récupère dans les bundles JS du lecteur — exactement comme le
lecteur lui-même. Aucune donnée non publique n'est demandée.

C'est la partie **fragile** : le `client_id` tourne et l'endpoint n'est pas documenté.
L'ancien scraper reste branché en repli, et le script ne lève jamais d'exception — si
tout échoue, les titres continuent de se synchroniser et le dernier catalogue valide est
conservé.

### Les commandes

```bash
npm run sync                 # synchronise tout
npm run sync -- --dry        # simule, n'écrit rien
npm run sync -- --tracks     # titres uniquement (ignore les albums, 100 % fiable)
npm run sync -- --strict     # code de sortie 1 si un flux échoue (utilisé par le job auto)
npm test                     # teste les parsers hors-ligne (15 tests, aucun réseau)
```

### À qui appartient un disque

Le profil `grafenbergmusik` n'est **pas** celui de l'artiste Grafenberg : c'est le compte
du label (son pseudo SoundCloud est « Kinetic Distro »), et il héberge une grande partie
du catalogue. Créditer un disque au profil qui l'héberge rangerait donc la moitié du
roster sous Grafenberg.

Le label double chaque disque qu'il héberge d'une playlist vitrine nommée
`Artiste - Titre [FULL ALBUM]`. C'est ce préfixe qui sert de crédit — il en résout la
grande majorité tout seul. Deux garde-fous :

- Un préfixe n'est retenu **que s'il correspond à un artiste du roster**, sinon un titre
  comme `RELICS FROM ANOTHER EARTH - VOL. 2` serait coupé en deux.
- Les playlists vitrines qui dupliquent un album déjà présent sur le profil de l'artiste
  sont détectées et retirées (43 sur 50), sinon la moitié du catalogue apparaîtrait
  en double.

Tout ça est calculé **à la synchro**, pas dans le navigateur, et inscrit dans le fichier
généré. Ce que la synchro n'arrive pas à trancher est signalé :

```
[sync] ⚠  no credit for "Chaos, I bleed Ep" — add it to src/content/attribution.ts
```

`src/content/attribution.ts` est **écrit à la main** et l'emporte toujours. Trois cas :

```ts
{ id: '2073582450', artistSlugs: ['grafenberg'] },   // crédité à un ou plusieurs artistes
{ id: '2273020805', artistSlugs: [] },               // sortie du label, sans artiste
{ id: '2258698208', artistSlugs: null },             // masqué du site
```

Le tableau vide sert aux **compilations du label** — `Kinetic Distro Essentials Vol. I`
n'appartient à aucun artiste mais a sa place au catalogue. Il ne vient jamais de la
synchro : un crédit qu'elle n'a pas su résoudre reste `null`, parce qu'une sortie pointant
vers une page artiste inexistante est pire qu'une sortie absente.

L'`id` est celui de SoundCloud : il ne change pas si le disque est renommé. Un disque sans
entrée garde le crédit déduit automatiquement — **une nouvelle sortie n'oblige donc pas à
toucher ce fichier**.

Pour repartir de zéro (écrase les modifications manuelles) :

```bash
node scripts/build-attribution.mjs --write
```

### Règle de priorité

**Ce que tu écris à la main gagne toujours.** Le fichier `src/content/site.ts` reste la
référence : une sortie décrite à la main n'est jamais écrasée par la synchro. Ce qui vient
de SoundCloud et qui ne correspond à rien de curaté apparaît en plus, avec un numéro de
catalogue `SC-00x` et un petit badge `auto` sur la page Releases. Quand tu veux promouvoir
une sortie automatique en vraie entrée de catalogue, tu la recopies dans `site.ts` avec un
numéro `KD-00x` : le doublon disparaît tout seul (la correspondance se fait sur le titre).

Un même album publié sur deux profils (une collaboration) est fusionné en une seule sortie
créditée aux deux artistes.

### Ajouter un artiste à la synchro

```bash
npm run resolve -- https://soundcloud.com/nouvel_artiste
```

La commande affiche la ligne à coller dans `src/content/sources.ts`. On stocke l'`userId`
numérique plutôt que le pseudo, parce qu'il ne change jamais — même si l'artiste renomme
son profil.

**Cas particulier Chromabone** : le projet n'a pas de profil SoundCloud. Il est déclaré via
`alsoCredits: ['chromabone']` sur Nosfera Disco Club, ce qui lui fait hériter de ce flux.

### C'est déjà automatisé

`.github/workflows/deploy.yml` tourne **tous les jours à 5h12 UTC**, à chaque push sur
`main`, et à la demande. Il enchaîne : tests des parsers → synchro SoundCloud → commit du
catalogue s'il a changé → build → audit SEO → publication sur GitHub Pages.

Une panne SoundCloud ne bloque pas le déploiement : la synchro conserve le dernier
catalogue valide et le site se construit dessus. En revanche, un échec de l'audit SEO,
lui, **bloque** la publication.

### Le filet de sécurité

Le script **ne casse jamais un build**. Réseau coupé, profil privé, HTML SoundCloud modifié :
il log l'erreur, garde le dernier fichier généré valide et sort en code 0. Le site continue de
se construire avec le contenu curaté. Le fichier n'est réécrit que si le contenu a réellement
changé, pour éviter les commits vides quotidiens.

> **Validé en conditions réelles.** La synchro a été exécutée contre les vrais profils :
> 8 sources, 645 titres, 73 disques après retrait des doublons. Les parsers restent
> couverts par 25 tests hors-ligne (`npm test`), qui n'ouvrent aucune connexion.

---

## 10. Points à valider / compléter

Les bios, localisations et titres viennent maintenant **directement des profils SoundCloud**
des artistes — ce sont leurs propres textes. Restent à valider dans `src/content/site.ts` :

- Les **numéros de catalogue** (KD-001 → KD-007) suivent l'ordre de sortie réel — vérifié
  contre les dates de publication SoundCloud.
- Les **pressages vinyle** se déclarent dans la table `vinyl` de `site.ts`, indexée par slug
  de sortie. Une table à part parce qu'un pressage peut concerner n'importe quel disque, y
  compris un disque venu de la synchro et qui n'a pas d'entrée écrite à la main.
- L'**année de création** du label (2024) et les liens Instagram / YouTube / Spotify.
- **Love Cult** et **Hollow Static** n'ont pas de profil SoundCloud propre — leurs fiches
  sont rédigées à la main et leurs disques sont hébergés par le compte du label. Ajoute-les
  dans `sources.ts` si un profil apparaît.
- **Hollow Static** vient d'être ajouté au roster : bio et couleur d'accent (`#7C9EE0`)
  sont reprises du texte de présentation du label, à relire.
- Les **disques sans crédit automatique** signalés par `npm run sync` attendent une
  décision dans `src/content/attribution.ts` (voir §9). Il n'y en a aucun actuellement.
- **Unmade Scores** a repris son vrai nom, **Adrian Valanti** (slug `adrian-valanti`).
  Le visuel du carrousel porte encore l'ancien nom gravé dans l'image : il attend un
  remplacement.
- **Une seule adresse : `kinetic-distro@firelovers.fr`.** L'hébergement OVH du domaine ne
  permet pas de créer de boîte mail, donc l'adresse du label vit sur un domaine qui en a
  une. L'ancienne `press@kinetic-distro.com` a été retirée du site et du JSON-LD.
- Les pages **/demos/ et /distribution/ ont été retirées** : le label n'est pas ouvert aux
  artistes extérieurs. Elles renvoient désormais un vrai 404, ce qui est le bon signal pour
  du contenu supprimé — Google les déréférencera d'elles-mêmes.
