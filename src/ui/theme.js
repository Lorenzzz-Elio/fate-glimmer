function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function parseColor(input) {
  if (!input) return null;
  const s = String(input).trim().toLowerCase();
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };

  const rgb = s.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (rgb) {
    const rawAlpha = rgb[4];
    const a = rawAlpha === undefined
      ? 1
      : rawAlpha.endsWith('%')
        ? parseFloat(rawAlpha) / 100
        : Number(rawAlpha);
    return {
      r: clampByte(Number(rgb[1])),
      g: clampByte(Number(rgb[2])),
      b: clampByte(Number(rgb[3])),
      a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1,
    };
  }

  const hex = s.match(/^#([0-9a-f]{3,8})$/);
  if (!hex) return null;
  const h = hex[1];
  if (h.length === 3 || h.length === 4) {
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
      a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
    };
  }
  if (h.length === 6 || h.length === 8) {
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  return null;
}

function relativeLuminance(c) {
  const channel = v => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

export function contrastRatio(a, b) {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function mixRgb(a, b, weightA) {
  const wB = 1 - weightA;
  return {
    r: clampByte(a.r * weightA + b.r * wB),
    g: clampByte(a.g * weightA + b.g * wB),
    b: clampByte(a.b * weightA + b.b * wB),
    a: 1,
  };
}

function scaleRgb(c, factor) {
  return { r: clampByte(c.r * factor), g: clampByte(c.g * factor), b: clampByte(c.b * factor), a: 1 };
}

function liftRgb(c, amount) {
  return {
    r: clampByte(c.r + (255 - c.r) * amount),
    g: clampByte(c.g + (255 - c.g) * amount),
    b: clampByte(c.b + (255 - c.b) * amount),
    a: 1,
  };
}

function compositeOver(fg, bg) {
  return fg.a < 1 ? mixRgb(fg, bg, fg.a) : { r: fg.r, g: fg.g, b: fg.b, a: 1 };
}

const toRgb = c => `rgb(${c.r}, ${c.g}, ${c.b})`;

// Derive core color anchors strictly from host body text and blur tint RGB (opacity recipes live in tokens.css).
export function deriveThemeTokens({ body, blur, quote, em } = {}) {
  const parsedBody = parseColor(body);
  const parsedBlur = parseColor(blur);
  if (!parsedBody && !parsedBlur) {
    return { isDark: null, vars: {} };
  }

  let surface = parsedBlur ? { ...parsedBlur, a: 1 } : null;
  let text = parsedBody ? { ...parsedBody, a: 1 } : null;

  if (!text) {
    text = relativeLuminance(surface) < 0.45 ? liftRgb(surface, 0.78) : scaleRgb(surface, 0.24);
  }
  if (!surface || contrastRatio(text, surface) < 2.5) {
    surface = relativeLuminance(text) > 0.35 ? scaleRgb(text, 0.14) : liftRgb(text, 0.88);
  }

  if (parsedBody && parsedBody.a >= 0.4 && parsedBody.a < 1) {
    const composited = compositeOver(parsedBody, surface);
    if (contrastRatio(composited, surface) >= 4.5) {
      text = composited;
    }
  }
  if (contrastRatio(text, surface) > 14.5) {
    text = mixRgb(text, surface, 0.84);
  }

  const isDark = relativeLuminance(surface) < 0.45;
  const tintCandidate = [parseColor(quote), parseColor(em)]
    .filter(c => c && c.a >= 0.4)
    .map(c => compositeOver(c, surface))
    .find(c => contrastRatio(c, surface) >= 3.0);
  const brass = tintCandidate ? mixRgb(tintCandidate, text, 0.36) : text;

  const recess = scaleRgb(isDark ? surface : text, isDark ? 0.18 : 0.30);
  const lit = liftRgb(isDark ? text : surface, isDark ? 0.52 : 0.35);

  return {
    isDark,
    vars: {
      '--fg-text': toRgb(text),
      '--fg-accent': toRgb(brass),
      '--fg-surface': toRgb(surface),
      '--fg-shadow': toRgb(recess),
      '--fg-lit': toRgb(lit),
      '--fg-clock-ink': toRgb(isDark ? recess : mixRgb(text, recess, 0.6)),
      '--fg-clock-rim': toRgb(isDark ? mixRgb(brass, text, 0.5) : lit),
      '--fg-title-hi': toRgb(isDark ? mixRgb(text, lit, 0.58) : mixRgb(text, brass, 0.65)),
      '--fg-title-mid': toRgb(isDark ? mixRgb(brass, lit, 0.72) : text),
      '--fg-title-lo': toRgb(isDark ? text : mixRgb(text, brass, 0.5)),
    },
  };
}

export function syncThemeTokens(target) {
  if (!target || typeof getComputedStyle !== 'function') return null;
  const rootStyle = getComputedStyle(document.documentElement);
  const body = rootStyle.getPropertyValue('--SmartThemeBodyColor').trim()
    || getComputedStyle(document.body).color;
  const tokens = deriveThemeTokens({
    body,
    blur: rootStyle.getPropertyValue('--SmartThemeBlurTintColor'),
    quote: rootStyle.getPropertyValue('--SmartThemeQuoteColor'),
    em: rootStyle.getPropertyValue('--SmartThemeEmColor'),
  });
  if (tokens.isDark === null) {
    delete target.dataset.fgPolarity;
  } else {
    target.dataset.fgPolarity = tokens.isDark ? 'dark' : 'light';
  }
  for (const [name, value] of Object.entries(tokens.vars)) {
    target.style.setProperty(name, value);
  }
  return tokens;
}
