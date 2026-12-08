import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '../constants/scene';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Minimal transparent navigation bar positioned over the top forest canopy
 * so the residential towers remain unobstructed.
 */
export default function Navbar({
  isVisible,
  showAvailability = false,
  onToggleAvailability,
  onSelectReservedFeature,
}) {
  const navRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !isVisible) return undefined;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(nav, { autoAlpha: 1, y: 0 });
        return;
      }

      gsap.fromTo(
        nav,
        { autoAlpha: 0, y: -14 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.9,
          delay: 0.15,
          ease: 'power3.out',
        }
      );
    }, navRef);

    return () => ctx.revert();
  }, [isVisible]);

  useEffect(() => {
    const drawer = mobileDrawerRef.current;
    if (!drawer) return undefined;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(drawer, { autoAlpha: mobileMenuOpen ? 1 : 0 });
        return;
      }

      gsap.to(drawer, {
        autoAlpha: mobileMenuOpen ? 1 : 0,
        y: mobileMenuOpen ? 0 : -8,
        duration: 0.35,
        ease: 'power2.out',
      });
    }, mobileDrawerRef);

    return () => ctx.revert();
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleFeatureClick = (featureLabel) => {
    setMobileMenuOpen(false);
    onSelectReservedFeature?.(featureLabel);
  };

  return (
    <header
      ref={navRef}
      className={`navbar ${isVisible ? 'is-visible' : ''}`}
      aria-hidden={!isVisible}
    >
      <div className="navbar__inner">
        <a
          href="#top"
          className="navbar__brand"
          aria-label="Aurelia Residences — Home"
          tabIndex={isVisible ? 0 : -1}
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
          }}
        >
          <span className="navbar__wordmark">AURELIA</span>
          <span className="navbar__subtitle">RESIDENCES</span>
        </a>

        <nav className="navbar__links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="navbar__link"
              tabIndex={isVisible ? 0 : -1}
              title={`${item.label} — Coming in a future stage`}
              onClick={() => handleFeatureClick(item.label)}
            >
              <span>{item.label}</span>
              <span className="navbar__phase-dot" aria-hidden="true" />
            </button>
          ))}
        </nav>

        <div className="navbar__actions">
          <button
            type="button"
            className={`navbar__availability-btn ${
              showAvailability ? 'is-active' : ''
            }`}
            aria-pressed={showAvailability}
            tabIndex={isVisible ? 0 : -1}
            onClick={onToggleAvailability}
          >
            <span className="navbar__avail-dot" aria-hidden="true" />
            <span>Check Availability</span>
          </button>

          <button
            type="button"
            className="navbar__enquire"
            tabIndex={isVisible ? 0 : -1}
            title="Private Enquiry — Coming in a future stage"
            onClick={() => handleFeatureClick('Private Enquiry')}
          >
            Enquire
          </button>

          <button
            type="button"
            className="navbar__menu-toggle"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            tabIndex={isVisible ? 0 : -1}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation-drawer"
        ref={mobileDrawerRef}
        className={`navbar__mobile-drawer ${mobileMenuOpen ? 'is-open' : ''}`}
        aria-hidden={!mobileMenuOpen}
      >
        <nav className="navbar__mobile-links" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="navbar__mobile-link"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => handleFeatureClick(item.label)}
            >
              <span>{item.label}</span>
              <span className="navbar__phase-tag">Soon</span>
            </button>
          ))}
          <button
            type="button"
            className="navbar__mobile-link"
            aria-pressed={showAvailability}
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              setMobileMenuOpen(false);
              onToggleAvailability?.();
            }}
          >
            <span>Check Availability</span>
            <span className="navbar__phase-tag">
              {showAvailability ? 'On' : 'Off'}
            </span>
          </button>
          <button
            type="button"
            className="navbar__mobile-enquire"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => handleFeatureClick('Private Enquiry')}
          >
            <span>Enquire</span>
            <span className="navbar__phase-tag">Phase II</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
