const { invoke } = window.__TAURI__.core, { listen, emitTo } = window.__TAURI__.event, $ = i => document.getElementById(i);
const svg = p => `<svg viewBox="0 0 24 24"><path d="${p}"/></svg>`;
const PLAY = svg('M8 5v14l11-7z'), PAUSE = svg('M7 5h4v14H7zM13 5h4v14h-4z');
let s = null;
$('go').innerHTML = PLAY; $('open').innerHTML = svg('M5 5h6v2H7v10h10v-4h2v6H5zM13 5h6v6h-2V8.4l-6.3 6.3-1.4-1.4L15.6 7H13z'); $('shut').innerHTML = svg('M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z');
function draw() {
  if (!s) return;
  const el = s.elapsed + (s.on ? Date.now() - s.on : 0), v = s.plan ? Math.max(0, s.plan - el) : el, t = s.plan ? Math.ceil(v / 1000) : Math.floor(v / 1000);
  $('time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('bar').style.width = s.plan ? Math.min(100, el / s.plan * 100) + '%' : '0';
}
listen('mini-state', e => { s = e.payload; s.theme === 'auto' ? delete document.documentElement.dataset.theme : document.documentElement.dataset.theme = s.theme; $('what').textContent = s.label; $('dot').style.background = s.color; $('go').innerHTML = s.on ? PAUSE : PLAY; draw(); });
$('go').onclick = () => emitTo('main', 'cmd', 'toggle');
$('open').onclick = () => invoke('show_window');
$('shut').onclick = () => invoke('toggle_mini', { show: false });
setInterval(draw, 250); emitTo('main', 'cmd', 'mini-hello');
