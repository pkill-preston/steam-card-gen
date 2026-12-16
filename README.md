# Steam Profile Card Generator

Generate shareable, Steam-style profile cards as PNG images for any public Steam profile. Enter a profile URL, vanity name, or SteamID64, and get a card with the avatar, level, stats, favorite game, and friend code, exported in the format you need for Instagram, X, LinkedIn, Facebook, Pinterest, YouTube, or a desktop wallpaper.

![Example card](docs/example-card.png)

> This project is not affiliated with or endorsed by Valve or Steam. "Steam" is a trademark of Valve Corporation. Game artwork is fetched at runtime from the Steam CDN and belongs to its respective owners.

## Features

- Accepts a Steam profile URL, vanity name, or SteamID64
- Pulls profile data from the Steam Web API and public Steam pages
- Renders the card as HTML/CSS and exports it to PNG with headless Chromium
- 15 social media presets, from square posts to stories and banners
- Portuguese (pt-BR, default) and English labels
- Download a single PNG or a ZIP with every format
- Graceful handling of private profiles and missing data
- In-memory caching with TTL and retry/backoff for Steam API errors

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A Steam Web API key from https://steamcommunity.com/dev/apikey
- Enough disk space for Playwright's Chromium build (about 300 MB)

## Setup

```bash
git clone <your-repo-url> steam-card
cd steam-card
npm install
npx playwright install chromium
cp .env.example .env
```

Open `.env` and add your Steam API key:

```env
STEAM_API_KEY=your_key_here
```

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `STEAM_API_KEY` | Yes | none | Steam Web API key. Used only on the server. |
| `PORT` | No | `3000` | HTTP port for the server. |
| `CACHE_TTL_SECONDS` | No | `600` | How long Steam data and rendered PNGs are cached. |
| `DEFAULT_LANG` | No | `pt-BR` | Default label language (`pt-BR` or `en`). |

Never commit `.env`. The key is read on the server and is never sent to the frontend.

## Running the project

Development server with hot reload:

```bash
npm run dev
```

Then open http://localhost:3000, enter a profile, choose a format, and generate the card.

Production build:

```bash
npm run build
npm start
```

## API

### `GET /api/card`

Returns a PNG image.

| Parameter | Required | Default | Description |
|---|---|---|---|
| `profile` | Yes | none | Profile URL, vanity name, or SteamID64 |
| `format` | No | `desktop` | A preset name from the [formats table](#supported-formats) |
| `lang` | No | `pt-BR` | `pt-BR` or `en` |
| `badge` | No | `profile` | `profile` (favorite badge), `none`, or a badge name/id from `/api/badges` |

Example:

```
/api/card?profile=gabe&format=ig-portrait&lang=en
```

Response headers: `Content-Type: image/png`.

### `GET /api/card/zip`

Returns a ZIP file with one PNG per preset.

| Parameter | Required | Default | Description |
|---|---|---|---|
| `profile` | Yes | none | Profile URL, vanity name, or SteamID64 |
| `lang` | No | `pt-BR` | `pt-BR` or `en` |
| `badge` | No | `profile` | Badge selection, same as `/api/card` |

### `GET /api/badges`

Returns the scraped badges (profile favorite first) for the badge selector.

### Error responses

All errors return JSON:

```json
{ "error": "UNKNOWN_FORMAT", "message": "Format 'foo' is not supported." }
```

| Status | Meaning |
|---|---|
| `400` | Missing or invalid `profile`, `format`, or `lang` |
| `403` | Profile is private and not enough public data is available |
| `404` | Profile not found |
| `502` | Steam API request failed after retries |

## Supported formats

Pick a format with the `format` query parameter, for example `/api/card?profile=gabe&format=ig-portrait`. The default is `desktop`.

| Preset | Size (px) | Ratio | Layout | Typical use |
|---|---|---|---|---|
| `ig-portrait` | 1080 × 1350 | 4:5 | portrait | Instagram and Threads feed posts |
| `ig-square` | 1080 × 1080 | 1:1 | square | Instagram and Facebook feed posts |
| `ig-story` | 1080 × 1920 | 9:16 | story | Instagram Stories, Reels, TikTok |
| `fb-post` | 1200 × 630 | 1.91:1 | wide | Facebook and LinkedIn link posts |
| `x-post` | 1600 × 900 | 16:9 | wide | X / Twitter posts with images |
| `x-header` | 1500 × 500 | 3:1 | banner | X / Twitter profile banner |
| `linkedin-banner` | 1584 × 396 | 4:1 | banner | LinkedIn profile banner |
| `og-card` | 1200 × 630 | 1.91:1 | wide | Website share cards (Open Graph) |
| `desktop` | 1920 × 1080 | 16:9 | wide | Original card size, wallpapers |

Less common presets: `ig-landscape` (1080 × 566), `fb-square` (1080 × 1080), `x-square` (1200 × 1200), `linkedin-post` (1200 × 627), `pinterest-pin` (1000 × 1500), `youtube-thumb` (1280 × 720).

Run `npm run formats` to list every preset with its size and layout. All presets are defined in `src/formats.ts`.

Platform image specs change over time. Check the official help pages for Instagram, Facebook, X, LinkedIn, Pinterest, and YouTube before publishing.

### Layout modes

- **wide**: left panel with art on the right, matching the original design.
- **square** and **portrait**: centered panel over a blurred background illustration.
- **story**: vertical stack centered over the background with visible space above and below.
- **banner**: avatar, name, and handle only. Stats, favorite game, and friend code are hidden.

## Data sources

| Data | Source |
|---|---|
| Vanity name resolution | `ISteamUser/ResolveVanityURL` |
| Name, avatar, country, status | `ISteamUser/GetPlayerSummaries/v2` |
| Profile background image | Scraped from the Steam Community profile page |
| Steam level | `IPlayerService/GetSteamLevel/v1` |
| Level badge and XP line | `IPlayerService/GetBadges/v1` |
| Games count | `IPlayerService/GetOwnedGames/v1` |
| Reviews count | Scraped from the public Steam Community profile reviews page |
| Favorite game (name, playtime, achievements) | Scraped from the profile's "Favorite Game" showcase, falling back to the most played owned game |
| Achievements | `ISteamUserStats/GetPlayerAchievements` and `GetSchemaForGame` |
| Friends count | `ISteamUser/GetFriendList/v1` (public profiles only) |
| Member since year | `steamcommunity.com/profiles/<id>/?xml=1` |
| Friend code | Calculated from SteamID64 |

### Friend code

The friend code is the SteamID64 minus the base account offset:

```
friendCode = steamId64 - 76561197960265728
```

For example, SteamID64 `76561198142411906` gives friend code `182146178`.

Badge shown on the card is scraped from the profile's favorite badge; use the `badge` option (`profile`, `none`, or a badge name/id) or the "Selo exibido" selector in the UI to switch between the profile badge, no badge, or any badge from `/badges/`. Missing fields (such as review count) are hidden rather than shown as zero.

## Private profiles

Steam hides some data on private profiles. The card still renders what is public:

| Field | Private profile behavior |
|---|---|
| Name, avatar, level | Shown |
| Games, favorite game | Hidden |
| Achievements | Hidden |
| Friends count | Hidden |
| Friend code | Shown (derived from the ID) |
| Member since | Shown if the XML page is accessible |

When a profile is private, the API returns `403` only if no usable data is available. Otherwise the card renders with the missing sections hidden and a short notice in the response headers (`X-Card-Partial: true`).

## Languages

Labels are defined in `src/i18n/`:

- `pt-BR.json` (default)
- `en.json`

To add a language, copy `en.json`, translate the values, and register the file in `src/i18n/index.ts`.

## Caching

- Steam API responses and rendered PNGs are cached in memory for `CACHE_TTL_SECONDS` (default 10 minutes).
- The cache key for PNGs is `profile + format + lang`.
- Steam requests retry with exponential backoff on `429` and `5xx` responses (up to 3 attempts).

The cache is in memory, so it resets when the server restarts. For multiple server instances, replace it with Redis or another shared store.

## Testing

```bash
npm test
```

The test suite covers:

- SteamID64 to friend code conversion
- Vanity URL resolution (with mocked responses)
- The data-mapping layer (with mocked Steam responses)
- Every preset returns the correct PNG dimensions
- Unknown formats return `400`
- `banner` and `story` layouts hide the sections they should hide

Run a single test file:

```bash
npx vitest run tests/friendCode.test.ts
```

## Project structure

```
steam-card/
├── src/
│   ├── server.ts            # Express app and routes
│   ├── formats.ts           # Social media presets
│   ├── steam/
│   │   ├── client.ts        # Steam API calls, retry, and cache
│   │   ├── resolve.ts       # Vanity and URL resolution
│   │   └── mapProfile.ts    # Raw Steam data to card model
│   ├── render/
│   │   ├── card.tsx         # Card template (HTML/CSS)
│   │   ├── layouts.css      # wide, square, portrait, story, banner
│   │   └── screenshot.ts    # Playwright PNG export
│   ├── i18n/
│   │   ├── index.ts
│   │   ├── pt-BR.json
│   │   └── en.json
│   └── utils/
│       ├── friendCode.ts
│       └── qr.ts            # QR code generation
├── public/                  # Frontend (input, preview, download)
├── tests/
├── .env.example
├── package.json
└── README.md
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Compile TypeScript |
| `npm start` | Run the compiled server |
| `npm test` | Run the test suite |
| `npm run formats` | List all presets |

## Troubleshooting

**Card renders blank or with no art.** The favorite game may not have a library background on the Steam CDN. The app falls back to a bundled gradient. Check the server logs for CDN errors.

**`502` errors.** Steam's API is rate-limited or unavailable. Wait a minute and retry. Confirm that `STEAM_API_KEY` is valid.

**Playwright errors on first run.** Run `npx playwright install chromium` again, and on Linux install the system dependencies with `npx playwright install-deps chromium`.

**Text overflows in a format.** Each layout uses `clamp()` for font sizes. If a name is very long, the layout truncates it with an ellipsis. Report the profile name and format if the overflow looks wrong.

**Friend count is missing.** The profile's friends list is private. This is expected.

## Responsible use

- Use this tool only with profiles you have permission to display, or public profiles for personal and non-commercial sharing.
- Do not redistribute game artwork in a way that replaces its owner's store page or marketing.
- Respect Steam's API terms and rate limits.

## License

MIT. See `LICENSE`.
