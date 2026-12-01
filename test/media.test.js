import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  MediaTool,
  cacheStats,
  canonicalWav,
  classifySource,
  cuesToSrt,
  directoryBytes,
  formatBytes,
  formatTimecode,
  isCanonicalWav,
  isPrivateHost,
  mediaCacheRoot,
  mediaPaths,
  parseAss,
  parseFrameRate,
  parseProbe,
  parseSrt,
  parseSubtitle,
  parseTimecode,
  parseTimeList,
  parseVtt,
  parseYtdlpMetadata,
  planFrameTimes,
  pruneCache,
  subtitleText,
} from '../src/media.js'

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'compression-tiers-media-'))
}

function touch(path, data = 'x') {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
  return path
}

function wavBytes(seconds = 2) {
  const dataBytes = Math.round(seconds * 16_000) * 2
  const buffer = Buffer.alloc(44 + dataBytes)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataBytes, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(16_000, 24)
  buffer.writeUInt32LE(32_000, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataBytes, 40)
  return buffer
}

function le32(value) {
  const buffer = Buffer.alloc(4)
  buffer.writeUInt32LE(value, 0)
  return buffer
}

/** The layout ffmpeg writes by default: a LIST/ISFT chunk wedged in before `data`. */
function wavWithListChunk(seconds = 2) {
  const canonical = wavBytes(seconds)
  const header = canonical.subarray(0, 36)
  const data = canonical.subarray(36)
  const value = Buffer.from('Lavf63.1.100\0', 'latin1')
  const listBody = Buffer.concat([Buffer.from('INFOISFT', 'latin1'), le32(value.length), value])
  const list = Buffer.concat([Buffer.from('LIST', 'latin1'), le32(listBody.length), listBody])
  const out = Buffer.concat([header, list, list.length % 2 === 1 ? Buffer.alloc(1) : Buffer.alloc(0), data])
  out.writeUInt32LE(out.length - 8, 4)
  return out
}

function probeJson() {
  return {
    format: { duration: '6.0', size: '1234', format_name: 'mov,mp4,m4a,3gp,3g2,mj2' },
    streams: [
      { index: 0, codec_type: 'video', codec_name: 'h264', width: 640, height: 360, avg_frame_rate: '30000/1001' },
      { index: 1, codec_type: 'audio', codec_name: 'aac', sample_rate: '48000', channels: 2 },
      { index: 2, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'zh' } },
    ],
  }
}

function fakeRun(overrides = {}) {
  return async (command, args) => {
    if (overrides[command]) return overrides[command](args)
    if (/ffprobe/i.test(String(command))) {
      return { code: 0, stdout: JSON.stringify(probeJson()), stderr: '' }
    }
    if (/ffmpeg/i.test(String(command))) {
      const target = args[args.length - 1]
      if (typeof target === 'string' && target.endsWith('.wav')) writeFileSync(target, wavBytes())
      else if (typeof target === 'string' && target.endsWith('.srt')) writeFileSync(target, '1\n00:00:00,500 --> 00:00:02,000\nEmbedded line\n')
      else if (typeof target === 'string') writeFileSync(target, Buffer.from('jpeg-bytes'))
      return { code: 0, stdout: '', stderr: '' }
    }
    return { code: 1, stdout: '', stderr: `unexpected command: ${command}` }
  }
}

function fakeSpeech() {
  return {
    snapshot: () => ({
      providers: [{
        id: 'sensevoice-local',
        name: 'SenseVoice',
        location: 'host-local',
        languages: ['auto', 'zh', 'en'],
        preparation: { phase: 'ready' },
      }],
      selection: { providerId: 'sensevoice-local', language: 'auto' },
    }),
    resolve: (request) => ({ provider: { info: { id: 'sensevoice-local' } }, audio: request.audio, language: request.language }),
    transcribe: async () => ({ text: 'hello world', audioSeconds: 2, inferenceSeconds: 0.1 }),
  }
}

function newMedia(home, options = {}) {
  return new MediaTool({
    home,
    toolsRoot: () => join(home, 'tools'),
    cwdFor: () => home,
    saveImage: async (item) => ({ attachmentId: `a-${item.name}`, bytes: item.data.length }),
    speech: () => null,
    ffmpeg: { path: 'ffmpeg.exe', managed: true },
    ffprobe: { path: 'ffprobe.exe', managed: true },
    ytdlp: () => null,
    run: fakeRun(),
    platform: 'linux',
    envPath: '',
    ...options,
  })
}

test('byte and time formatting stay readable and non-negative', () => {
  assert.equal(formatBytes(0), '0 B')
  assert.equal(formatBytes(1024), '1 KB')
  assert.equal(formatBytes(10 * 1024 * 1024), '10 MB')
  assert.equal(formatBytes(-1), '0 B')
  assert.equal(formatTimecode(3723.4), '01:02:03.400')
  assert.equal(formatTimecode(-1), '00:00:00.000')
  assert.equal(formatTimecode(0), '00:00:00.000')
})

test('timecode parsing accepts seconds and both colon forms', () => {
  assert.equal(parseTimecode(3.5), 3.5)
  assert.equal(parseTimecode('3.5'), 3.5)
  assert.equal(parseTimecode('02:03.400'), 123.4)
  assert.equal(parseTimecode('01:02:03.400'), 3723.4)
  assert.equal(parseTimecode('-1'), null)
  assert.equal(parseTimecode('abc'), null)
  assert.equal(parseTimecode(''), null)
  assert.deepEqual(parseTimeList('5, 1, 2.5, 5'), [5, 1, 2.5])
  assert.throws(() => parseTimeList('1, nope'), /invalid timecode/)
})

test('frame planning covers exact times, fps, count, caps and warnings', () => {
  assert.deepEqual(planFrameTimes({ at: '5,1,2.5', duration: 10 }).times, [1, 2.5, 5])
  assert.deepEqual(planFrameTimes({ start: 2, end: 6, fps: 2, duration: 6 }).times, [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5])
  assert.deepEqual(planFrameTimes({ start: 0, end: 6, count: 4, duration: 6 }).times, [0, 2, 4, 6])
  assert.deepEqual(planFrameTimes({ start: 1, end: 1, duration: 6 }).times, [1])
  assert.deepEqual(planFrameTimes({ start: 0.6, end: 1, fps: 1, duration: 6 }).times, [0.6])
  const capped = planFrameTimes({ at: '1,2,3', maxFrames: 2, duration: 10 })
  assert.equal(capped.times.length, 2)
  assert.equal(capped.truncated, true)
  assert.ok(capped.warnings.length > 0)
  const clamped = planFrameTimes({ at: '20', duration: 10 })
  assert.deepEqual(clamped.times, [10])
  assert.ok(clamped.warnings.some((line) => /clamped/.test(line)))
  assert.throws(() => planFrameTimes({ start: 5, end: 2, duration: 10 }), /end must be greater/)
})

test('frame rate parsing handles rationals and garbage', () => {
  assert.equal(parseFrameRate('30000/1001'), 30000 / 1001)
  assert.equal(parseFrameRate('25'), 25)
  assert.equal(parseFrameRate('0/0'), null)
  assert.equal(parseFrameRate('x'), null)
})

test('ffprobe summaries pick the first video/audio and every subtitle', () => {
  const probe = parseProbe(probeJson())
  assert.equal(probe.duration, 6)
  assert.equal(probe.video.codecName, 'h264')
  assert.equal(probe.video.width, 640)
  assert.equal(Math.round(probe.video.fps * 1000) / 1000, Math.round((30000 / 1001) * 1000) / 1000)
  assert.equal(probe.audio.channels, 2)
  assert.equal(probe.subtitles.length, 1)
  assert.equal(probe.subtitles[0].language, 'zh')
  assert.equal(probe.gif, false)
})

test('yt-dlp metadata separates manual and automatic subtitle tracks', () => {
  const summary = parseYtdlpMetadata({
    id: 'abc',
    title: 'A title',
    duration: '12.5',
    uploader: 'someone',
    extractor_key: 'BiliBili',
    is_live: false,
    subtitles: { 'zh-Hans': [{ ext: 'srt', name: '中文' }] },
    automatic_captions: { en: [{ ext: 'vtt', name: 'English (auto)' }] },
    formats: [{}, {}],
  })
  assert.equal(summary.title, 'A title')
  assert.equal(summary.duration, 12.5)
  assert.equal(summary.trackCount, 2)
  assert.deepEqual(summary.tracks.map((track) => track.auto), [false, true])
  assert.equal(summary.isLive, false)
  assert.equal(parseYtdlpMetadata({ is_live: true }).isLive, true)
})

test('source classification refuses schemes, credentials and private hosts', () => {
  assert.equal(classifySource('https://www.bilibili.com/video/BV1').kind, 'url')
  assert.equal(classifySource('/tmp/a.mp4', '/tmp').kind, 'local')
  assert.throws(() => classifySource('ftp://example.com/a'), /only local paths/)
  assert.throws(() => classifySource('file:///C:/a.mp4'), /only local paths/)
  assert.throws(() => classifySource('https://user:pass@example.com/a'), /credentials/)
  assert.throws(() => classifySource('http://127.0.0.1/a'), /private network/)
  assert.throws(() => classifySource('http://192.168.1.2/a'), /private network/)
  assert.equal(isPrivateHost('example.com'), false)
  assert.equal(isPrivateHost('localhost'), true)
  assert.equal(isPrivateHost('10.1.2.3'), true)
  assert.equal(isPrivateHost('::1'), true)
  if (process.platform === 'win32') {
    assert.equal(classifySource('C:\\videos\\a.mp4', 'C:\\work').kind, 'local')
  }
})

test('SRT, VTT and ASS parse into cues and round-trip through SRT', () => {
  const srt = '1\n00:00:01,000 --> 00:00:03,000\nHello <b>world</b>\n\n2\n00:00:04,000 --> 00:00:05,000\nSecond\n'
  const cues = parseSrt(srt)
  assert.equal(cues.length, 2)
  assert.equal(cues[0].text, 'Hello world')
  assert.equal(cues[0].start, 1)
  assert.equal(cues[1].end, 5)
  assert.match(cuesToSrt(cues), /00:00:01,000 --> 00:00:03,000/)
  const vtt = 'WEBVTT\n\n00:01.000 --> 00:03.000\nHi there\n'
  assert.equal(parseVtt(vtt)[0].text, 'Hi there')
  const ass = [
    '[Script Info]',
    'Title: test',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,Hello, with a comma',
  ].join('\n')
  const assCues = parseAss(ass)
  assert.equal(assCues.length, 1)
  assert.equal(assCues[0].text, 'Hello, with a comma')
  assert.equal(parseSubtitle(vtt).length, 1)
  assert.match(subtitleText(cues), /^\[00:00:01\.000\] Hello world/)
})

test('cache stats and pruning only touch media entries', () => {
  const home = tempDir()
  try {
    const oldDir = mediaPaths(home, 'old').dir
    const newDir = mediaPaths(home, 'new').dir
    touch(join(oldDir, 'meta.json'), JSON.stringify({ lastAccessAt: 1_000 }))
    touch(join(oldDir, 'payload.bin'), Buffer.alloc(100))
    touch(join(newDir, 'meta.json'), JSON.stringify({ lastAccessAt: 9_000 }))
    touch(join(newDir, 'payload.bin'), Buffer.alloc(50))
    assert.equal(directoryBytes(oldDir), 100 + readFileSync(join(oldDir, 'meta.json')).length)
    const stats = cacheStats(home, { now: 10_000 })
    assert.equal(stats.entries, 2)
    assert.ok(stats.bytes > 0)
    const pruned = pruneCache(home, { olderThanDays: 1, now: 100_000_000 })
    assert.equal(pruned.removed, 2)
    assert.ok(pruned.freed > 0)
    assert.equal(cacheStats(home).entries, 0)
    assert.ok(mediaCacheRoot(home).startsWith(home))
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('pruning protects active cache keys and the newest entry', () => {
  const home = tempDir()
  try {
    for (const [key, at, size] of [['a', 1000, 100], ['b', 2000, 100]]) {
      touch(join(mediaPaths(home, key).dir, 'meta.json'), JSON.stringify({ lastAccessAt: at }))
      touch(join(mediaPaths(home, key).dir, 'payload.bin'), Buffer.alloc(size))
    }
    const result = pruneCache(home, { maxBytes: 1, protect: ['a'], now: 5000 })
    assert.equal(result.removed, 1)
    assert.ok(readFileSync(join(mediaPaths(home, 'a').dir, 'payload.bin')).length > 0)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('probe and frames return bounded text plus image attachments', async () => {
  const home = tempDir()
  try {
    const source = touch(join(home, 'clip.mp4'), 'video')
    const media = newMedia(home)
    const probe = await media.runAction({ action: 'probe', source }, null)
    assert.equal(probe.ok, true)
    assert.match(probe.text, /video: h264 640x360/)
    assert.match(probe.text, /subtitles: zh/)
    const frames = await media.runAction({ action: 'frames', source, at: '1,3', width: 640 }, null)
    assert.equal(frames.ok, true)
    assert.equal(frames.frames.length, 2)
    assert.equal(frames.frames[0].time, 1)
    assert.equal(frames.images.length, 2)
    assert.ok(readFileSync(frames.frames[0].path).length > 0)
    assert.match(frames.text, /images attached: 2/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a local subtitle file reads directly; an embedded track extracts', async () => {
  const home = tempDir()
  try {
    const subtitle = touch(join(home, 'a.srt'), '1\n00:00:01,000 --> 00:00:02,000\nHello\n')
    const media = newMedia(home)
    const read = await media.runAction({ action: 'subtitles', source: subtitle }, null)
    assert.equal(read.ok, true)
    assert.match(read.text, /Hello/)
    const video = touch(join(home, 'clip.mp4'), 'video')
    const list = await media.runAction({ action: 'subtitles', source: video, mode: 'list' }, null)
    assert.equal(list.tracks.length, 1)
    const extracted = await media.runAction({ action: 'subtitles', source: video, mode: 'extract' }, null)
    assert.equal(extracted.ok, true)
    assert.match(extracted.text, /Embedded line/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('a canonical WAV passes through and a foreign LIST chunk is rewritten', () => {
  const canonical = wavBytes()
  assert.equal(isCanonicalWav(canonical), true)
  assert.equal(canonicalWav(canonical), canonical)

  const foreign = wavWithListChunk()
  assert.equal(isCanonicalWav(foreign), false)
  assert.equal(foreign.toString('ascii', 36, 40), 'LIST')
  const rewritten = canonicalWav(foreign)
  assert.equal(isCanonicalWav(rewritten), true)
  assert.equal(rewritten.toString('ascii', 36, 40), 'data')
  assert.equal(rewritten.length, canonical.length)
  assert.deepEqual(rewritten.subarray(44), canonical.subarray(44))
  assert.equal(rewritten.readUInt32LE(4), rewritten.length - 8)
  assert.equal(rewritten.readUInt32LE(40), rewritten.length - 44)

  assert.throws(() => canonicalWav(Buffer.from('not a wav file at all')), /RIFF\/WAVE/)
  const stereo = wavBytes()
  stereo.writeUInt16LE(2, 22)
  assert.throws(() => canonicalWav(stereo), /16 kHz mono PCM16/)
})

test('speech input is rewritten to the canonical header before it reaches the service', async () => {
  const home = tempDir()
  try {
    const source = touch(join(home, 'clip.mp4'), 'video')
    const seen = []
    const service = fakeSpeech()
    service.resolve = (request) => {
      seen.push(request.audio)
      return { provider: { info: { id: 'sensevoice-local' } }, audio: request.audio, language: request.language }
    }
    const run = async (command, args) => {
      if (/ffprobe/i.test(String(command))) return { code: 0, stdout: JSON.stringify(probeJson()), stderr: '' }
      const target = args[args.length - 1]
      if (typeof target === 'string' && target.endsWith('.wav')) writeFileSync(target, wavWithListChunk())
      return { code: 0, stdout: '', stderr: '' }
    }
    const media = newMedia(home, { speech: () => service, run })
    const transcript = await media.runAction({ action: 'transcribe', source, maxMinutes: 1 }, null)
    assert.equal(transcript.ok, true)
    assert.ok(seen.length > 0)
    for (const audio of seen) assert.equal(isCanonicalWav(audio), true)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('wav extraction asks ffmpeg for a bitexact canonical container', async () => {
  const home = tempDir()
  try {
    const source = touch(join(home, 'clip.mp4'), 'video')
    const calls = []
    const run = async (command, args) => {
      calls.push(args)
      if (/ffprobe/i.test(String(command))) return { code: 0, stdout: JSON.stringify(probeJson()), stderr: '' }
      const target = args[args.length - 1]
      if (typeof target === 'string' && target.endsWith('.wav')) writeFileSync(target, wavBytes())
      return { code: 0, stdout: '', stderr: '' }
    }
    const media = newMedia(home, { run })
    await media.runAction({ action: 'audio', source, start: 0, end: 2, format: 'wav' }, null)
    const wav = calls.find((args) => String(args[args.length - 1]).endsWith('.wav'))
    assert.ok(wav)
    const joined = wav.join(' ')
    assert.match(joined, /-fflags \+bitexact/)
    assert.match(joined, /-flags:a \+bitexact/)
    assert.match(joined, /-map_metadata -1/)
    assert.match(joined, /-ar 16000/)
    assert.match(joined, /-ac 1/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('audio extraction and speech transcription use the injected speech service', async () => {
  const home = tempDir()
  try {
    const source = touch(join(home, 'clip.mp4'), 'video')
    const media = newMedia(home, { speech: () => fakeSpeech() })
    const audio = await media.runAction({ action: 'audio', source, start: 1, end: 3 }, null)
    assert.equal(audio.ok, true)
    assert.equal(audio.seconds, 2)
    const transcript = await media.runAction({ action: 'transcribe', source, maxMinutes: 1 }, null)
    assert.equal(transcript.ok, true)
    assert.match(transcript.text, /hello world/)
    assert.match(transcript.text, /coarse/)
    assert.ok(transcript.path)
    assert.ok(transcript.srtPath)
    assert.match(readFileSync(transcript.srtPath, 'utf8'), /Embedded|hello world/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('transcription explains the missing speech provider instead of crashing', async () => {
  const home = tempDir()
  try {
    const source = touch(join(home, 'clip.mp4'), 'video')
    const media = newMedia(home)
    const result = await media.runAction({ action: 'transcribe', source }, null)
    assert.equal(result.ok, false)
    assert.equal(result.reason, 'speech-unavailable')
    assert.match(result.text, /voice-input bundle/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('download arguments pin the managed ffmpeg and cap the range', async () => {
  const home = tempDir()
  try {
    const media = new MediaTool({
      home,
      toolsRoot: () => join(home, 'tools'),
      saveImage: async () => null,
      speech: () => null,
      ffmpeg: { path: 'D:\\Components\\ffmpeg\\bin\\ffmpeg.exe', managed: true },
      ffprobe: { path: 'ffprobe.exe', managed: true },
      ytdlp: { path: 'yt-dlp.exe', managed: false },
      run: fakeRun(),
      platform: 'linux',
      envPath: '',
    })
    const entry = { kind: 'url', url: 'https://example.com/v', display: 'https://example.com/v', paths: { dir: home }, meta: {} }
    const spec = await media.downloadArgs(entry, { probe: { duration: 60 }, direct: false }, { height: 480, maxMinutes: 5 })
    assert.equal(spec.mode, 'ytdlp')
    assert.ok(spec.args.includes('--ffmpeg-location'))
    assert.ok(spec.args.includes('bv*[height<=480]+ba/b[height<=480]/b'))
    await assert.rejects(
      () => media.downloadArgs(entry, { probe: { duration: 3600 }, direct: false }, { maxMinutes: 5 }),
      /download cap/,
    )
    const live = { ...entry, meta: { isLive: true } }
    await assert.rejects(() => media.downloadArgs(live, { probe: { duration: 10 }, direct: false }, {}), /live streams/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('status names the tools, the speech service and the cache', async () => {
  const home = tempDir()
  try {
    const media = newMedia(home)
    const status = await media.runAction({ action: 'status' }, null)
    assert.equal(status.ok, true)
    assert.match(status.text, /ffmpeg: ffmpeg\.exe/)
    assert.match(status.text, /yt-dlp:/)
    assert.match(status.text, /speech: unavailable/)
    assert.match(status.text, /cache: 0 entries/)
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
})

test('the host registers the media tool and its prompt block', () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const entry = readFileSync(join(root, 'index.js'), 'utf8')
  assert.match(entry, /name: 'media',/)
  assert.match(entry, /new MediaTool\(\{/)
  assert.match(entry, /mediaPromptBlock\(\)/)
  assert.match(entry, /'compression-tiers: media tool'/)
  assert.match(entry, /ytdlpDownloadRunning/)
  assert.match(entry, /stopYtdlpDownload/)
})

