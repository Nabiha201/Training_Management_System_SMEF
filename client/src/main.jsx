import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/700.css';
import './style.css';
import { Programs, Apply, Status } from './Public.jsx';
import Admin from './Admin.jsx';
import { api } from './api.js';
import { Brand, defaultBrand } from './brand.js';

function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [menu, setMenu] = useState(false);
  const [brand, setBrand] = useState(defaultBrand);
  useEffect(() => {
    api('/config').then((b) => { setBrand(b); document.title = `Training Programs | ${b.siteName}`; }).catch(() => {});
  }, []);
  useEffect(() => {
    const change = () => { setHash(window.location.hash); setMenu(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const [, page, id] = hash.split('/');
  return (
    <Brand.Provider value={brand}>
      <nav className="navbar navbar-expand-lg navbar-dark site-nav d-print-none">
        <div className="container">
          <a className="navbar-brand" href="#/">{brand.siteName}</a>
          <button className="navbar-toggler" type="button" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <span className="navbar-toggler-icon" />
          </button>
          <div className={`collapse navbar-collapse${menu ? ' show' : ''}`}>
            <ul className="navbar-nav ms-auto">
              <li className="nav-item"><a className="nav-link" href="#/">Trainings</a></li>
              <li className="nav-item"><a className="nav-link" href="#/status">Check application status</a></li>
            </ul>
          </div>
        </div>
      </nav>
      <main className="container py-4">
        {page === 'apply' ? <Apply key={id} id={id} /> : page === 'status' ? <Status /> : page === 'admin' ? <Admin /> : <Programs />}
      </main>
      <footer className="text-center text-muted small py-3 d-print-none">
        {brand.notice} · <a href="#/admin">Admin login</a>
      </footer>
    </Brand.Provider>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
