import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowUpRight } from 'lucide-react';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Editorial hero overlay positioned carefully within the architectural valley
 * between Tower A and Tower B, keeping both towers and the swimming pool clear.
 *
 * `isFloorExplorerActive` stays false in Phase 1 and activates in Phase 2 when
 * interactive SVG floor masks are mounted.
 */
export default function HeroContent({
  isVisible,
  isFloorExplorerActive = false,
  onExploreResidences,
  onDiscoverAmenities,
}) {
  const containerRef = useRef(null);
  const eyebrowRef = useRef(null);
  const headingRef = useRef(null);
  const descriptionRef = useRef(null);
  const ctasRef = useRef(null);
  const hintRef = useRef(null);

  useEffect(() => {
    if (!isVisible) return undefined;

    const container = containerRef.current;
    if (!container) return undefined;

    const ctx = gsap.context(() => {
      const targets = [
        eyebrowRef.current,
        headingRef.current,
        descriptionRef.current,
        ctasRef.current,
        hintRef.current,
      ].filter(Boolean);

      if (prefersReducedMotion()) {
        gsap.set(container, { autoAlpha: 1 });
        gsap.set(targets, { autoAlpha: 1, y: 0 });
        return;
      }

      gsap.set(container, { autoAlpha: 1 });
      gsap.fromTo(
        targets,
        { autoAlpha: 0, y: 18 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.95,
          stagger: 0.11,
          delay: 0.25,
          ease: 'power3.out',
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [isVisible]);

  return (
    <main
      ref={containerRef}
      id="top"
      className={`hero-content ${isVisible ? 'is-visible' : ''}`}
      aria-hidden={!isVisible}
    >
      <div className="hero-content__valley">
        <p ref={eyebrowRef} className="hero-content__eyebrow">
          A NEW PERSPECTIVE ON LUXURY
        </p>

        <h1 ref={headingRef} className="hero-content__title">
          Life, Elevated.
        </h1>

        <p ref={descriptionRef} className="hero-content__description">
          Where exceptional architecture meets the serenity of nature.
        </p>

        <div ref={ctasRef} className="hero-content__actions">
          <button
            type="button"
            className="hero-btn hero-btn--primary"
            tabIndex={isVisible ? 0 : -1}
            onClick={onExploreResidences}
          >
            <span>Explore Residences</span>
            <ArrowUpRight size={15} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="hero-btn hero-btn--secondary"
            tabIndex={isVisible ? 0 : -1}
            onClick={onDiscoverAmenities}
          >
            <span>Discover Amenities</span>
          </button>
        </div>

        <p
          ref={hintRef}
          className={`hero-content__floor-hint ${
            isFloorExplorerActive ? 'is-active' : 'is-inactive'
          }`}
          data-phase2-active={isFloorExplorerActive}
          aria-disabled={isFloorExplorerActive ? undefined : true}
        >
          <span className="hero-content__hint-dot" aria-hidden="true" />
          <span>Hover over a floor to explore.</span>
          {!isFloorExplorerActive && (
            <span className="hero-content__hint-phase">Phase II</span>
          )}
        </p>
      </div>
    </main>
  );
}
