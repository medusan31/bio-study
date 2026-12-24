// Google Analytics. It counts visits on the live site only, so testing on a computer isn't counted.
const ID = 'G-X9TQX1XGK9', HOST = 'medusan31.github.io'
const on = location.hostname === HOST && !navigator.webdriver
let last = null

function gtag() { window.dataLayer.push(arguments) }

if (on) {
  window.dataLayer = window.dataLayer || []
  // Students use this site, so nothing is shared for ads.
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  gtag('js', new Date())
  // Pages change without reloading, so each one is counted below instead of automatically.
  gtag('config', ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false })
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID
  document.head.append(s)
}

/** Counts a page. Review and student pages leave out the part of the address that identifies them. */
export function countPage(view, title) {
  if (!on) return
  const page = location.origin + location.pathname + (title === 'Home' ? '' : view.replace(/^(review|student)-.*/, '$1'))
  if (page === last) return
  const info = { page_location: page, page_title: title, page_referrer: last ?? document.referrer }
  last = page
  gtag('set', info)
  gtag('event', 'page_view', info)
}
