const svg = (paths, cls = '', strokeWidth = '1.55') =>
  `<svg class="fg-icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  // 粼粼水光：几何居中对称圆镜与双涟漪（r=9 填满标准图标可视区）
  glimmer: svg(
    '<circle cx="12" cy="12" r="9"/><path d="M3.8 10.1c2.5-1.5 5.2-1.5 8.2 0s5.7 1.5 8.2 0"/><path d="M4.2 13.9c2.4-1.4 4.9-1.4 7.8 0s5.4 1.4 7.8 0"/>',
    'fg-icon-glimmer',
    '1.6',
  ),
  // 时辰 / 钟面
  state: svg(
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 7.8V12l2.8 1.6"/><circle cx="12" cy="12" r="0.8" fill="currentColor" stroke="none"/>',
  ),
  // 书卷 / 记忆（外框与中缝对齐 y=12，视觉高度与钟面/调校齐平）
  memory: svg(
    '<path d="M4.2 5.55c2.3-.9 5.4-.9 7.8.8 2.4-1.7 5.5-1.7 7.8-.8v12.8c-2.3-.9-5.4-.9-7.8.8-2.4-1.7-5.5-1.7-7.8-.8z"/><path d="M12 6.35v12.8"/>',
  ),
  // 调校 / 设置（圆钮显式 stroke="none" 避免小字号下描边粘连）
  settings: svg(
    '<line x1="4.5" y1="6.5" x2="19.5" y2="6.5"/><line x1="4.5" y1="12" x2="19.5" y2="12"/><line x1="4.5" y1="17.5" x2="19.5" y2="17.5"/><circle cx="9" cy="6.5" r="1.95" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.95" fill="currentColor" stroke="none"/><circle cx="10" cy="17.5" r="1.95" fill="currentColor" stroke="none"/>',
  ),
  close: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  // 多苹果之地 · 简笔苹果与果柄（整体光学重心对齐 y=12）
  apple: svg(
    '<path d="M12 8.2C10.2 6.5 5.4 7.1 5.4 11.9c0 4.4 2.8 6.7 4.9 6.5.9-.1 1.2-.6 1.7-.6s.8.5 1.7.6c2.1.2 4.9-2.1 4.9-6.5 0-4.8-4.8-5.4-6.6-3.7z"/><path d="M12 8.2c.1-2 1.2-3.1 2.5-3.5"/>',
  ),
  // 命运无新意 · 极简三角与星点（适度光学微提，底边与苹果齐平）
  fate: svg(
    '<polygon points="12,4.9 19.4,18.5 4.6,18.5"/><circle cx="12" cy="13.8" r="1.25" fill="currentColor" stroke="none"/>',
  ),
  plus: svg('<path d="M12 5.2v13.6M5.2 12h13.6"/>'),
  edit: svg('<path d="M4.5 19.5l3.6-.8L18.8 8a2.12 2.12 0 0 0-3-3L5.3 15.7z"/>'),
  trash: svg('<path d="M4.5 7h15M9.5 4.5h5M7.2 7l.9 11.4a1.5 1.5 0 0 0 1.5 1.4h4.8a1.5 1.5 0 0 0 1.5-1.4L16.8 7"/>'),
  chevron: svg('<path d="M9.5 6.5L15 12l-5.5 5.5"/>'),
  arrowRight: svg('<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>'),
  check: svg('<path d="M5.5 12.1l4.2 4.2L18.5 7.6"/>', 'fg-check-svg', '2.2'),
  selectAll: svg(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M7.6 10.6l2.2 2.2 3.8-4.2"/>',
  ),
  deselectAll: svg(
    '<rect x="4.5" y="4.5" width="12" height="12" rx="2.5"/><path d="M8.5 19.5H17a2.5 2.5 0 0 0 2.5-2.5V8.5"/><path d="M8.2 8.2l4.6 4.6M12.8 8.2l-4.6 4.6"/>',
  ),
  // 沙漏 · 凝缩一刻（总结按钮）
  sparkle: svg(
    '<path d="M7 4.2h10M7 19.8h10"/><path d="M8.2 4.2c0 4 3.8 5.6 3.8 7.8s-3.8 3.8-3.8 7.8"/><path d="M15.8 4.2c0 4-3.8 5.6-3.8 7.8s3.8 3.8 3.8 7.8"/>',
  ),
  reset: svg('<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.8 9"/><path d="M4.8 4.8V9H9"/>'),
  // 羽笔 · 伏笔（居中填满可视区，与中文字高平衡）
  clue: svg(
    '<path d="M20.2 3.8c-4.7.5-9.1 3-12 7.4L4.2 20l8.8-4c4.4-2.9 6.9-7.3 7.2-12.2z"/><path d="M4.2 20l7.6-7.6"/><path d="M10.8 13.4l3.6.6"/>',
  ),
  spinner: svg('<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>', 'fg-spin'),
  empty: svg('<path d="M5.5 7.1c2-1 4.5-1 6.5.6 2-1.6 4.5-1.6 6.5-.6v10c-2-1-4.5-1-6.5.6-2-1.6-4.5-1.6-6.5-.6z"/><path d="M12 7.7v10"/>'),
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
