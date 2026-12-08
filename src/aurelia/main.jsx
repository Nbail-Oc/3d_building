import { lazy, StrictMode, Suspense, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/hero.css';
import './styles/animations.css';
import App from './App.jsx';

const NeighbourhoodPreview = lazy(() =>
  import('./neighbourhood/NeighbourhoodPreview.jsx')
);

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}

function RootRouter() {
  const [pathname, setPathname] = useState(() =>
    normalizePath(window.location.pathname)
  );

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleReturnHome = useCallback(() => {
    window.history.pushState({}, '', '/');
    setPathname('/');
  }, []);

  if (pathname === '/neighbourhood-preview') {
    return (
      <Suspense
        fallback={
          <div
            style={{
              width: '100%',
              height: '100dvh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#131917',
              color: '#e6c17c',
              fontFamily: 'Manrope, sans-serif',
              fontSize: '0.75rem',
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
            }}
          >
            Loading Neighbourhood Explorer
          </div>
        }
      >
        <NeighbourhoodPreview onReturnHome={handleReturnHome} />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>
);
