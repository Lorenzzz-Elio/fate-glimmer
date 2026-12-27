export function bindVisualViewport(el) {
  const vv = window.visualViewport;
  if (!vv || !el) return () => {};

  const sync = () => {
    el.style.top = `${Math.max(0, Math.round(vv.offsetTop))}px`;
    el.style.left = `${Math.max(0, Math.round(vv.offsetLeft))}px`;
    el.style.width = `${Math.round(vv.width)}px`;
    el.style.height = `${Math.round(vv.height)}px`;
    el.style.maxHeight = 'none';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  };

  sync();
  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);

  return () => {
    vv.removeEventListener('resize', sync);
    vv.removeEventListener('scroll', sync);
  };
}

export function focusOnDesktop(el, { select = false } = {}) {
  if (!el || window.matchMedia?.('(pointer: coarse)').matches) return;
  el.focus({ preventScroll: true });
  if (select && typeof el.select === 'function') {
    el.select();
  }
}
