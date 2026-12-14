export interface PassportGenreStat {
  genre: string;
  count: number;
}

export interface PassportRecentGame {
  name: string;
  genre: string;
  sourceLabel: string;
  datePlayed?: string;
}

export interface PassportSnapshotData {
  playerName: string;
  bio?: string;
  totalConquered: number;
  socialShufflePlayed: number;
  totalLibraryGames: number;
  outsideLibraryPlayed: number;
  eventsAttended: number;
  topGenres: PassportGenreStat[];
  recentGames: PassportRecentGame[];
}

const WIDTH = 1080;
const HEIGHT = 1260;

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.5
) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 0 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? `${trimmed}...` : '';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(' ');
        lines.push(truncateText(ctx, remaining, maxWidth));
        return lines;
      }
    }
  }
  lines.push(truncateText(ctx, current, maxWidth));
  return lines.slice(0, maxLines);
}

function drawSocialShuffleEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const scale = size / 48;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Top-Left Coral Quarter Wedge
  ctx.beginPath();
  ctx.moveTo(21.5, 3.5);
  ctx.arc(21.5, 21.5, 18, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(21.5, 21.5);
  ctx.closePath();
  ctx.fillStyle = '#FF751F';
  ctx.fill();

  // Top-Right Mint Teal Circle
  ctx.beginPath();
  ctx.arc(34.5, 12.5, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#4AB4A4';
  ctx.fill();

  // Bottom-Left Violet Circle
  ctx.beginPath();
  ctx.arc(12.5, 34.5, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#9440DD';
  ctx.fill();

  // Bottom-Right Sunny Yellow Quarter Wedge
  ctx.beginPath();
  ctx.moveTo(26.5, 44.5);
  ctx.arc(26.5, 26.5, 18, Math.PI / 2, 0, true);
  ctx.lineTo(26.5, 26.5);
  ctx.closePath();
  ctx.fillStyle = '#FFD230';
  ctx.fill();

  ctx.restore();
}

export function buildPassportShareText(data: PassportSnapshotData): string {
  const libPct =
    data.totalLibraryGames > 0
      ? Math.round((data.socialShufflePlayed / data.totalLibraryGames) * 100)
      : 0;
  const topGenreText =
    data.topGenres.length > 0
      ? data.topGenres
          .slice(0, 3)
          .map(g => `${g.genre} (${g.count})`)
          .join(', ')
      : 'Just getting started';

  const lines = [
    `${data.playerName}'s Social Shuffle Gaming Passport`,
    `Games Conquered: ${data.totalConquered}`,
    `Social Shuffle Library: ${data.socialShufflePlayed}/${data.totalLibraryGames} (${libPct}%)`,
    `Outside Library: ${data.outsideLibraryPlayed} · Meetups Attended: ${data.eventsAttended}`,
    `Top Genres: ${topGenreText}`
  ];

  if (data.recentGames.length > 0) {
    lines.push(`Recent Tables: ${data.recentGames.slice(0, 3).map(g => g.name).join(', ')}`);
  }

  lines.push('Social Shuffle Pune · Turning strangers into teammates');
  return lines.join('\n');
}

export async function renderPassportSnapshot(
  data: PassportSnapshotData
): Promise<{ blob: Blob; dataUrl: string }> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly with system fallback fonts if font readiness fails
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas rendering context.');
  }

  const headingFont = "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif";
  const bodyFont = "'Plus Jakarta Sans', system-ui, sans-serif";

  // 1. Canvas Background (Deep Midnight Indigo)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bgGrad.addColorStop(0, '#0C1232');
  bgGrad.addColorStop(0.55, '#10173E');
  bgGrad.addColorStop(1, '#0C1232');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle geometric board-grid dot pattern
  ctx.fillStyle = 'rgba(74, 180, 164, 0.08)';
  for (let gx = 48; gx < WIDTH; gx += 48) {
    for (let gy = 48; gy < HEIGHT; gy += 48) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer Card Frame
  const pad = 44;
  fillRoundedRect(
    ctx,
    pad,
    pad,
    WIDTH - pad * 2,
    HEIGHT - pad * 2,
    30,
    'rgba(16, 23, 62, 0.92)',
    '#283677',
    2
  );

  const innerX = pad + 44;
  const innerW = WIDTH - (pad + 44) * 2;
  let y = pad + 42;

  // 2. Top Brand Header
  drawSocialShuffleEmblem(ctx, innerX, y, 54);

  ctx.textBaseline = 'top';
  ctx.font = `800 28px ${headingFont}`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText('Social Shuffle', innerX + 70, y + 2);

  ctx.font = `600 16px ${bodyFont}`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('Personal Board Gaming Passport', innerX + 70, y + 36);

  const snapshotDate = new Date().toISOString().slice(0, 10);
  ctx.textAlign = 'right';
  ctx.font = `700 15px ${headingFont}`;
  ctx.fillStyle = '#FFD230';
  ctx.fillText('PASSPORT SNAPSHOT', innerX + innerW, y + 6);
  ctx.font = `600 15px ${bodyFont}`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(`Captured ${snapshotDate}`, innerX + innerW, y + 32);
  ctx.textAlign = 'left';

  y += 82;

  // Hairline divider
  ctx.strokeStyle = '#202B61';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  y += 28;

  // 3. Player Identity Card
  const hasBio = Boolean(data.bio && data.bio.trim());
  const identityHeight = hasBio ? 166 : 114;
  fillRoundedRect(ctx, innerX, y, innerW, identityHeight, 22, '#151E4D', '#202B61', 1.5);

  const avatarSize = 72;
  const avatarX = innerX + 24;
  const avatarY = y + 21;
  fillRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 18, '#FF751F');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 34px ${headingFont}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText((data.playerName || 'P').charAt(0).toUpperCase(), avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const nameX = avatarX + avatarSize + 20;
  const maxNameWidth = innerW - (nameX - innerX) - 24;

  ctx.font = `800 32px ${headingFont}`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(
    truncateText(ctx, data.playerName || 'Social Shuffle Player', maxNameWidth),
    nameX,
    avatarY + avatarSize / 2 + 1
  );
  ctx.textBaseline = 'top';

  if (hasBio && data.bio) {
    ctx.font = `500 16px ${bodyFont}`;
    ctx.fillStyle = '#CBD5E1';
    const bioLines = wrapTextLines(ctx, `"${data.bio.trim()}"`, innerW - 48, 2);
    bioLines.forEach((line, idx) => {
      ctx.fillText(line, innerX + 24, y + 108 + idx * 23);
    });
  }

  y += identityHeight + 28;

  // 4. Four Core Statistics Tiles (2 x 2 Grid)
  const libCompletionPct =
    data.totalLibraryGames > 0
      ? Math.round((data.socialShufflePlayed / data.totalLibraryGames) * 100)
      : 0;

  const statTiles = [
    {
      label: 'TOTAL GAMES CONQUERED',
      value: String(data.totalConquered),
      sub: 'Distinct board games beaten',
      accent: '#FF751F'
    },
    {
      label: 'SOCIAL SHUFFLE LIBRARY',
      value: `${data.socialShufflePlayed} / ${data.totalLibraryGames}`,
      sub: `${libCompletionPct}% of meetup collection`,
      accent: '#4AB4A4'
    },
    {
      label: 'OUTSIDE LIBRARY TABLES',
      value: String(data.outsideLibraryPlayed),
      sub: 'Home nights, cafes & travel',
      accent: '#FFD230'
    },
    {
      label: 'MEETUPS ATTENDED',
      value: String(data.eventsAttended),
      sub: 'Checked-in community tables',
      accent: '#C084FC'
    }
  ];

  const tileGap = 18;
  const tileW = (innerW - tileGap) / 2;
  const tileH = 132;

  statTiles.forEach((tile, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = innerX + col * (tileW + tileGap);
    const ty = y + row * (tileH + tileGap);

    fillRoundedRect(ctx, tx, ty, tileW, tileH, 20, '#151E4D', '#283677', 1.5);

    ctx.font = `700 14px ${headingFont}`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(tile.label, tx + 24, ty + 20);

    ctx.font = `800 44px ${headingFont}`;
    ctx.fillStyle = tile.accent;
    ctx.fillText(tile.value, tx + 24, ty + 46);

    ctx.font = `500 15px ${bodyFont}`;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(truncateText(ctx, tile.sub, tileW - 48), tx + 24, ty + 98);
  });

  y += tileH * 2 + tileGap + 30;

  // 5. Lower Split / Stacked Sections: Top Genres + Recently Conquered
  const bottomLimitY = HEIGHT - pad - 88;
  const remainingH = bottomLimitY - y;
  const colGap = 22;
  const leftW = Math.round(innerW * 0.45);
  const rightW = innerW - leftW - colGap;

  // Left Card: Top Genres
  fillRoundedRect(ctx, innerX, y, leftW, remainingH, 22, '#151E4D', '#202B61', 1.5);
  ctx.font = `700 18px ${headingFont}`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText('Top Genres Played', innerX + 24, y + 22);

  if (data.topGenres.length === 0) {
    ctx.font = `500 16px ${bodyFont}`;
    ctx.fillStyle = '#94A3B8';
    const emptyLines = wrapTextLines(
      ctx,
      'Log conquered board games in your passport to reveal your signature genres.',
      leftW - 48,
      4
    );
    emptyLines.forEach((line, idx) => {
      ctx.fillText(line, innerX + 24, y + 64 + idx * 24);
    });
  } else {
    const genreColors = ['#FF751F', '#4AB4A4', '#FFD230', '#C084FC'];
    const maxGenreCount = Math.max(...data.topGenres.map(g => g.count), 1);
    const displayedGenres = data.topGenres.slice(0, 4);

    displayedGenres.forEach((item, idx) => {
      const gy = y + 66 + idx * 72;
      const barColor = genreColors[idx % genreColors.length];

      ctx.font = `700 17px ${headingFont}`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(truncateText(ctx, item.genre, leftW - 110), innerX + 24, gy);

      ctx.textAlign = 'right';
      ctx.font = `700 17px ${headingFont}`;
      ctx.fillStyle = barColor;
      ctx.fillText(`${item.count} ${item.count === 1 ? 'game' : 'games'}`, innerX + leftW - 24, gy);
      ctx.textAlign = 'left';

      // Progress Track
      const trackY = gy + 28;
      const trackW = leftW - 48;
      fillRoundedRect(ctx, innerX + 24, trackY, trackW, 12, 6, '#10173E');
      const fillW = Math.max(18, Math.round((item.count / maxGenreCount) * trackW));
      fillRoundedRect(ctx, innerX + 24, trackY, fillW, 12, 6, barColor);
    });
  }

  // Right Card: Recently Conquered Games
  const rightX = innerX + leftW + colGap;
  fillRoundedRect(ctx, rightX, y, rightW, remainingH, 22, '#151E4D', '#202B61', 1.5);
  ctx.font = `700 18px ${headingFont}`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText('Recent Conquered Tables', rightX + 24, y + 22);

  if (data.recentGames.length === 0) {
    ctx.font = `500 16px ${bodyFont}`;
    ctx.fillStyle = '#94A3B8';
    const emptyLines = wrapTextLines(
      ctx,
      'Your latest conquered board games and session dates will appear here.',
      rightW - 48,
      4
    );
    emptyLines.forEach((line, idx) => {
      ctx.fillText(line, rightX + 24, y + 64 + idx * 24);
    });
  } else {
    const displayedGames = data.recentGames.slice(0, 4);
    displayedGames.forEach((game, idx) => {
      const ry = y + 62 + idx * 74;
      if (idx > 0) {
        ctx.strokeStyle = '#202B61';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rightX + 24, ry - 8);
        ctx.lineTo(rightX + rightW - 24, ry - 8);
        ctx.stroke();
      }

      ctx.font = `700 18px ${headingFont}`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(truncateText(ctx, game.name, rightW - 48), rightX + 24, ry + 2);

      const metaLine = [game.genre, game.sourceLabel, game.datePlayed]
        .filter(Boolean)
        .join('  ·  ');
      ctx.font = `500 14px ${bodyFont}`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(truncateText(ctx, metaLine, rightW - 48), rightX + 24, ry + 28);
    });
  }

  // 6. Footer Strip
  const footerY = HEIGHT - pad - 56;
  ctx.strokeStyle = '#202B61';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY);
  ctx.lineTo(innerX + innerW, footerY);
  ctx.stroke();

  ctx.font = `600 15px ${bodyFont}`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('Social Shuffle Pune  ·  Turning strangers into teammates', innerX, footerY + 18);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => {
      if (result) resolve(result);
      else reject(new Error('Failed to export Gaming Passport PNG blob.'));
    }, 'image/png');
  });

  return { blob, dataUrl };
}
