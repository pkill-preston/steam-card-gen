import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { FormatPreset } from "../formats.js";
import type { Labels } from "../i18n/index.js";
import type { CardProfile } from "../steam/mapProfile.js";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function SteamLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#66c0f4" />
          <stop offset="100%" stopColor="#1a9fff" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#g)" opacity="0.25" />
      <path d="M7.2 14.2a2.3 2.3 0 1 0 1.6 1.6l2.5-1.8a3.2 3.2 0 1 0-1.1-1.1L7.2 14.2Z" fill="url(#g)" />
      <circle cx="14.8" cy="9.2" r="1.7" fill="#d7efff" />
    </svg>
  );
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
  const compact = format.width < 1200 || format.height < 500;
  const showStats = layout !== "banner";
  const showFavorite = layout !== "banner";
  const showArt = layout !== "banner";
  const bgArt = p.favoriteGame?.artUrl || p.avatarUrl;
  const favoriteName = p.favoriteGame?.name || labels.noFavoriteGame;
  const favoriteMeta = p.favoriteGame ? `${p.favoriteGame.playtimeHours.toLocaleString("en-US")} ${labels.hours}` : "";
  const memberLine = p.memberSinceYear ? `${labels.memberSince} ${p.memberSinceYear}` : "";
  const handle = `steamcommunity.com/profiles/${p.steamId64}`;

  const statItems = [
    { value: p.level ?? "—", label: labels.level },
    { value: p.gamesCount ?? "—", label: labels.games },
    { value: p.achievementsCount ?? "—", label: labels.achievements },
    { value: p.friendsCount ?? "—", label: labels.friends }
  ];

  const markup = renderToStaticMarkup(
    <div className={`card layout-${layout} ${compact ? "compact" : ""}`} style={{ width: format.width, height: format.height }}>
      <div className="bg-art" style={{ backgroundImage: `url(${bgArt})` }} />
      <div className="bg-overlay" />

      <div className="panel">
        <div className="left">
          <div className="header">
            <div className="avatar-wrap">
              <img className="avatar" src={p.avatarUrl} alt="" />
            </div>
            <div className="identity">
              <div className="name-row">
                <div className="name">{p.name}</div>
                {p.countryCode ? <div className="country">{p.countryCode}</div> : null}
              </div>
              <div className="handle">{handle}</div>
              {memberLine ? <div className="meta-line">{memberLine}</div> : null}
              {p.isPrivate ? (
                <div className="badge"><span className="dot" />{labels.privateProfile}</div>
              ) : null}
            </div>
          </div>

          {showStats ? (
            <div className="stats">
              {statItems.map((s) => (
                <div className="stat" key={s.label}>
                  <div className="stat-value">{typeof s.value === "number" ? s.value.toLocaleString("en-US") : s.value}</div>
                  <div className="stat-label">{s.label}</div>
                </div>
              ))}
            </div>
          ) : null}

          {showFavorite ? (
            <div className="favorite">
              <div className="section-label">{labels.favoriteGame}</div>
              <div className="fav-name">{favoriteName}</div>
              {favoriteMeta ? <div className="fav-meta">{labels.playtime}: {favoriteMeta}</div> : null}
            </div>
          ) : null}

          <div className="footer">
            <div className="brand">
              <SteamLogo />
              <span>STEAM</span>
            </div>
            <div className="friend-code">
              <div className="code label"><strong>{labels.friendCode}:</strong> <span className="code-value">{p.friendCode}</span></div>
              <img className="qr" src={qrDataUrl} alt="" />
            </div>
          </div>
        </div>

        {showArt ? (
          <div className="art-panel">
            <img src={bgArt} alt="" />
            <div className="art-fade" />
            {p.favoriteGame ? <div className="art-caption">{p.favoriteGame.name}</div> : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=${format.width}, height=${format.height}" />
<style>${css}</style>
</head>
<body>
${markup}
</body>
</html>`;
}
