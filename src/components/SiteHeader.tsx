export function SiteHeader({ onHome }: { onHome: () => void }) {
  return <header className="home-top wrap site-header">
    <button className="identity-wordmark" type="button" onClick={onHome}>Languagochi</button>
  </header>;
}
