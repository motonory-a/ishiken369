// Check routing independently of gain order with actual local audio files.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin !== 'https://local.invalid') return route.abort()
      if (url.pathname === '/') return route.fulfill({
        contentType: 'text/html',
        body: '<button onclick="Snd.init()">start</button><script src="/sound.js"></script>'
      })
      if (!/^\/(sound\.js|snd\/(a|b|c|v0)\.mp3)$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: path.join(__dirname, '../../game', url.pathname) })
    })
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect
      window.edges = new Map()
      AudioNode.prototype.connect = function (...args) {
        edges.set(this, args[0])
        return connect.apply(this, args)
      }
    })
    await page.goto('https://local.invalid/')
    await page.click('button')
    await page.evaluate(() => {
      Snd.configure({ music: 50, effects: 25, speech: 75, focus: false })
      Snd.track(0)
      Snd.play('tap')
      Snd.voice('0_0')
    })
    await page.waitForFunction(() => Snd.info.playing && Snd.said === 1, null, { timeout: 10000 })
    const paths = await page.evaluate(() => {
      const channels = []
      for (const source of edges.keys()) {
        if (!(source instanceof OscillatorNode || source instanceof AudioBufferSourceNode)) continue
        const chain = []
        for (let node = edges.get(source); node instanceof GainNode; node = edges.get(node)) {
          chain.push(+node.gain.value.toFixed(3))
        }
        channels.push([source instanceof OscillatorNode ? 'effect' : source.loop ? 'music' : 'speech', ...chain.slice(-2)])
      }
      return channels.sort()
    })
    assert.deepEqual(paths, [
      ['effect', .25, .55], ['music', .31, .55], ['music', .31, .55],
      ['music', .31, .55], ['speech', .75, .55]
    ])
    console.log('Web Audio: all five paths checked')
  } finally {
    await browser.close()
  }
}
main()
