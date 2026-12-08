import { expect, test } from '@playwright/test';

const SAMPLE_VIDEO_ID = 'dQw4w9WgXcQ';

test('StudyNest core user journeys work end-to-end without console errors', async ({ page, context }) => {
    const runtimeErrors: string[] = [];
    page.on('pageerror', (err) => runtimeErrors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            const locUrl = msg.location()?.url ?? '';
            const txt = msg.text();
            if (
                !locUrl.includes('_vercel/insights') &&
                !locUrl.includes('youtube-nocookie.com') &&
                !txt.includes('youtube-nocookie.com') &&
                !txt.includes('_vercel/insights')
            ) {
                runtimeErrors.push(`console.error (${locUrl}): ${txt}`);
            }
        }
    });

    // Mock /api/youtube/video so e2e is deterministic and needs no API quota
    await page.route('**/api/youtube/video*', async (route) => {
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                id: SAMPLE_VIDEO_ID,
                title: 'Classical Mechanics Lecture 1',
                channelName: 'Physics Academy',
                thumbnailUrl: '',
                durationSeconds: 1800,
                chapters: [
                    { title: 'Introduction', timeSeconds: 0 },
                    { title: "Newton's Laws", timeSeconds: 300 },
                ],
            }),
        });
    });

    // 1. First run shows onboarding welcome card
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Welcome to StudyNest' })).toBeVisible();

    // 2. Add a video via mocked API
    await page.getByRole('button', { name: 'Paste a YouTube link' }).click();
    const urlInput = page.getByPlaceholder('Paste YouTube URL or video ID...');
    await urlInput.fill(`https://www.youtube.com/watch?v=${SAMPLE_VIDEO_ID}`);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const videoCard = page.getByRole('article').filter({ hasText: 'Classical Mechanics Lecture 1' });
    await expect(videoCard).toBeVisible();

    // 3. Open video, create a custom subject tag, & navigate back cleanly
    await videoCard.click();
    await expect(page).toHaveURL(new RegExp(`/watch/${SAMPLE_VIDEO_ID}`));
    await expect(page.getByRole('heading', { name: 'Classical Mechanics Lecture 1' })).toBeVisible();
    await page.getByRole('button', { name: 'New tag' }).click();
    await page.getByPlaceholder('Tag name...').fill('Quantum Mechanics');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByText('Back to Library').click();
    await expect(page).toHaveURL('/');
    await expect(videoCard.getByText('Quantum Mechanics')).toBeVisible();

    // 4. Delete and Undo restores the video in Library
    await page.getByRole('button', { name: 'Delete video' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(videoCard).toBeVisible();

    // 5. Go offline and verify offline banner appears cleanly
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByText(/You're offline — your saved library/i)).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    // 6. Export and restore from backup JSON via Settings -> Data
    await page.getByRole('button', { name: 'Open settings' }).click();
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Export backup' }).click(),
    ]);
    const backupPath = await download.path();
    expect(backupPath).toBeTruthy();

    // Import exported backup via hidden file input and confirm merge
    const fileInput = page.getByLabel('Select StudyNest backup JSON file');
    await fileInput.setInputFiles(backupPath!);
    await expect(page.getByText(/Backup preview/i)).toBeVisible();
    await page.getByRole('button', { name: 'Merge backup' }).click();
    await expect(page.getByText('Backup imported')).toBeVisible();

    expect(runtimeErrors).toEqual([]);
});
