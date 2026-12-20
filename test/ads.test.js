import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('ads: one small bottom banner slot, in-flow, reserved height', () => {
  assert.match(html, /class="ad-banner" id="ad-banner"/);
  const css = html.match(/\.ad-banner\{([^}]*)\}/)[1];
  assert.match(css, /height:50px/);
  assert.match(css, /overflow:hidden/);
  // In normal flow below the game: never fixed/absolute, so it cannot
  // cover cards or buttons.
  assert.doesNotMatch(css, /position:(fixed|absolute)/);
  assert.ok(html.indexOf('id="ad-banner"') > html.indexOf('id="chatlog"'),
    'banner sits below the game/chat');
});

test('ads: banner only — no fullscreen/interstitial/rewarded formats', () => {
  assert.match(html, /format:'banner'/);
  assert.match(html, /adFormat='horizontal'/);
  // The only ad unit ever created is that one horizontal banner.
  assert.equal(html.match(/createElement\('ins'\)/g).length, 1);
  assert.doesNotMatch(html, /adFormat='(?!horizontal)/);
});

test('ads: house placeholder until AdSense IDs are configured', () => {
  assert.match(html, /adsenseClient:''/);
  assert.match(html, /adsenseSlot:''/);
  assert.match(html, /id="ad-house"/);
  // Ad script only loads with a valid publisher id + slot.
  assert.match(html, /\^ca-pub-\\d\+\$/);
});
