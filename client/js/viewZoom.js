// Chromium передаёт щипок трекпада как Ctrl+wheel, Safari — как GestureEvent.
export function bindPinch(el, scale, enabled = () => true) {
  let last = 0;
  const wheel = e => {
    if (!enabled() || !e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!last) scale(Math.exp(Math.max(-0.38, Math.min(0.38, -e.deltaY * 0.019))));
  };
  const gesture = e => {
    if (!enabled() || navigator.maxTouchPoints > 1) return;
    e.preventDefault();
    if (e.type === 'gesturestart') last = e.scale || 1;
    else if (e.type === 'gestureend') last = 0;
    else if (last && e.scale > 0) {
      scale((e.scale / last) ** 1.45);
      last = e.scale;
    }
  };
  const listeners = [['wheel', wheel], ...['gesturestart','gesturechange','gestureend'].map(k => [k,gesture])];
  for (const [k, fn] of listeners) el.addEventListener(k,fn,{capture:true,passive:false});
  return () => { for (const [k,fn] of listeners) el.removeEventListener(k,fn,true); };
}
