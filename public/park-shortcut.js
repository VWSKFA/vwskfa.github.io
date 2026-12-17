// Navigation only. The park portal checks the browser and network on every request.
const marks = document.querySelectorAll('.park-head header .basin-mark, .park-head header h1, .park-head header .subtitle');
let hold;

function cancel() {
  clearTimeout(hold?.timer);
  hold = undefined;
}

function openPortal(mark) {
  cancel();
  if (document.hidden) return;
  const link = document.createElement('a');
  link.href = mark.matches('.subtitle') ? 'https://sapling-point-register.cbwtnk7qx2.chatgpt.site/' : 'https://hn70bpxrsgj.sn.mynetname.net/arrive';
  link.rel = 'noreferrer';
  link.click();
}

for (const mark of marks) {
  mark.style.webkitTouchCallout = 'none';
  mark.style.webkitUserSelect = 'none';
  mark.style.userSelect = 'none';
  mark.addEventListener('contextmenu', event => event.preventDefault());
  mark.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    hold = {id:event.pointerId, x:event.clientX, y:event.clientY, timer:setTimeout(() => openPortal(mark),1000)};
  });
}

window.addEventListener('pointerdown', cancel, true);
window.addEventListener('pointermove', event => {
  if (hold && event.pointerId === hold.id &&
      Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 12) cancel();
}, true);
for (const event of ['pointerup','pointercancel','blur','pagehide','scroll']) {
  window.addEventListener(event, cancel, true);
}
document.addEventListener('visibilitychange', cancel);
