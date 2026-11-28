import type { Metadata } from 'next';
import './globals.css';
import './navigation.css';
import './shell.css';
import './air-card.css';
import './impact-card.css';
import './action-card.css';
import './assistant-card.css';
import './community.css';
import './approach.css';
import './forms.css';
import './routine.css';
import './comparison.css';
import './city-picker.css';
import './chat.css';

export const metadata: Metadata = {
  title: 'BreathPrint — A little cleaner, every day',
  description:
    'A practical, transparent clean-air companion for families and communities. Plan your day through winter smog, understand your choices, and take small sustainable steps.',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
