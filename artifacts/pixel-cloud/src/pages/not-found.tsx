import { useEffect } from "react";
import { Link } from "wouter";

export default function NotFound() {
  useEffect(() => {
    const title = document.title;
    document.title = "Page not found — Pixel Cloud";
    return () => { document.title = title; };
  }, []);
  return (
    <main className="pc-store pc-status">
      <span className="pc-section-kicker">Pixel Cloud / 404</span>
      <h1>Outside this orbit.</h1>
      <p>That page isn’t here. Your next favorite still could be.</p>
      <Link href="/" className="pc-primary">Back to the collection</Link>
    </main>
  );
}
