import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import type { FormatPreset } from "../formats.js";
import type { Labels } from "../i18n/index.js";
import type { CardProfile } from "../steam/mapProfile.js";

const steamLogoDataUrl = `data:image/svg+xml;base64,${readFileSync(new URL("../../assets/Steam_Logo_2014.svg", import.meta.url)).toString("base64")}`;
const steamSymbolDataUrl = `data:image/svg+xml;base64,${readFileSync(new URL("../../assets/Steam_Symbol_0.svg", import.meta.url)).toString("base64")}`;

function SteamLogo({ fullLogo }: { fullLogo: boolean }) {
  return (
    <img
      src={fullLogo ? steamLogoDataUrl : steamSymbolDataUrl}
      alt=""
      aria-hidden="true"
      className={fullLogo ? "steam-logo-full" : "steam-logo-mark"}
    />
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ico ico-accent" aria-hidden="true">
      <path d="M12 3.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 10.3l6.5-.9L12 3.5z" />
    </svg>
  );
}

function PersonPlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ico ico-accent" aria-hidden="true">
      <path d="M16 21v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1" />
      <circle cx="9" cy="7" r="3.5" />
      <path d="M20 8v6M17 11h6" />
    </svg>
  );
}

function RibbonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ribbon-ico" aria-hidden="true">
      <circle cx="12" cy="9" r="4.5" />
      <path d="M8.5 12.5 7 21l5-2.5 5 2.5-1.5-8.5" />
    </svg>
  );
}

function StatIcon({ kind }: { kind: string }) {
  const common = { className: "stat-ico", viewBox: "0 0 24 24", "aria-hidden": true as const };
  switch (kind) {
    case "games":
      return <svg {...common}><rect x="3" y="7" width="18" height="10" rx="3" /><path d="M8 12h2m-1-1v2m5 .5h2" /></svg>;
    case "badges":
      return <svg {...common}><circle cx="12" cy="9" r="4" /><path d="M8.5 12.5 7 21l5-2.5 5 2.5-1.5-8.5" /></svg>;
    case "reviews":
      return <svg {...common}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>;
    case "friends":
      return <svg {...common}><path d="M17 21v-1a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v1" /><circle cx="9" cy="7" r="3.2" /><path d="M23 21v-1a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

function countryName(code?: string): string | null {
  if (!code) return null;
  const names: Record<string, string> = {
    BR: "Brasil", US: "United States", GB: "United Kingdom", CA: "Canada", DE: "Germany",
    FR: "France", PT: "Portugal", ES: "Spain", IT: "Italy", AR: "Argentina", MX: "Mexico",
    JP: "Japan", CN: "China", KR: "South Korea", RU: "Russia", AU: "Australia", NL: "Netherlands",
    PL: "Poland", SE: "Sweden", NO: "Norway", FI: "Finland", DK: "Denmark", IE: "Ireland",
    IN: "India", TR: "Turkey", UA: "Ukraine", CL: "Chile", CO: "Colombia", PE: "Peru"
  };
  return names[code.toUpperCase()] || code.toUpperCase();
}

function flagEmoji(code?: string): string | null {
  if (!code || code.length !== 2) return null;
  const up = code.toUpperCase();
  const chars = Array.from(up).map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...chars);
}

function personaLabel(state: number, labels: Labels): string {
  switch (state) {
    case 0: return labels.statusOffline;
    case 1: return labels.statusOnline;
    case 2: return labels.statusBusy;
    case 3: return labels.statusAway;
    case 4: return labels.statusSnooze;
    case 5: return labels.statusLookingToTrade;
    case 6: return labels.statusLookingToPlay;
    default: return labels.statusOffline;
  }
}

export interface RenderOptions {
  profile: CardProfile;
  format: FormatPreset;
  labels: Labels;
  qrDataUrl: string;
  css: string;
}

export function renderCardHtml(opts: RenderOptions): string {
  const { profile: p, format, labels, qrDataUrl, css } = opts;
  const layout = format.layout;
  const outerMargin = layout === "wide" ? 48 : layout === "story" ? 64 : 56;
  const innerWidth = 1000;
  const innerHeight = layout === "story" || format.width / format.height < 0.7
    ? 1300
    : layout === "portrait" ? 1100 : 840;
  const uiScale = layout === "wide"
    ? Math.min((format.width * 0.52) / innerWidth, (format.height * 0.8) / 840)
    : (format.width - outerMargin * 2) / innerWidth;
  const panelWidth = innerWidth * uiScale;
  const panelHeight = innerHeight * uiScale + (layout === "wide" ? 0 : 48);
  const panelLeft = (format.width - panelWidth) / 2;
  const panelTop = (format.height - panelHeight) / 2;
  const bgArt = p.profileBackgroundUrl || p.favoriteGame?.artUrl || p.avatarUrl;
  const vanity = p.vanity ? `@${p.vanity}` : `@${p.steamId64}`;
  const country = countryName(p.countryCode);
  const flag = flagEmoji(p.countryCode);
  const memberYear = p.memberSinceYear ? String(p.memberSinceYear) : null;

  const statItems = [
    { key: "games", value: p.gamesCount, label: labels.games },
    { key: "badges", value: p.badgesCount, label: labels.badges },
    { key: "reviews", value: p.reviewsCount, label: labels.reviews },
    { key: "friends", value: p.friendsCount, label: labels.friends }
  ];

  const fav = p.favoriteGame;
  const favAchComplete = !!fav && fav.achievementsTotal !== null && fav.achievementsTotal > 0
    && fav.achievementsUnlocked !== null && fav.achievementsUnlocked >= fav.achievementsTotal;

  const stars = Array.from({ length: 28 }, (_, i) => {
    const x = (i * 137.5) % 100;
    const y = (i * 61.3) % 100;
    const s = 1 + (i % 3) * 0.6;
    const o = 0.12 + ((i % 5) * 0.06);
    return { x, y, s, o };
  });

  const markup = renderToStaticMarkup(
    <div className={`card layout-${layout}`} style={{
      width: format.width,
      height: format.height,
      "--ui-scale": uiScale,
      "--inner-width": `${innerWidth}px`,
      "--inner-height": `${innerHeight}px`,
      "--panel-left": `${panelLeft}px`,
      "--panel-top": `${panelTop}px`,
      "--panel-width": `${panelWidth}px`,
      "--panel-height": `${panelHeight}px`
    } as React.CSSProperties}>
      <div className="bg-base" />
      <div className="bg-stars">
        {stars.map((st, i) => (
          <span key={i} className="star" style={{ left: `${st.x}%`, top: `${st.y}%`, width: `${st.s}px`, height: `${st.s}px`, opacity: st.o }} />
        ))}
      </div>
      <div className="bg-art" style={{ backgroundImage: `url(${bgArt})` }} />
      <div className="bg-fade" />

      <div className="panel">
        <div className="panel-inner">
          <div className="top-row">
            <div className="brand">
              <SteamLogo fullLogo={layout === "wide"} />
              {layout !== "wide" ? <span className="brand-name">STEAM</span> : null}
            </div>
            <div className="top-center">
              {memberYear ? (
                <div className="member-pill">
                  <span className="member-day">
                    <CalendarIcon />
                  </span>
                  <span className="member-text">{labels.memberSince} {memberYear}</span>
                </div>
              ) : <div />}
            </div>
            <div className="top-right">
              {country ? (
                <div className="country-pill">
                  {flag ? <span className="flag">{flag}</span> : null}
                  <span className="country-name">{country}</span>
                </div>
              ) : <div />}
            </div>
          </div>
          <div className="rule" />

          <div className="identity-row">
            <div className="identity-left">
              <div className="avatar-wrap">
                <img className="avatar" src={p.avatarUrl} alt="" />
              </div>
              <div className="identity">
                <div className="name">{p.name}</div>
                <div className="handle">{vanity}</div>
                <div className="status-line">
                  <span className={`status-dot state-${p.personaState}`} />
                  <span>{personaLabel(p.personaState, labels)}</span>
                </div>
                {p.isPrivate ? <div className="private-note">{labels.privateProfile}</div> : null}
              </div>
            </div>

            <div className="identity-right">
                <div className="level-block">
                  <div className="hex">
                    <svg viewBox="0 0 100 110" aria-hidden="true">
                      <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" />
                    </svg>
                    <div className="hex-num-wrap">
                      <span className="hex-num">{p.level ?? "—"}</span>
                    </div>
                  </div>
                  <div className="level-label">{labels.level}</div>
                </div>
                {(p.badgeName || p.badgeXp || p.xp !== null || p.badgeIconUrl) ? (
                  <div className="xp-pill">
                    {p.badgeIconUrl ? (
                      <img className="xp-badge-icon" src={p.badgeIconUrl} alt="" />
                    ) : (
                      <span className="xp-badge-dot" />
                    )}
                    <div className="xp-pill-text">
                      {p.badgeName ? <span className="xp-name">{p.badgeName}</span> : null}
                      {p.badgeXp ? <span className="xp-text">{p.badgeXp}</span> : (p.xp !== null ? <span className="xp-text">{p.xp.toLocaleString("en-US")} XP</span> : null)}
                    </div>
                  </div>
                ) : null}
            </div>
          </div>

          <div className="rule" />
          <div className="stats">
                {statItems.map((s, i) => (
                  <div className="stat" key={s.key}>
                    <div className="stat-icon"><StatIcon kind={s.key} /></div>
                    <div className="stat-value">{s.value !== null && s.value !== undefined ? s.value.toLocaleString("en-US") : "—"}</div>
                    <div className="stat-label">{s.label}</div>
                    {i < statItems.length - 1 ? <div className="stat-divider" /> : null}
                  </div>
                ))}
          </div>

          <div className={`favorite-strip${favAchComplete ? " with-ribbon" : ""}`}>
              <div className="fav-art" style={{ backgroundImage: `url(${fav?.artUrl || bgArt})` }} />
              <div className="fav-fade" />
              <div className="fav-body">
                <div className="fav-kicker"><StarIcon /><span>{labels.favoriteGame}</span></div>
                <div className="fav-name">{fav?.name || labels.noFavoriteGame}</div>
                {fav ? (
                  <div className="fav-meta">
                    <span className="fav-playtime">{fav.playtimeHours.toLocaleString("en-US")} {labels.hoursOfPlay}</span>
                    {fav.achievementsUnlocked !== null && fav.achievementsTotal !== null ? (
                      <span className={`fav-achievements${favAchComplete ? " complete" : ""}`}>
                        {fav.achievementsUnlocked}/{fav.achievementsTotal} {labels.achievements.toLowerCase()}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            {favAchComplete ? <div className="fav-ribbon"><RibbonIcon /></div> : null}
          </div>

          <div className="rule bottom-sep" />
          <div className="bottom-row">
            <div className="friend-block">
              <div className="friend-kicker"><PersonPlusIcon /><span>{labels.friendCode}</span></div>
              <div className="friend-code">{p.friendCode}</div>
            </div>
            <div className="qr-block">
              <div className="qr-wrap">
                <img className="qr" src={qrDataUrl} alt="" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=${format.width}, height=${format.height}" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
${markup}
</body>
</html>`;
}
