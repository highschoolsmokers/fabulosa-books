import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'Fabulosa Books calendar',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <a href="/">Fabulosa Books calendar</a>
          <nav>
            <a href="/request">Request time off</a>
            <a href="/manager">Manager</a>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  )
}
