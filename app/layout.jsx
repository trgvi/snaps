import '../styles/grunnur.css';
import '../styles/snaps.css';
import { BASE } from '../lib/base';

export const metadata = {
  title: 'Snaps',
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: `${BASE}/icons/favicon-light.svg`, type: 'image/svg+xml', media: '(prefers-color-scheme: light)' },
      { url: `${BASE}/icons/favicon-dark.svg`, type: 'image/svg+xml', media: '(prefers-color-scheme: dark)' },
      { url: `${BASE}/icons/favicon-32.png`, sizes: '32x32', type: 'image/png' },
    ],
    apple: `${BASE}/icons/apple-touch-icon.png`,
  },
};
export const viewport = { themeColor: '#0a0a0a', viewportFit: 'cover' };

// Dark unless the visitor chose light with the theme dot (stored by grunnur.js).
const themeScript = `try{document.documentElement.dataset.theme=localStorage.getItem('theme')||'dark'}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }) {
  return (
    <html lang="is" data-theme="dark" data-accent="4" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="stylesheet" href="https://use.typekit.net/usb7hfj.css" />
        <script src={`${BASE}/grunnur.js`} defer />
      </head>
      <body>{children}</body>
    </html>
  );
}
