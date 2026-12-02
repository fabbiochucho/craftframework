import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppProvider } from '../lib/context'
import { I18nProvider } from '../lib/i18n'
import { IdentityBridge } from '../components/IdentityBridge'
import { OfflineBanner } from '../components/OfflineBanner'
import { AutoTranslate } from '../components/AutoTranslate'
import { SupportBot } from '../components/SupportBot'
import { ConsentBanner } from '../components/ConsentBanner'
import { AnalyticsController } from '../components/AnalyticsController'
import { MonitoringController } from '../components/MonitoringController'
import { RootErrorBoundary } from '../components/RootErrorBoundary'
import '../styles.css'
// Self-hosted fonts: loading them from fonts.googleapis.com sends every
// visitor's IP to Google before consent, which German (Munich, 2022) and other
// EU courts have held violates GDPR — a real exposure given CRAFT's EU-facing
// disclosures (CSRD, DORA) users.
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import '@fontsource/playfair-display/500.css'
import '@fontsource/playfair-display/600.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/playfair-display/800.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'

const queryClient = new QueryClient()

export const Route = createRootRoute({
  head: ({ matches }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#022c22' },
      { title: 'CRAFT: Capacity Readiness & Fiduciary Assurance Toolkit | DiBadili Institute' },
      {
        name: 'description',
        content: 'The Global Standard for Institutional Readiness - secure capacity, fiduciary assurance and Trust Delta verification from the DiBadili Institute.',
      },
      // Open Graph (LinkedIn / Facebook)
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'CRAFT · DiBadili Institute' },
      { property: 'og:title', content: 'CRAFT - The Global Standard for Institutional Readiness' },
      {
        property: 'og:description',
        content: 'Capacity Readiness & Fiduciary Assurance Toolkit. Secure, multi-tenant institutional readiness and Trust Delta verification.',
      },
      { property: 'og:url', content: pageUrl(matches) },
      { property: 'og:image', content: 'https://craftframework.becomechange.institute/og-image.png' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      // Twitter / X
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'CRAFT - The Global Standard for Institutional Readiness' },
      {
        name: 'twitter:description',
        content: 'Capacity Readiness & Fiduciary Assurance Toolkit from the DiBadili Institute.',
      },
      { name: 'twitter:image', content: 'https://craftframework.becomechange.institute/og-image.png' },
    ],
    links: [
      { rel: 'canonical', href: pageUrl(matches) },
      { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
      { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16.png' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.json' },
    ],
  }),
  component: RootApp,
  shellComponent: RootDocument,
})

function RootApp() {
  return (
    <RootErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <I18nProvider>
            {/* First in the document so the banner is the first Tab stop; it is positioned fixed at the bottom. */}
            <ConsentBanner />
            <IdentityBridge>
              <Outlet />
            </IdentityBridge>
            <OfflineBanner />
            <AnalyticsController />
            <MonitoringController />
            <AutoTranslate />
            <SupportBot />
          </I18nProvider>
        </AppProvider>
      </QueryClientProvider>
    </RootErrorBoundary>
  )
}

// The address of the page being shown, so each page is its own canonical URL (not the home page's).
function pageUrl(matches: readonly { pathname: string }[]): string {
  const path = matches[matches.length - 1]?.pathname ?? '/'
  return `https://craftframework.becomechange.institute${path === '/' ? '/' : path.replace(/\/$/, '')}`
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-emerald-900 focus:shadow">Skip to content</a>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
