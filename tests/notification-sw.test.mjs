import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/notification-sw.js', import.meta.url), 'utf8');

async function clickNotification(windows) {
  let handler, closed = false, pending, opened;
  const self = {
    location: {origin: 'https://example.test'},
    addEventListener(type, fn) { if (type === 'notificationclick') handler = fn; },
    clients: {
      async matchAll() { return windows; },
      async openWindow(url) { opened = url; }
    }
  };
  vm.runInNewContext(source, {self, URL});
  handler({notification: {close() { closed = true; }}, waitUntil(promise) { pending = promise; }});
  await pending;
  return {closed, opened};
}

test('알림을 누르면 기존 앱 창에서 브리프를 열고 포커스한다', async () => {
  let url, focused = false;
  const windows = [{url: 'https://example.test/classic.html', async navigate(target) { url = target; return {focus() { focused = true; }}; }}];
  const result = await clickNotification(windows);
  assert.equal(result.closed, true);
  assert.equal(url, 'https://example.test/?briefing=1');
  assert.equal(focused, true);
  assert.equal(result.opened, undefined);
});

test('열린 앱 창이 없으면 새 창으로 브리프를 연다', async () => {
  const result = await clickNotification([]);
  assert.equal(result.opened, 'https://example.test/?briefing=1');
});
