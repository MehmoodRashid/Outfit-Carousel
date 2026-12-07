import { useEffect, useState } from 'react';
import { BagProvider, useBag } from './bag.jsx';
import { Runway } from './Runway.jsx';
import { BagIcon } from './icons.jsx';

const LOGO = 'https://reel-ref-try-the-look.vercel.app/assets/nike-logo.svg';

function Header() {
  const { bag, show } = useBag();
  return (
    <header className="site-header shopify-section-group-header-group">
      <a href="./" className="brand" aria-label="Runway home"><img src={LOGO} width="68" height="24" alt="Nike" /></a>
      <nav aria-label="Main navigation">
        <a href="./">Home</a>
        <a href="https://nike-makknzjs.myshopify.com/pages/nike-orbit" target="_blank" rel="noopener noreferrer">Nike Orbit</a>
        <a href="https://nike-makknzjs.myshopify.com/pages/scene-rail" target="_blank" rel="noopener noreferrer">Hand Rail Pro</a>
        <a href="./" aria-current="page">Runway</a>
      </nav>
      <button type="button" id="open-bag" aria-label="Open styling bag" onClick={show}><BagIcon /><span data-cart-count>{bag.count}</span></button>
    </header>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/catalog')
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setCatalog)
      .catch(() => setError('The product list could not load.'));
  }, []);
  return (
    <BagProvider>
      <Header />
      <main>
        {catalog ? <Runway catalog={catalog} /> : <p className="rw__boot" role="status">{error}</p>}
      </main>
    </BagProvider>
  );
}
