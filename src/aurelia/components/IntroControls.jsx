import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Play, ArrowRight } from 'lucide-react';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Discreet intro controls displayed during video playback:
 * - Subtle top-left brand wordmark
 * - Discreet Skip Intro button
 * - Thin champagne-gold playback progress indicator
 * - Graceful Play Intro fallback if browser autoplay is rejected
 */
export default function IntroControls({
  isActive,
  autoplayBlocked,
  playbackProgressBarRef,
  onSkipIntro,
  onPlayIntro,
}) {
  const rootRef = useRef(null);
  const autoplayCardRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(root, { autoAlpha: isActive ? 1 : 0 });
        return;
      }

      gsap.to(root, {
        autoAlpha: isActive ? 1 : 0,
        duration: isActive ? 0.6 : 0.45,
        ease: 'power2.out',
      });
    }, rootRef);

    return () => ctx.revert();
  }, [isActive]);

  useEffect(() => {
    const card = autoplayCardRef.current;
    if (!card) return undefined;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(card, { autoAlpha: autoplayBlocked ? 1 : 0 });
        return;
      }

      gsap.fromTo(
        card,
        { autoAlpha: 0, y: 10 },
        {
          autoAlpha: autoplayBlocked ? 1 : 0,
          y: autoplayBlocked ? 0 : 10,
          duration: 0.45,
          ease: 'power2.out',
        }
      );
    }, autoplayCardRef);

    return () => ctx.revert();
  }, [autoplayBlocked]);

  return (
    <div
      ref={rootRef}
      className="intro-controls"
      aria-hidden={!isActive}
    >
      <div className="intro-controls__top">
        <div className="intro-controls__brand" aria-label="Aurelia Residences">
          <span className="intro-controls__wordmark">AURELIA</span>
          <span className="intro-controls__submark">RESIDENCES</span>
        </div>

        <button
          type="button"
          className="intro-controls__skip"
          onClick={onSkipIntro}
          tabIndex={isActive ? 0 : -1}
        >
          <span>Skip Intro</span>
          <ArrowRight size={13} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {autoplayBlocked && isActive && (
        <div ref={autoplayCardRef} className="intro-controls__autoplay">
          <p className="intro-controls__autoplay-eyebrow">ARCHITECTURAL FILM</p>
          <button
            type="button"
            className="intro-controls__play-btn"
            onClick={onPlayIntro}
          >
            <Play size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Play Intro</span>
          </button>
          <button
            type="button"
            className="intro-controls__enter-link"
            onClick={onSkipIntro}
          >
            Enter static experience
          </button>
        </div>
      )}

      <div className="intro-controls__progress-track" aria-hidden="true">
        <div
          ref={playbackProgressBarRef}
          className="intro-controls__progress-fill"
        />
      </div>
    </div>
  );
}
