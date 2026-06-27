import type { Metadata } from "next";
import "./globals.css";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Cita — Citation Integrity",
  description:
    "Verify every case citation in an associate's brief — existence, faithfulness, interpretation, and good-law.",
};

// Applies the saved theme before paint to avoid a flash of the wrong theme.
const NO_FLASH = `(function(){try{var t=localStorage.getItem('cita-theme');if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH }} />
      </head>
      <body>
        <div className="container">
          <nav className="nav">
            <a href="/" className="brand">
              <span className="dot" />
              Cita
            </a>
            <div className="nav-links">
              <a href="/">New review</a>
              <a href="/dashboard">Dashboard</a>
              <a href="/history">History</a>
              <ThemeToggle />
            </div>
          </nav>
        </div>
        {children}
        <div className="container">
          <div className="footer">
            Cita · citation integrity for legal briefs · existence ·
            faithfulness · interpretation · relevance &amp; good-law · stronger
            authority
          </div>
        </div>
      </body>
    </html>
  );
}
