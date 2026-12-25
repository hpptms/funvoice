import { describe, expect, it } from 'vitest'
import { BUBBLE_COLORS, cleanGuestName, foldTitle, formatPosition, getService, guestNameError, hasUrl, parsePosition, parseWatchUrl } from './watchParty'

describe('parseWatchUrl', () => {
  it('公式の再生ページだけ通し、パラメータは落とす', () => {
    expect(parseWatchUrl(getService('unext'), ' https://video.unext.jp/play/SID1/ED1?x=1 ')).toBe('https://video.unext.jp/play/SID1/ED1')
    expect(parseWatchUrl(getService('prime'), 'https://www.amazon.co.jp/gp/video/detail/B0ABC')).toBe('https://www.amazon.co.jp/gp/video/detail/B0ABC')
  })
  it.each([
    '',
    'javascript:alert(1)',
    'http://video.unext.jp/play/SID1/ED1',
    'https://video.unext.jp/',
    'https://video.unext.jp.evil.example/play/SID1/ED1',
    'https://video.unext.jp@evil.example/play/SID1/ED1',
    'https://www.hulu.jp/watch/1',
  ])('拒否: %s', (u) => expect(parseWatchUrl(getService('unext'), u)).toBeNull())
  it.each([['witch-watch', true], ['watch/12345', true], ['static/legal/terms/', false], ['Signup', false], ['display/Anime', false]])('Hulu: %s', (path, ok) =>
    expect(parseWatchUrl(getService('hulu'), `https://www.hulu.jp/${path}`) !== null).toBe(ok))
  it('Amazonの動画以外の商品ページは拒否', () =>
    expect(parseWatchUrl(getService('prime'), 'https://www.amazon.co.jp/dp/B0ABC')).toBeNull())
})

it('吹き出しの色は30人分あって重ならない', () => {
  expect(new Set(BUBBLE_COLORS).size).toBe(30)
})

it('Prime Video の後ろに付く文字を落とす', () => {
  const prime = getService('prime')
  expect(parseWatchUrl(prime, 'https://www.amazon.co.jp/gp/video/detail/B0CJRFZ6JD/ref=atv?x=1')).toBe('https://www.amazon.co.jp/gp/video/detail/B0CJRFZ6JD')
  expect(parseWatchUrl(prime, 'https://www.amazon.co.jp/gp/video/storefront')).toBeNull()
})
it('作品名の表記の違いを吸収する', () => expect(foldTitle('ＳＰＹ×ＦＡＭＩＬＹ 2')).toBe(foldTitle('spy family２')))

describe('hasUrl', () => {
  it.each(['https://a.example/x', 'www.example', 'ｅｖｉｌ．ｃｏｍ 見て', 'foo.to/abc'])('URL: %s', (t) => expect(hasUrl(t)).toBe(true))
  it.each(['作画すごい！', '12:34で泣いた', 'え...まじ'])('URLではない: %s', (t) => expect(hasUrl(t)).toBe(false))
})

describe('未登録の人の名前', () => {
  it('見えない文字を落とし、使えない名前を断る', () => {
    expect(cleanGuestName(' ね\u200bこ\u202e  まる\n')).toBe('ねこ まる')
    expect(guestNameError('ねこまる')).toBe('')
    expect(guestNameError('あ'.repeat(20))).toBe('')
    expect(guestNameError('あ'.repeat(21))).not.toBe('')
    expect(guestNameError('\u200b')).not.toBe('')
    expect(guestNameError('evil.com')).not.toBe('')
    for (const n of ['運営', 'サイト管理人', 'ＡＤＭＩＮ', 'Fun Voice']) expect(guestNameError(n)).toBe('この名前は使えません')
  })
})

describe('再生位置', () => {
  it('表示と入力', () => {
    expect(formatPosition(754.9)).toBe('12:34')
    expect(formatPosition(0)).toBe('00:00')
    expect(formatPosition(3600)).toBe('60:00')
    expect(formatPosition(6059)).toBe('100:59')
    expect(parsePosition('12:34')).toBe(754)
    expect(parsePosition('1:02:03')).toBe(3723)
    expect(parsePosition('2分5秒')).toBe(125)
    expect(parsePosition(formatPosition(6059))).toBe(6059)
    expect(parsePosition('12:75')).toBeNull()
    expect(parsePosition('12分75秒')).toBeNull()
  })
})
