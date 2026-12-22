import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Make silent MPEG-1 Layer III frames and ID3v2.3 tags without external media.
function mp3(title: string, withArt = false) {
  function frame(name: string, data: Buffer) {
    const header = Buffer.alloc(10)
    header.write(name)
    header.writeUInt32BE(data.length, 4)
    return Buffer.concat([header, data])
  }
  const fields = [
    ['TIT2', title],
    ['TPE1', 'Test Artist'],
    ['TALB', 'Test Album'],
    ['TCON', 'Indie'],
    ['TYER', '2025'],
  ]
  const tags = fields.map(([name, text]) => frame(name, Buffer.from('\0' + text)))
  if (withArt)
    tags.push(
      frame(
        'APIC',
        Buffer.concat([Buffer.from('\0image/png\0\x03\0'), readFileSync('public/icons/apple.png')]),
      ),
    )
  const data = Buffer.concat(tags)
  const header = Buffer.from([73, 68, 51, 3, 0, 0, 0, 0, data.length >> 7, data.length & 127])
  const silence = Buffer.alloc(417)
  silence.set([0xff, 0xfb, 0x90, 0x64])
  return {
    name: title + '-file.mp3',
    mimeType: 'audio/mpeg',
    buffer: Buffer.concat([header, data, ...Array<Buffer>(600).fill(silence)]),
  }
}
const first = mp3('First', true),
  second = mp3('Second'),
  third = mp3('Third')
test('batch import, queue, playlist reorder, offline playback and backup', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const footer = page.locator('footer')
  await page.goto('/upload')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.locator('input[type=file]').setInputFiles([first, second, third, first])
  await expect(page.getByText('Duplicate skipped')).toBeVisible()
  await page.locator('nav').getByText('All Songs').click()
  await expect(page.locator('.song')).toHaveCount(3)
  await expect(page.getByText('Test Artist')).toHaveCount(3)
  await expect(page.locator('.song .genre').first()).toHaveText('Indie')
  await expect
    .poll(() =>
      page
        .locator('.song img')
        .evaluateAll((images) => images.map((i) => (i as HTMLImageElement).naturalWidth)),
    )
    .toEqual([144])
  await button('Select songs').click()
  await page.getByLabel('Select all visible songs').check()
  await button('Add selected to queue').click()
  await button('Play').click()
  await expect(footer.getByLabel('Pause')).toBeVisible()
  await button('Queue').click()
  await expect(page.getByText('Up next · 2')).toBeVisible()
  await button('Collapse queue').click()
  await button('Create playlist').click()
  await page.getByLabel('Playlist name').fill('My mix')
  await page.locator('dialog').getByText('Create playlist').click()
  await button('Add songs').click()
  for (const box of await page.locator('dialog input[type=checkbox]').all()) await box.check()
  await button('Add 3 songs').click()
  await expect(page.locator('.song')).toHaveCount(3)
  const titles = page.locator('.song .track-info')
  const before = await titles.allTextContents()
  await page.locator('.grip').first().focus()
  // Wait for dnd-kit to measure droppable positions and bind keyboard events.
  await page.keyboard.press('Space', { delay: 80 })
  await expect(page.getByText('Over position 1 of 3')).toBeAttached()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText('Over position 2 of 3')).toBeAttached()
  await page.keyboard.press('Space')
  await expect(titles.first()).toHaveText(before[1])
  await button('Settings').click()
  const download = page.waitForEvent('download')
  await button('Export metadata').click()
  const path = await (await download).path()
  const backup = JSON.parse(readFileSync(path, 'utf-8'))
  expect(backup.tracks).toHaveLength(3)
  expect(backup.playlists[0].name).toBe('My mix')
  await button('Close dialog').click()
  await footer.getByLabel('Pause').click()
  // Also block service-worker network requests on Chromium versions where
  // offline emulation only disconnects the page target.
  await context.route('**/*', (route) => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await page.reload()
  await expect(titles.first()).toHaveText(before[1])
  await button('Play').click()
  await expect(footer.getByLabel('Pause')).toBeVisible()
  await expect
    .poll(() => footer.locator('input[aria-label=Seek]').inputValue().then(Number))
    .toBeGreaterThan(0)
  await expect(page.locator('.song img')).toBeVisible()
  await page.goto('/unknown-offline')
  await expect(page.getByText("This page isn't available offline.")).toBeVisible()
  expect(errors).toEqual([])
})
test('restore missing audio and reconnect on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/songs')
  await page.getByLabel('Settings').click()
  const id = await page.evaluate(
    async (bytes) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))),
        (v) => v.toString(16).padStart(2, '0'),
      ).join(''),
    Array.from(first.buffer),
  )
  const backup = {
    format: 'sonora',
    version: 1,
    tracks: [
      {
        id,
        title: 'First',
        artist: 'Test Artist',
        album: 'Test Album',
        duration: 15,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    playlists: [],
  }
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByText(/Relink original/)).toBeVisible()
  await page.locator('a[href="/upload"]').click()
  await page.locator('input[type=file]').setInputFiles(first)
  await expect(page.getByText('Imported', { exact: true })).toBeVisible()
  await page.locator('nav').getByText('All Songs').click()
  await expect(page.getByText(/Relink original/)).toHaveCount(0)
  await page.getByText('Play all').click()
  await expect(page.locator('footer').getByLabel('Pause')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('search, queue edits, transport and playlist management', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/upload')
  await page.locator('input[type=file]').setInputFiles([first, second, third])
  await expect(page.getByText('Imported', { exact: true })).toHaveCount(3)
  await page.locator('nav').getByText('All Songs').click()
  await page.getByRole('textbox').fill('Second')
  await expect(page.locator('.song')).toHaveCount(1)
  await button('Clear search').click()
  await page.getByLabel('Sort songs').selectOption('Title')
  await button('Play all').click()
  const footer = page.locator('footer')
  await expect(footer.getByLabel('Pause')).toBeVisible()
  await button('Queue').click()
  const drawer = page.locator('#queue')
  await drawer.locator('.grip').first().focus()
  await page.keyboard.press('Space', { delay: 80 })
  await expect(page.getByText('Over position 1 of 2')).toBeAttached()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText('Over position 2 of 2')).toBeAttached()
  await page.keyboard.press('Space')
  await expect(drawer.locator('.song-main').first()).toContainText('Third')
  await button('Remove Second').click()
  await button('Collapse queue').click()
  await button('Options for Second').click()
  await button('Play next').click()
  await button('Next').click()
  await expect(footer).toContainText('Second')
  await footer.getByLabel('Like Second').click()
  await expect(footer.getByLabel('Like Second')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.song.current .like')).toHaveAttribute('aria-pressed', 'true')
  await button('Repeat: off').click()
  await button('Shuffle queue').click()
  await footer.getByLabel('Seek').press('ArrowRight')
  await button('Pause').click()
  await page.reload()
  await expect(footer).toContainText('Second')
  await expect(button('Repeat: all')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('Shuffle queue')).toHaveAttribute('aria-pressed', 'true')
  await button('Queue').click()
  await button('Clear queue').click()
  await expect(footer).toContainText('Nothing playing')
  await button('Collapse queue').click()
  await button('Options for First').click()
  await button('Add to playlist').click()
  await page.locator('dialog').getByText('New playlist').click()
  await page.getByLabel('Playlist name').fill('One')
  await page.locator('dialog').getByText('Create playlist').click()
  await page.locator('.playlist-link').getByText('One').click()
  await button('Rename playlist').click()
  await page.getByLabel('Playlist name').fill('Renamed')
  await button('Save changes').click()
  await expect(page.getByRole('heading', { name: 'Renamed' })).toBeVisible()
  await button('Options for First').click()
  await button('Remove from playlist').click()
  await expect(page.locator('.song')).toHaveCount(0)
  await button('Delete playlist').click()
  await page.locator('dialog button.danger').click()
  await expect(page.getByText('No playlists yet')).toBeVisible()
})

test('offline import, filename fallback, invalid audio and automatic advance', async ({
  page,
  context,
}) => {
  await page.goto('/upload')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await context.route('**/*', (route) => route.abort('internetdisconnected'))
  await context.setOffline(true)
  // Remove all ID3 data to exercise the fallback and use a short first track.
  const plain = {
    name: 'Test Band - A sample.mp3',
    mimeType: 'audio/mpeg',
    buffer: first.buffer.subarray(-417 * 48),
  }
  const broken = { ...plain, name: 'broken.mp3', buffer: Buffer.from('invalid audio') }
  await page.locator('input[type=file]').setInputFiles([plain, broken, second])
  await expect(page.getByText('Imported', { exact: true })).toHaveCount(2)
  await expect(page.getByText(/Cannot read MP3/)).toBeVisible()
  await page.locator('nav').getByText('All Songs').click()
  await expect(page.getByText('Test Band')).toBeVisible()
  await page.getByLabel('Sort songs').selectOption('Title')
  await page.getByText('Play all').click()
  await expect(page.locator('footer')).toContainText('A sample')
  await expect(page.locator('footer')).toContainText('Second')
  await expect(page.locator('footer').getByLabel('Pause')).toBeVisible()
})
