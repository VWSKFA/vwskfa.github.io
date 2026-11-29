const guide = document.getElementById('save');
const example = document.getElementById('save-example');
const frames = Array.from(example.querySelectorAll('.screen-row'));
const play = document.getElementById('example-play');
const next = document.getElementById('example-next');
const caption = document.getElementById('example-caption');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const steps = ['1 of 3 · Tap Share', '2 of 3 · Tap Add to Home Screen', '3 of 3 · Tap Add'];
let step = 0;
let timer;

function render() {
  frames.forEach((frame, index) => { frame.hidden = index !== step; });
  caption.textContent = steps[step];
  example.classList.toggle('paused', !timer);
  play.textContent = timer ? 'Pause' : step === steps.length - 1 ? 'Replay' : 'Play';
  next.hidden = step === steps.length - 1;
}

function pause() {
  clearInterval(timer);
  timer = undefined;
  render();
}

function advance() {
  if (step < steps.length - 1) step++;
  if (step === steps.length - 1) pause();
  else render();
}

function start() {
  if (step === steps.length - 1) step = 0;
  timer = setInterval(advance, 3600);
  render();
}

function openGuide() {
  pause();
  if (!guide.open || document.getElementById('iphone').hidden) return;
  example.hidden = false;
  step = 0;
  if (reduced.matches) render();
  else start();
}

guide.addEventListener('toggle', openGuide);
play.addEventListener('click', () => timer ? pause() : start());
next.addEventListener('click', () => { pause(); advance(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
if (guide.open) openGuide();
