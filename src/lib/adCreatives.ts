/**
 * アフィリエイト広告の素材。表示のたびにこの中から1つをランダムに選ぶ。
 * 広告主の許諾が下りたら、ここに1件足すだけで表示の候補に入る（pc と sp は同じ広告主のものをそろえる）。
 *
 * 素材は ASP が発行したタグ（a + img + 計測用の 1x1 img）の値をそのまま写す。
 * スクリプトを使うタグは CSP（script-src）で読めないので、画像のタグだけを載せる。
 */
export interface AdBanner {
  /** 遷移先（クリック計測付きのURL） */
  href: string
  /** バナー画像 */
  img: string
  /** 表示の計測用の 1x1 画像 */
  pixel: string
  alt: string
  /** 画像の大きさ（タグの width / height をそのまま写す） */
  width: number
  height: number
}

export interface AdCreative {
  /** 管理用の名前（表示はしない） */
  name: string
  /** PC: 画面の右下に出す（300x250 など。幅は 300 まで） */
  pc: AdBanner
  /** スマホ・タブレット: 画面の一番下に出す（320x50 など。幅は 320 まで、高さは 100 くらいまで） */
  sp: AdBanner
}

export const AD_CREATIVES: AdCreative[] = [
  {
    name: 'hulu',
    pc: {
      href: 'https://t.afi-b.com/visit.php?a=G8792C-W326811n&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/8792-1529482404-3.gif',
      pixel: 'https://t.afi-b.com/lead/G8792C/c1001812x/W326811n',
      alt: 'コナン',
      width: 300,
      height: 250,
    },
    sp: {
      href: 'https://t.afi-b.com/visit.php?a=G8792C-q298067J&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/8792-1504659486-3.gif',
      pixel: 'https://t.afi-b.com/lead/G8792C/c1001812x/q298067J',
      alt: 'hulu',
      width: 320,
      height: 50,
    },
  },
  {
    name: 'amazon-prime-video',
    pc: {
      href: 'https://t.afi-b.com/visit.php?a=915733P-N511670x&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/15733-1743029495-3.png',
      pixel: 'https://t.afi-b.com/lead/915733P/c1001812x/N511670x',
      alt: 'Amazon Prime Video',
      width: 150,
      height: 150,
    },
    sp: {
      href: 'https://t.afi-b.com/visit.php?a=915733P-M511665z&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/15733-1744058195-3.jpg',
      pixel: 'https://t.afi-b.com/lead/915733P/c1001812x/M511665z',
      alt: 'Amazon Prime Video',
      width: 150,
      height: 79,
    },
  },
  {
    name: 'u-next',
    pc: {
      href: 'https://t.afi-b.com/visit.php?a=W6892w-6232122Q&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/6892-1419359126-3.gif',
      pixel: 'https://t.afi-b.com/lead/W6892w/c1001812x/6232122Q',
      alt: 'U-NEXT',
      width: 250,
      height: 250,
    },
    sp: {
      href: 'https://t.afi-b.com/visit.php?a=W6892w-g232138b&p=c1001812x',
      img: 'https://www.afi-b.com/upload_image/6892-1422246792-3.gif',
      pixel: 'https://t.afi-b.com/lead/W6892w/c1001812x/g232138b',
      alt: 'U-NEXT',
      width: 320,
      height: 50,
    },
  },
]

export function pickCreative(): AdCreative | undefined {
  if (AD_CREATIVES.length === 0) return undefined
  return AD_CREATIVES[Math.floor(Math.random() * AD_CREATIVES.length)]
}
