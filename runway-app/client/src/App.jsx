import { useEffect, useState } from 'react';
import { BagProvider, useBag } from './bag.jsx';
import { Runway } from './Runway.jsx';
import { BagIcon } from './icons.jsx';
import { Link, useLocation } from './router.jsx';
import { Shop, Collections, Blog, About, Contact, NotFound } from './pages.jsx';

const LOGO = 'https://reel-ref-try-the-look.vercel.app/assets/nike-logo.svg';

const NAV = [
  ['/shop', 'Shop'],
  ['/collections', 'Collections'],
  ['/blog', 'Blog'],
  ['/about', 'About us'],
  ['/contact', 'Contact us'],
];
const PAGES = { '/shop': Shop, '/collections': Collections, '/blog': Blog, '/about': About, '/contact': Contact };
const TITLES = { '/': 'Try the Look — Runway', '/shop': 'Shop', '/collections': 'Collections', '/blog': 'Blog', '/about': 'About us', '/contact': 'Contact us' };

function Header({ path }) {
  const { bag, show } = useBag();
  return (
    <header className="site-header shopify-section-group-header-group">
      <Link to="/" className="brand" aria-label="Runway home"><img src={LOGO} width="68" height="24" alt="Nike" /></Link>
      <nav aria-label="Main navigation">
        {NAV.map(([to, label]) => <Link key={to} to={to} aria-current={path === to ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <button type="button" id="open-bag" aria-label="Open styling bag" onClick={show}><BagIcon /><span data-cart-count>{bag.count}</span></button>
    </header>
  );
}

export default function App() {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const { path, search } = useLocation();
  useEffect(() => {
    fetch('/api/catalog')
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setCatalog)
      .catch(() => setError('The product list could not load.'));
  }, []);
  useEffect(() => { document.title = path === '/' ? TITLES['/'] : `${TITLES[path] || 'Page not found'} — Runway`; }, [path]);

  const Page = PAGES[path];
  let body;
  if (!catalog) body = <p className="rw__boot" role="status">{error}</p>;
  else if (path === '/') {
    const look = Number(new URLSearchParams(search).get('look'));
    body = <Runway key={search} catalog={catalog} initialLook={look >= 1 && look <= catalog.looks.length ? look - 1 : 0} />;
  } else body = Page ? <Page catalog={catalog} /> : <NotFound />;

  return (
    <BagProvider>
      <Header path={path} />
      <main>{body}</main>
    </BagProvider>
  );
}
