import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Compass, RotateCcw } from 'lucide-react';
import NeighbourhoodScene from './NeighbourhoodScene';
import './styles/neighbourhood.css';

function detectWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Standalone Stage 3A preview shell at `/neighbourhood-preview`.
 * Minimal obsidian / champagne-gold / warm-ivory HUD keeping the 3D world central.
 */
export default function NeighbourhoodPreview({ onReturnHome }) {
  const [webglSupported] = useState(() => detectWebGLSupport());
  const [isSceneReady, setIsSceneReady] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Aurelia Residences — Neighbourhood Explorer';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const handleSceneReady = useCallback(() => {
    setIsSceneReady(true);
  }, []);

  const handleResetView = useCallback(() => {
    setResetSignal((prev) => prev + 1);
  }, []);

  const handleReturnClick = useCallback(
    (event) => {
      if (onReturnHome) {
        event.preventDefault();
        onReturnHome();
      }
    },
    [onReturnHome]
  );

  return (
    <main className="neighbourhood-shell" aria-label="Aurelia Residences 3D Neighbourhood Explorer">
      {/* Top Minimal Architectural Bar */}
      <header className="neighbourhood-hud-top">
        <div className="neighbourhood-brand">
          <div className="neighbourhood-wordmark-group">
            <span className="neighbourhood-wordmark">AURELIA</span>
            <span className="neighbourhood-submark">RESIDENCES</span>
          </div>
          <span className="neighbourhood-divider" aria-hidden="true" />
          <h1 className="neighbourhood-title">Neighbourhood Explorer</h1>
        </div>

        <div className="neighbourhood-actions">
          <button
            type="button"
            className="neighbourhood-btn neighbourhood-btn--gold"
            onClick={handleResetView}
            disabled={!webglSupported}
          >
            <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>Reset View</span>
          </button>

          <a
            href="/"
            className="neighbourhood-btn"
            onClick={handleReturnClick}
          >
            <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>Return to Landing Page</span>
          </a>
        </div>
      </header>

      {/* 3D WebGL Viewport or Graceful Fallback */}
      {webglSupported ? (
        <div className="neighbourhood-canvas-wrap">
          <NeighbourhoodScene
            resetSignal={resetSignal}
            onSceneReady={handleSceneReady}
          />
        </div>
      ) : (
        <section className="neighbourhood-fallback" role="status">
          <p className="neighbourhood-fallback__eyebrow">WEBGL UNAVAILABLE</p>
          <h2 className="neighbourhood-fallback__heading">
            Interactive 3D rendering is not supported on this browser or device.
          </h2>
          <p className="neighbourhood-fallback__copy">
            Please enable hardware-accelerated WebGL to explore the Aurelia
            Residences three-dimensional architectural masterplan.
          </p>
          <a href="/" className="neighbourhood-btn neighbourhood-btn--gold" onClick={handleReturnClick}>
            <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
            <span>Return to Landing Page</span>
          </a>
        </section>
      )}

      {/* Scene Loading Overlay */}
      {webglSupported && !isSceneReady && (
        <div className="neighbourhood-loading" role="status" aria-live="polite">
          <div className="neighbourhood-loading__inner">
            <span className="neighbourhood-wordmark">AURELIA</span>
            <span className="neighbourhood-submark">LOADING 3D MASTERPLAN</span>
            <div className="neighbourhood-loading__bar">
              <span className="neighbourhood-loading__pulse" />
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom Camera Controls Hint */}
      {webglSupported && (
        <aside className="neighbourhood-controls-hint" aria-label="Camera navigation instructions">
          <Compass size={13} strokeWidth={1.5} className="neighbourhood-hint-icon" aria-hidden="true" />
          <span>Drag to orbit · Scroll to zoom · Right-drag to pan</span>
        </aside>
      )}
    </main>
  );
}
