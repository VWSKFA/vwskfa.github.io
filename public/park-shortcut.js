// This random marker only checks permission to display a link. The register
// independently verifies device signatures for access to any member data.
const register = 'https://sapling-point-register.cbwtnk7qx2.chatgpt.site/';
const preference = 'park-signin-display-v1';
const header = document.querySelector('.park-head header');
const historyLink = header?.querySelector('a.history-open');
let pending, refresh;
function marker(create=false) {
  try {
    let key = localStorage.getItem(preference);
    if (/^[a-f0-9]{64}$/.test(key)) return key;
    if (create) {
      key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b=>b.toString(16).padStart(2,'0')).join('');
      localStorage.setItem(preference,key);
      return key;
    }
  } catch { /* Storage unavailable. Keep the regular weather layout. */ }
}
function hide() {
  pending?.abort();
  clearTimeout(refresh);
  header?.querySelector('.park-signin')?.remove();
  header?.parentElement.classList.remove('with-signin');
}
async function verifyDisplay() {
  const key = marker();
  if (!key || !historyLink || document.hidden || !navigator.onLine) return hide();
  clearTimeout(refresh);
  pending?.abort();
  const task = pending = new AbortController();
  const timeout = setTimeout(()=>task.abort(),6000);
  let show = false;
  try {
    const response = await fetch(register+'weather-check',{
      method:'POST',body:key,credentials:'omit',cache:'no-store',redirect:'error',
      referrerPolicy:'no-referrer',signal:task.signal
    });
    show = response.ok && (await response.json()).visible === true;
  } catch { /* No positive permission, no button. */ }
  clearTimeout(timeout);
  if (pending!==task) return;
  if (!show || task.signal.aborted || document.hidden || marker()!==key) hide();
  else if (!header.querySelector('.park-signin')) {
    if (!document.getElementById('signin-style')) {
      const css = document.createElement('style');
      css.id = 'signin-style';
      css.textContent = `
        .with-signin header .trend-hint {display:none}
        .with-signin header .park-signin {display:flex;align-items:center;justify-content:center;min-height:40px;white-space:nowrap}
        @media(max-width:420px){
          .with-signin header {gap:.3rem;padding-inline:.42rem}
          .with-signin header .history-open {font-size:.79rem;padding-inline:.45rem}
        }
        @media(max-width:360px){
          .with-signin header .basin-mark {display:none}
          .with-signin header h1 {font-size:1.12rem}
          .with-signin header .subtitle {font-size:.7rem}
        }
        @media(max-width:380px) and (max-height:570px){
          .park-head.with-signin>.ski-status {grid-area:2/1;margin:.1rem 0 0}
        }`;
      document.head.append(css);
    }
    const link = document.createElement('a');
    link.className = 'history-open park-signin';
    link.href = register;
    link.rel = 'noreferrer';
    link.textContent = 'Park sign-in';
    header.parentElement.classList.add('with-signin');
    historyLink.before(link);
  }
  if (!document.hidden && navigator.onLine) refresh = setTimeout(verifyDisplay,60000);
}
for (const event of ['pageshow','online','focus']) window.addEventListener(event,verifyDisplay);
for (const event of ['pagehide','offline']) window.addEventListener(event,hide);
document.addEventListener('visibilitychange',()=>document.hidden?hide():verifyDisplay());
window.addEventListener('storage',event=>{if (!event.key || event.key===preference) {hide();verifyDisplay()}});
verifyDisplay();

// Navigation only. The park portal checks the browser and network on every request.
const marks = document.querySelectorAll('.park-head header .basin-mark, .park-head header h1, .park-head header .subtitle, .park-hero img.map');
let hold;

function cancel() {
  clearTimeout(hold?.timer);
  hold = undefined;
}

function openPortal(mark) {
  cancel();
  if (document.hidden) return;
  const link = document.createElement('a');
  if (mark.matches('img.map')) {
    const key = marker(true);
    link.href = key ? register+'#weather='+key : register;
  } else link.href = 'https://hn70bpxrsgj.sn.mynetname.net/arrive';
  link.rel = 'noreferrer';
  link.click();
}

for (const mark of marks) {
  mark.style.webkitTouchCallout = 'none';
  mark.style.webkitUserSelect = 'none';
  mark.style.userSelect = 'none';
  if(mark.matches('img.map')) mark.draggable = false;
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
