import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Minimal obsidian loading screen reflecting real asset readiness.
 * Fades out smoothly with GSAP once the intro video or fallback is ready.
 */
export default function LoadingScreen({ isVisible, progress, onDismissed }) {
  const rootRef = useRef(null);
  const contentRef = useRef(null);
  const progressFillRef = useRef(null);
  const hasAnimatedOutRef = useRef(false);

  // Smoothly interpolate progress bar width based on real media buffering progress
  useEffect(() => {
    const fill = progressFillRef.current;
    if (!fill) return;

    const clamped = Math.min(1, Math.max(0.06, progress));
    if (prefersReducedMotion()) {
      gsap.set(fill, { scaleX: clamped });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.to(fill, {
        scaleX: clamped,
        duration: 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }, rootRef);

    return () => ctx.revert();
  }, [progress]);

  // Smooth fade-out once loading completes
  useEffect(() => {
    if (isVisible || hasAnimatedOutRef.current) return;
    hasAnimatedOutRef.current = true;

    const root = rootRef.current;
    if (!root) {
      onDismissed?.();
      return;
    }

    if (prefersReducedMotion()) {
      gsap.set(root, { autoAlpha: 0 });
      onDismissed?.();
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          onDismissed?.();
        },
      });

      tl.to(progressFillRef.current, {
        scaleX: 1,
        duration: 0.25,
        ease: 'power2.out',
      })
        .to(
          contentRef.current,
          {
            opacity: 0,
            y: -8,
            duration: 0.45,
            ease: 'power2.inOut',
          },
          '+=0.05'
        )
        .to(
          root,
          {
            autoAlpha: 0,
            duration: 0.65,
            ease: 'power2.inOut',
          },
          '-=0.25'
        );
    }, rootRef);

    return () => ctx.revert();
  }, [isVisible, onDismissed]);

  return (
    <div
      ref={rootRef}
      className="loading-screen"
      role="status"
      aria-live="polite"
      aria-label="Loading Aurelia Residences"
    >
      <div ref={contentRef} className="loading-screen__inner">
        <div className="loading-screen__brand">
          <span className="loading-screen__wordmark">AURELIA</span>
          <span className="loading-screen__subtitle">RESIDENCES</span>
        </div>

        <div className="loading-screen__track" aria-hidden="true">
          <div ref={progressFillRef} className="loading-screen__fill" />
        </div>
      </div>
    </div>
  );
}
