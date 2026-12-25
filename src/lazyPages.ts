import { lazyPage } from './lib/lazyPage'

// よく開かれるページ（トップ・作品・スレッド）は最初のJSに含め、それ以外は開いたときに読み込む
export const AddWorkPage = lazyPage(() => import('./pages/AddWorkPage'))
export const DecoyAdminPage = lazyPage(() => import('./pages/DecoyAdminPage'))
export const AuthPage = lazyPage(() => import('./pages/AuthPage'))
export const MyPage = lazyPage(() => import('./pages/MyPage'))
export const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'))
export const FinalesPage = lazyPage(() => import('./pages/FinalesPage'))
export const SequelsPage = lazyPage(() => import('./pages/SequelsPage'))
export const ContactPage = lazyPage(() => import('./pages/ContactPage'))
export const StaticPage = lazyPage(() => import('./pages/StaticPage'))
export const TagsPage = lazyPage(() => import('./pages/TagsPage'))
export const RankingPage = lazyPage(() => import('./pages/RankingPage'))
export const SupporterPage = lazyPage(() => import('./pages/SupporterPage'))
export const LoungePage = lazyPage(() => import('./pages/LoungePage'))
export const PersonPage = lazyPage(() => import('./pages/PersonPage'))
export const PeopleIndexPage = lazyPage(() => import('./pages/PeopleIndexPage'))
export const WatchPartyPage = lazyPage(() => import('./pages/WatchPartyPage'))

const LAZY_ROUTES: [RegExp, () => Promise<unknown>][] = [
  [/^\/works\/new\/?$/, AddWorkPage.preload],
  [/^\/admin\/?$/, DecoyAdminPage.preload],
  [/^\/(register|login)\/?$/, AuthPage.preload],
  [/^\/mypage\/?$/, MyPage.preload],
  [/^\/notifications\/?$/, NotificationsPage.preload],
  [/^\/finales\/?$/, FinalesPage.preload],
  [/^\/sequels\/?$/, SequelsPage.preload],
  [/^\/contact\/?$/, ContactPage.preload],
  [/^\/(about|help|faq|terms|privacy|copyright|tokushoho|guidelines|news)\/?$/, StaticPage.preload],
  [/^\/tags\/?$/, TagsPage.preload],
  [/^\/ranking(\/|$)/, RankingPage.preload],
  [/^\/supporter\/?$/, SupporterPage.preload],
  [/^\/(voice-actors|studios)\/[^/]+\/?$/, PersonPage.preload],
  [/^\/(voice-actors|studios)\/?$/, PeopleIndexPage.preload],
  [/^\/lounge\/?$/, LoungePage.preload],
  [/^\/anime-party\/?$/, WatchPartyPage.preload],
]

/** 最初に開かれたページが遅延読み込みのページなら、描画前に読み込んでおく */
export function preloadRoute(pathname: string): Promise<unknown> {
  const hit = LAZY_ROUTES.find(([re]) => re.test(pathname))
  return hit ? hit[1]().catch(() => null) : Promise.resolve(null)
}
