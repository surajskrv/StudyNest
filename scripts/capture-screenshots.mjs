import { chromium } from 'playwright';
import { spawn } from 'child_process';
import { mkdirSync } from 'fs';
import { resolve } from 'path';

const PORT = 4179;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = resolve(process.cwd(), 'public', 'screenshots');

function makeSvgThumb(title, accent) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#141414" />
  <rect x="24" y="24" width="592" height="312" rx="16" fill="#1b1b1f" stroke="#2d2d35" stroke-width="2" />
  <circle cx="320" cy="155" r="36" fill="${accent}" opacity="0.2" />
  <polygon points="308,136 308,174 342,155" fill="${accent}" />
  <text x="320" y="235" text-anchor="middle" fill="#f0f0f0" font-family="sans-serif" font-size="22" font-weight="700">${title}</text>
  <text x="320" y="268" text-anchor="middle" fill="#a0a0a0" font-family="sans-serif" font-size="14">StudyNest Demo Lecture</text>
</svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function waitForServer(url, timeoutMs = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(url);
            if (res.ok) return;
        } catch {
            // Wait until server is ready
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`Dev server did not start within ${timeoutMs}ms`);
}

async function seedDemoData(page) {
    const thumbs = {
        physics: makeSvgThumb('Classical Mechanics', '#6366f1'),
        maths: makeSvgThumb('Linear Algebra', '#f59e0b'),
        chem: makeSvgThumb('Organic Chemistry', '#10b981'),
        cs: makeSvgThumb('Data Structures', '#38bdf8'),
    };

    await page.evaluate(async (t) => {
        localStorage.setItem('studynest_onboarding_done', '1');
        localStorage.setItem('studynest_daily_goal_minutes', '60');
        localStorage.setItem('studynest_analytics_range', '30d');

        await new Promise((resolveDb, rejectDb) => {
            const del = indexedDB.deleteDatabase('studynest');
            del.onsuccess = () => resolveDb();
            del.onerror = () => rejectDb(del.error);
            del.onblocked = () => resolveDb();
        });

        await new Promise((resolveOpen, rejectOpen) => {
            const req = indexedDB.open('studynest', 100);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('videos')) {
                    const v = db.createObjectStore('videos', { keyPath: 'id' });
                    v.createIndex('playlistId', 'playlistId', { unique: false });
                    v.createIndex('sortOrder', 'sortOrder', { unique: false });
                    v.createIndex('addedAt', 'addedAt', { unique: false });
                }
                if (!db.objectStoreNames.contains('playlists')) {
                    const p = db.createObjectStore('playlists', { keyPath: 'id' });
                    p.createIndex('sortOrder', 'sortOrder', { unique: false });
                }
                if (!db.objectStoreNames.contains('studySessions')) {
                    const s = db.createObjectStore('studySessions', { keyPath: 'id' });
                    s.createIndex('videoId', 'videoId', { unique: false });
                    s.createIndex('startTime', 'startTime', { unique: false });
                }
                if (!db.objectStoreNames.contains('sessionEvents')) {
                    const e = db.createObjectStore('sessionEvents', { keyPath: 'id', autoIncrement: true });
                    e.createIndex('sessionId', 'sessionId', { unique: false });
                    e.createIndex('eventType', 'eventType', { unique: false });
                    e.createIndex('timestamp', 'timestamp', { unique: false });
                }
                if (!db.objectStoreNames.contains('videoNotes')) {
                    const n = db.createObjectStore('videoNotes', { keyPath: 'id' });
                    n.createIndex('videoId', 'videoId', { unique: false });
                    n.createIndex('timestampSeconds', 'timestampSeconds', { unique: false });
                    n.createIndex('createdAt', 'createdAt', { unique: false });
                }
            };
            req.onsuccess = () => {
                const db = req.result;
                const tx = db.transaction(['videos', 'playlists', 'studySessions', 'videoNotes'], 'readwrite');
                const now = Date.now();
                const dayMs = 24 * 60 * 60 * 1000;

                tx.objectStore('playlists').put({
                    id: 'PL_DEMO_PHYSICS',
                    title: 'Complete Classical Mechanics Course',
                    channelName: 'OpenCourse Lecture Series',
                    thumbnailUrl: t.physics,
                    lastSyncedAt: new Date(now - 2 * 3600_000).toISOString(),
                    autoSync: true,
                    syncIntervalMinutes: 360,
                    sortOrder: 10,
                    favorite: true,
                    watched: false,
                    removedVideoIds: [],
                    unavailable: false,
                });

                const demoVideos = [
                    {
                        id: 'demoVid0001',
                        title: 'Lecture 1: Newton Laws & Inertial Frames',
                        channelName: 'OpenCourse Lecture Series',
                        thumbnailUrl: t.physics,
                        durationSeconds: 2820,
                        addedAt: new Date(now - 5 * dayMs).toISOString(),
                        sourceType: 'playlist',
                        playlistId: 'PL_DEMO_PHYSICS',
                        sortOrder: 11,
                        tag: 'physics',
                        favorite: false,
                        watched: true,
                        lastPositionSeconds: 0,
                        addedBySync: false,
                        chapters: [
                            { title: 'Inertial Reference Frames', timeSeconds: 0 },
                            { title: 'Free Body Diagrams', timeSeconds: 640 },
                            { title: 'Friction & Constraints', timeSeconds: 1520 },
                        ],
                    },
                    {
                        id: 'demoVid0002',
                        title: 'Lecture 2: Conservation of Energy & Momentum',
                        channelName: 'OpenCourse Lecture Series',
                        thumbnailUrl: t.physics,
                        durationSeconds: 3150,
                        addedAt: new Date(now - 2 * dayMs).toISOString(),
                        sourceType: 'playlist',
                        playlistId: 'PL_DEMO_PHYSICS',
                        sortOrder: 12,
                        tag: 'physics',
                        favorite: true,
                        watched: false,
                        lastPositionSeconds: 1120,
                        addedBySync: true,
                        chapters: [
                            { title: 'Work-Energy Theorem', timeSeconds: 0 },
                            { title: 'Potential Energy Wells', timeSeconds: 780 },
                            { title: 'Center of Mass Collisions', timeSeconds: 1840 },
                        ],
                    },
                    {
                        id: 'demoVid0003',
                        title: 'Eigenvalues, Eigenvectors & Spectral Theorem',
                        channelName: 'University Math Archive',
                        thumbnailUrl: t.maths,
                        durationSeconds: 2640,
                        addedAt: new Date(now - 4 * dayMs).toISOString(),
                        sourceType: 'manual',
                        playlistId: null,
                        sortOrder: 20,
                        tag: 'maths',
                        favorite: true,
                        watched: false,
                        lastPositionSeconds: 840,
                        addedBySync: false,
                    },
                    {
                        id: 'demoVid0004',
                        title: 'Reaction Mechanisms: SN1 vs SN2 Deep Dive',
                        channelName: 'ChemLab Visuals',
                        thumbnailUrl: t.chem,
                        durationSeconds: 1980,
                        addedAt: new Date(now - 3 * dayMs).toISOString(),
                        sourceType: 'manual',
                        playlistId: null,
                        sortOrder: 21,
                        tag: 'chemistry',
                        favorite: false,
                        watched: false,
                        lastPositionSeconds: 0,
                        addedBySync: false,
                    },
                    {
                        id: 'demoVid0005',
                        title: 'Balanced Binary Search Trees & Red-Black Invariants',
                        channelName: 'CS Theory Notes',
                        thumbnailUrl: t.cs,
                        durationSeconds: 2400,
                        addedAt: new Date(now - 1 * dayMs).toISOString(),
                        sourceType: 'manual',
                        playlistId: null,
                        sortOrder: 22,
                        tag: 'custom',
                        favorite: false,
                        watched: true,
                        lastPositionSeconds: 0,
                        addedBySync: false,
                    },
                ];

                for (const v of demoVideos) {
                    tx.objectStore('videos').put(v);
                }

                const videoIds = ['demoVid0001', 'demoVid0002', 'demoVid0003', 'demoVid0004', 'demoVid0005'];
                for (let d = 0; d < 12; d++) {
                    const start = new Date(now - d * dayMs);
                    start.setHours(19, 15, 0, 0);
                    const dur = d % 2 === 0 ? 3900 : 2100;
                    const end = new Date(start.getTime() + dur * 1000);
                    tx.objectStore('studySessions').put({
                        id: `demo-sess-${d}`,
                        videoId: videoIds[d % videoIds.length],
                        startTime: start.toISOString(),
                        endTime: end.toISOString(),
                        focusedDurationSeconds: dur,
                        playbackRate: 1.25,
                    });
                }

                tx.objectStore('videoNotes').put({
                    id: 'demo-note-1',
                    videoId: 'demoVid0002',
                    timestampSeconds: 785,
                    content: 'Equilibrium points occur where dU/dx = 0; stable if d²U/dx² > 0.',
                    createdAt: new Date(now - 3600_000).toISOString(),
                });
                tx.objectStore('videoNotes').put({
                    id: 'demo-note-2',
                    videoId: 'demoVid0002',
                    timestampSeconds: 1845,
                    content: 'Total momentum is conserved in absence of net external impulse.',
                    createdAt: new Date(now - 1800_000).toISOString(),
                });

                tx.oncomplete = () => {
                    db.close();
                    resolveOpen();
                };
                tx.onerror = () => rejectOpen(tx.error);
            };
            req.onerror = () => rejectOpen(req.error);
        });
    }, thumbs);
}

async function main() {
    mkdirSync(OUT_DIR, { recursive: true });
    const server = spawn('pnpm', ['dev', '--port', String(PORT)], {
        stdio: 'ignore',
        detached: true,
    });

    try {
        await waitForServer(BASE_URL);
        const browser = await chromium.launch();
        try {
            // Wide desktop shots (1920x1080)
            const wideCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
            const widePage = await wideCtx.newPage();
            await widePage.goto(BASE_URL, { waitUntil: 'networkidle' });
            await seedDemoData(widePage);

            await widePage.goto(BASE_URL, { waitUntil: 'networkidle' });
            await widePage.waitForTimeout(500);
            await widePage.screenshot({ path: resolve(OUT_DIR, 'library-wide.png') });
            console.log('Captured library-wide.png');

            await widePage.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
            await widePage.waitForTimeout(600);
            await widePage.screenshot({ path: resolve(OUT_DIR, 'analytics-wide.png') });
            console.log('Captured analytics-wide.png');
            await wideCtx.close();

            // Narrow mobile shots (1080x1920 via 360x640 @3x DPR)
            const narrowCtx = await browser.newContext({
                viewport: { width: 360, height: 640 },
                deviceScaleFactor: 3,
            });
            await narrowCtx.route('https://www.youtube-nocookie.com/**', (route) => {
                void route.fulfill({
                    status: 200,
                    contentType: 'text/html',
                    body: '<!doctype html><html><body style="margin:0;background:#101218;display:flex;align-items:center;justify-content:center;height:100vh;color:#cbd5e1;font-family:sans-serif;"><div style="text-align:center;"><div style="font-size:15px;font-weight:600;">Classical Mechanics — Lecture 2</div><div style="font-size:12px;color:#94a3b8;margin-top:4px;">Distraction-Free Study Player</div></div></body></html>',
                });
            });
            const narrowPage = await narrowCtx.newPage();
            await narrowPage.goto(BASE_URL, { waitUntil: 'networkidle' });
            await seedDemoData(narrowPage);

            await narrowPage.goto(BASE_URL, { waitUntil: 'networkidle' });
            await narrowPage.waitForTimeout(500);
            await narrowPage.screenshot({ path: resolve(OUT_DIR, 'library-narrow.png') });
            console.log('Captured library-narrow.png');

            await narrowPage.goto(`${BASE_URL}/watch/demoVid0002`, { waitUntil: 'networkidle' });
            await narrowPage.waitForTimeout(600);
            await narrowPage.screenshot({ path: resolve(OUT_DIR, 'player-narrow.png') });
            console.log('Captured player-narrow.png');
            await narrowCtx.close();
        } finally {
            await browser.close();
        }
    } finally {
        try {
            process.kill(-server.pid);
        } catch {
            // Ignore if already exited
        }
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
