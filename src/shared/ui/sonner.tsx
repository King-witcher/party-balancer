import type { CSSProperties } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="dark"
    className="toaster group"
    style={
      {
        '--normal-bg': 'var(--color-ink-1)',
        '--normal-text': 'var(--color-gold-1)',
        '--normal-border': 'var(--color-gold-5)',
        '--border-radius': '0px',
        fontFamily: 'var(--font-sans)',
      } as CSSProperties
    }
    toastOptions={{
      classNames: {
        success: '[&_[data-icon]]:text-hex-2',
        error: '[&_[data-icon]]:text-side-red',
      },
    }}
    {...props}
  />
)

export { Toaster }
