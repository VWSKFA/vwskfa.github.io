import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const publicRoot = new URL('../public/', import.meta.url);
for (const entry of ['index.html', 'get/index.html']) {
  test(entry+' declares the Park Weather Home Screen artwork', () => {
    const page = new URL(entry, publicRoot);
    const html = readFileSync(page, 'utf8');
    const touchIcon = html.match(/<link rel="apple-touch-icon"[^>]*href="([^"]+)"/)?.[1];
    assert.equal(new URL(touchIcon, page).href, new URL('icons/vwskfa-wakeboard-180.png', publicRoot).href);
    const manifest = new URL(html.match(/<link rel="manifest" href="([^"]+)"/)[1], page);
    const app = JSON.parse(readFileSync(manifest));
    assert.equal(app.name, 'Park Weather VWSKFA');
    assert.equal(app.short_name, app.name);
    assert.ok(html.includes('apple-mobile-web-app-title" content="'+app.name+'"'));
    for (const [icon, size] of [[new URL(touchIcon, page),180], ...app.icons.map(icon=>[new URL(icon.src, manifest),parseInt(icon.sizes)])]) {
      const png = readFileSync(icon);
      assert.equal(png.toString('ascii',1,4), 'PNG');
      assert.equal(png.readUInt32BE(16),size);
      assert.equal(png.readUInt32BE(20),size);
    }
  });
}
