#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const script = fileURLToPath(import.meta.url);
const config = fileURLToPath(new URL('../gallery.config.mjs', import.meta.url));
const engine = '/home/dev/.t3/projects/gewolbetour/bin/gewolbetour.mjs';
const require = createRequire(import.meta.url);
const allViews = ['entrance', 'down', 'wall', 'up', 'end', 'detail', 'next'];
const usage = 'node curiosities/museum/scripts/shoot.mjs <theme or wing> [--out <dir>] [--port 5199] [--views all|entrance,down,wall,up,end,detail,next] [--width 1440 --height 900] [--fps]';

function parse(args) {
  const [theme, ...options] = args;
  const settings = { theme, port: 5199, width: 1440, height: 900, views: 'all', fps: false };
  if (!theme || theme.startsWith('-')) throw new Error(usage);
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    if (option === '--fps') {
      settings.fps = true;
      continue;
    }
    const key = option.startsWith('--') && option.slice(2);
    if (!['out', 'port', 'width', 'height', 'views'].includes(key) || !options[i + 1] || options[i + 1].startsWith('--')) {
      throw new Error(`Invalid option ${option}\n${usage}`);
    }
    settings[key] = options[++i];
  }
  for (const key of ['port', 'width', 'height']) {
    settings[key] = Number(settings[key]);
    if (!Number.isInteger(settings[key]) || settings[key] < 1) throw new Error(`--${key} needs a positive integer.`);
  }
  if (settings.port > 65535) throw new Error('--port cannot exceed 65535.');
  settings.views = settings.views === 'all' ? allViews : [...new Set(settings.views.split(','))];
  for (const view of settings.views) if (!allViews.includes(view)) throw new Error(`Unknown view "${view}".\n${usage}`);
  return settings;
}

async function server(port) {
  const url = `http://127.0.0.1:${port}/`;
  try {
    const response = await fetch(new URL('content/manifest.json', url), { signal: AbortSignal.timeout(3000) });
    if (!response.ok || !Array.isArray((await response.json()).wings)) throw new Error('missing manifest');
  } catch {
    throw new Error(`No museum gallery is serving ${url}\nStart it with:\nnode ${engine} dev --config ${config} --port ${port}`);
  }
  return url;
}

// This runs inside the page. Views use wing space (+z towards the far wall).
function placeView({ wingId, view }) {
  const { plan, player, camera, art } = window.museum;
  const wing = plan.wingById.get(wingId);
  const room = wing.rooms[view === 'next' ? 1 : 0];
  if (!room) return null;
  const { length, z0, slots } = room;
  const localZ = (slot) => slot.local.z - z0;
  const side = slots.filter((slot) => slot.side === 'L');
  const opposite = slots.filter((slot) => slot.side === 'R');
  const work = side[0] ?? opposite[0] ?? slots[0];
  let eye;
  let aim;
  switch (view) {
    case 'entrance':
      eye = [0, 0.65];
      aim = [0, 1.3, Math.min(length, 10)];
      break;
    case 'down':
      eye = [-1.45, length * 0.47];
      aim = [0, 1.3, length];
      break;
    case 'wall': {
      const wall = side.length ? side : opposite;
      const first = wall[0] ?? work;
      const last = wall[1] ?? first;
      eye = [-Math.sign(first.local.x || 1) * 0.9, Math.max(0.65, localZ(first) - 0.25)];
      aim = [first.local.x, 1.52, (localZ(first) + localZ(last)) / 2 - 0.35];
      break;
    }
    case 'up':
      eye = [-1.15, Math.min(length * 0.48, 7)];
      aim = [0.5, 4.1, eye[1] + 2.85];
      break;
    case 'end':
      eye = [0.95, Math.min(length - 0.75, 9.5)];
      aim = [-0.7, 1.67, 0];
      break;
    case 'detail': {
      const d = Math.max(1.68, work.h * 1.13, work.w * 0.99);
      const labelSpace = work.side === 'E' ? 1 : Math.sin(work.localRotY);
      eye = [
        work.local.x + labelSpace * (work.side === 'E' ? work.w * 0.13 + 0.16 : d),
        Math.min(length - 0.62, localZ(work) + (work.side === 'E' ? -d : -labelSpace * 0.28)),
      ];
      aim = [
        work.local.x, work.local.y * 0.9 + 1.34 * 0.1,
        localZ(work) + (work.side === 'E' ? 0 : -labelSpace * (work.w * 0.16 + 0.17)),
      ];
      if (work.side === 'E') aim[0] = work.w * -0.16 - 0.17;
      break;
    }
    case 'next':
      eye = [1.15, Math.min(length - 0.65, 4.45)];
      aim = [-0.6, 2, -0.5];
      break;
  }

  const pos = wing.toWorld(eye[0], 0, z0 + eye[1]);
  const target = wing.toWorld(aim[0], aim[1], z0 + aim[2]);
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const yaw = Math.atan2(-dx, -dz);
  player.locked = false;
  player.place(pos, yaw, 0);
  player.place(pos, yaw, Math.atan2(target.y - camera.position.y, Math.hypot(dx, dz)));
  const nearby = view === 'next' ? wing.rooms[0] : ['entrance', 'down'].includes(view) ? wing.rooms[1] : null;
  window.__museumShot = { room, nearby, detail: view === 'detail' ? work : null };
  for (const slot of slots) art.request(slot, 'small');
  if (nearby) for (const slot of nearby.slots) art.request(slot, 'small');
  if (view === 'detail') art.request(work, 'large', true);
  return true;
}

async function takeShots(settings, url, browser) {
  const { theme, width, height, views, fps } = settings;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  // A renderer killed for memory leaves every later call waiting; fail at once instead.
  page.on('crash', () => {
    console.error('shoot: the page crashed (usually memory). Wait a minute, then shoot fewer views or a smaller viewport.');
    browser.process()?.kill('SIGKILL');
    process.exit(125);
  });
  const errors = new Set();
  let rejectPageError;
  const pageError = new Promise((_resolve, reject) => { rejectPageError = reject; });
  const report = (message) => {
    if (errors.has(message)) return;
    errors.add(message);
    console.error(message);
    rejectPageError(new Error('The gallery reported an error.'));
  };
  page.on('pageerror', (error) => report(`Uncaught page exception: ${error.stack ?? error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') report(`Page console error: ${message.text()}`);
  });
  page.on('crash', () => report('The gallery page crashed.'));

  // Freeze Vite's live reload for this capture while other authors edit themes.
  await page.routeWebSocket(new RegExp(`^ws://127\\.0\\.0\\.1:${settings.port}/`), () => {});

  // The reference runs stock Salon over the same Cats hang and camera positions.
  if (theme.toLowerCase() === 'salon') {
    await page.route('**/content/manifest.json', async (route) => {
      try {
        const response = await route.fetch();
        const manifest = await response.json();
        const cat = manifest.wings.find((wing) => wing.theme === 'cat');
        if (cat && !manifest.wings.some((wing) => wing.theme === 'salon')) cat.theme = 'salon';
        await route.fulfill({ response, json: manifest });
      } catch (error) {
        report(`Could not load Salon reference: ${error.message}`);
        await route.abort();
      }
    });
  }

  await Promise.race([pageError, (async () => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 240000 });
    await page.addStyleTag({ content: 'body > :not(#scene) { display: none !important; }' });
    await page.waitForFunction(() => !!window.museum?.plan, { timeout: 240000 });
    await page.evaluate(() => {
      const { rooms } = window.museum;
      const stream = rooms.stream;
      // Dress what the camera sees through the passage, even beyond walking distance.
      rooms.stream = function (around, keep, focus) {
        const shot = window.__museumShot;
        if (shot?.nearby) keep.push(shot.room, shot.nearby);
        return stream.call(this, around, keep, focus);
      };
    });
    const { selected, available } = await page.evaluate((requested) => {
      const wings = window.museum.plan.wings.map(({ wing }) => ({ id: wing.id, title: wing.title, theme: wing.theme ?? 'whitecube' }));
      const selected = wings.find((wing) => wing.id.toLowerCase() === requested || wing.title.toLowerCase() === requested)
        ?? wings.find((wing) => wing.theme.toLowerCase() === requested);
      return { selected, available: wings.map((wing) => `${wing.title} (${wing.theme})`) };
    }, theme.toLowerCase());
    if (!selected) throw new Error(`No wing or theme "${theme}". Available: ${available.join(', ')}.`);
    const name = /^[a-z0-9-]+$/.test(theme) ? theme : selected.id;
    const out = resolve(settings.out ?? `/tmp/museum-shots/${name}`);
    await mkdir(out, { recursive: true });

    async function ready(view) {
      const pose = await page.evaluate(placeView, { wingId: selected.id, view });
      if (!pose) return false;
      try {
        await page.waitForFunction(() => {
          if (!window.__museumShot) return false;
          const { room, nearby, detail } = window.__museumShot;
          const { rooms, art } = window.museum;
          const ready = (target) => rooms.standing.get(target)?.built
            && target.slots.every((slot) => (art.state.get(slot)?.have ?? 0) >= (slot === detail ? 2 : 1));
          return ready(room) && (!nearby || ready(nearby));
        }, undefined, { timeout: 240000, polling: 150 });
      } catch (error) {
        throw new Error(`Timed out waiting for ${selected.title}/${view} architecture or images: ${error.message}`);
      }
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      return true;
    }

    for (const view of views) {
      if (!await ready(view)) {
        console.log(`Skipping ${view}. ${selected.title} has one room.`);
        continue;
      }
      const path = resolve(out, `${name}-${view}.png`);
      await page.screenshot({ path, timeout: 240000 });
      console.log(path);
    }
    if (fps) {
      await ready('down');
      const data = await page.evaluate(() => new Promise((done, reject) => {
        const { renderer, scene, camera } = window.museum;
        const original = renderer.render;
        const autoReset = renderer.info.autoReset;
        let calls = 0;
        let triangles = 0;
        let frames = 0;
        const start = performance.now();
        const restore = () => {
          renderer.render = original;
          renderer.info.autoReset = autoReset;
        };
        let stopped = false;
        const watchdog = setTimeout(() => {
          stopped = true;
          restore();
          reject(new Error('Timed out measuring rendered frames.'));
        }, 30000);
        renderer.info.autoReset = false;
        renderer.render = function (object, view) {
          const main = object === scene && view === camera;
          if (main) this.info.reset();
          original.call(this, object, view);
          if (main) {
            calls += this.info.render.calls;
            triangles += this.info.render.triangles;
            frames++;
          }
        };
        function sample(now) {
          if (stopped) return;
          const elapsed = now - start;
          if (elapsed < 3000 || !frames) requestAnimationFrame(sample);
          else {
            clearTimeout(watchdog);
            restore();
            done({ ms: elapsed / frames, calls: Math.round(calls / frames), triangles: Math.round(triangles / frames), frames });
          }
        }
        requestAnimationFrame(sample);
      }));
      console.log(`${name} down: ${data.ms.toFixed(1)} ms/frame (${(1000 / data.ms).toFixed(1)} fps, ${data.frames} frames), ${data.calls} scene draw calls, ${data.triangles} triangles`);
    }
    await page.evaluate(() => window.museum.renderer.setAnimationLoop(null));
  })()]);
}

async function main() {
  const [first, ...rest] = process.argv.slice(2);
  const locked = first === '--under-lock';
  const args = locked ? rest : process.argv.slice(2);
  if (args[0] === '--help' || args[0] === '-h') return console.log(usage);
  const settings = parse(args);
  if (!locked) {
    await server(settings.port);
    const child = spawn('flock', ['--exclusive', '--no-fork', '/tmp/museum-shoot.lock', process.execPath, script, '--under-lock', ...args], { stdio: 'inherit' });
    const forward = (signal) => child.kill(signal);
    process.on('SIGINT', forward);
    process.on('SIGTERM', forward);
    process.exitCode = await new Promise((done, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => done(code ?? (signal === 'SIGINT' ? 130 : 143)));
    });
    return;
  }

  const url = await server(settings.port);
  const { chromium } = require('/home/dev/projects/gruenesGewolbe/node_modules/playwright');
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const stop = (signal) => {
    process.exitCode = signal === 'SIGINT' ? 130 : 143;
    void browser.close();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  // The lock is machine-wide: a browser that hangs must not hold it for everyone else.
  const limit = (4 + 4 * settings.views.length + (settings.fps ? 2 : 0)) * 60_000;
  const hard = setTimeout(() => {
    console.error(`shoot: gave up after ${limit / 60_000} minutes and released the lock. Shoot fewer views or a smaller viewport.`);
    browser.process()?.kill('SIGKILL');
    process.exit(124);
  }, limit);
  try {
    await takeShots(settings, url, browser);
  } finally {
    clearTimeout(hard);
    await browser.close();
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode ||= 1;
});
