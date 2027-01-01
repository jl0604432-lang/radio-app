import "./globals.css";
export const metadata = { title: "استوديو الصوت العربي" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ar" dir="rtl"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;700&display=swap" /></head><body>{children}</body></html>;
}
