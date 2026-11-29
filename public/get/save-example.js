const guide = document.getElementById('save');
const example = document.getElementById('save-example');
const frames = Array.from(example.querySelectorAll('.screen-row'));
const play = document.getElementById('example-play');
const next = document.getElementById('example-next');
const caption = document.getElementById('example-caption');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const steps = ['Tap the toolbar Share icon', 'Tap View More if needed', 'Choose Add to Home Screen', 'Tap Add', 'Swipe down on the Home Screen', 'Search Park Weather and tap the wakeboard icon'];
const iphone = /iPhone|iPod/i.test(navigator.userAgent);
const flip = document.getElementById('flip-cue');
document.body.dataset.toolbar = /CriOS/i.test(navigator.userAgent) ? 'top' : 'bottom';
function labelToolbar() {
  flip.textContent = document.body.dataset.toolbar === 'top' ? 'Toolbar at the bottom?' : 'Toolbar at the top?';
}
flip.addEventListener('click', () => {
  document.body.dataset.toolbar = document.body.dataset.toolbar === 'top' ? 'bottom' : 'top';
  labelToolbar();
});
labelToolbar();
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
  document.body.classList.toggle('phone-guide', guide.open && iphone);
  pause();
  if (!guide.open || document.getElementById('iphone').hidden) return;
  example.hidden = false;
  document.getElementById('find-demo').hidden = false;
  step = 0;
  if (reduced.matches) render();
  else start();
}

document.getElementById('find-demo').addEventListener('click', () => {
  pause();
  step = 4;
  if (reduced.matches) render();
  else start();
});
guide.addEventListener('toggle', openGuide);
play.addEventListener('click', () => timer ? pause() : start());
next.addEventListener('click', () => { pause(); advance(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
reduced.addEventListener('change', () => { if (reduced.matches) pause(); });
if (guide.open) openGuide();
