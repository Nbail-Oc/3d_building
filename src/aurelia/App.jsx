import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { APP_STAGE } from './constants/scene';
import { useCinematicIntro } from './hooks/useCinematicIntro';
import { prefersReducedMotion } from './utils/motion';
import ArchitecturalScene from './components/ArchitecturalScene';
import LoadingScreen from './components/LoadingScreen';
import IntroControls from './components/IntroControls';
import Navbar from './components/Navbar';
import HeroContent from './components/HeroContent';
import AvailabilityLegend from './components/AvailabilityLegend';
import FloorExplorer from './components/floor-explorer/FloorExplorer';

function parseInitialLandingState() {
  if (typeof window === 'undefined') return { skipIntro: false, initialFloor: null };
  const params = new URLSearchParams(window.location.search);
  const floorParam = params.get('floor');
  const match = floorParam?.match(/^(tower-[ab])-floor-(\d+)$/i);
  const initialFloor = match
    ? { floorId: floorParam.toLowerCase(), towerId: match[1].toLowerCase(), floorNumber: Number.parseInt(match[2], 10) }
    : null;
  return {
    skipIntro: Boolean(initialFloor) || params.get('skipIntro') === '1',
    initialFloor,
  };
}

export default function App() {
  const [initialState] = useState(parseInitialLandingState);
  const {
    stage,
    loadProgress,
    shouldPreloadImage,
    isImageReady,
    autoplayBlocked,
    hasVideoError,
    isLoadingDismissed,
    videoRef,
    imageRef,
    playbackProgressBarRef,
    skipIntro,
    playIntroManually,
    handleImageLoad,
    handleImageError,
    handleLoadingDismissed,
  } = useCinematicIntro({ initialReady: initialState.skipIntro });

  const [reservedNotice, setReservedNotice] = useState(null);
  const [showAvailability, setShowAvailability] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState(initialState.initialFloor);
  const [restoreFocusFloorId, setRestoreFocusFloorId] = useState(null);
  const noticeRef = useRef(null);
  const noticeTimerRef = useRef(null);

  const isLoading = stage === APP_STAGE.LOADING;
  const isIntroPlaying = stage === APP_STAGE.INTRO_PLAYING;
  const isInteractiveReady = stage === APP_STAGE.INTERACTIVE_READY;
  const isExplorerOpen = Boolean(selectedFloor && isInteractiveReady);

  const showReservedNotice = useCallback((featureName) => {
    setReservedNotice(featureName);
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = setTimeout(() => {
      setReservedNotice(null);
    }, 4500);
  }, []);

  const toggleAvailability = useCallback(() => {
    setShowAvailability((prev) => !prev);
  }, []);

  const handleSelectFloor = useCallback((floorSelection) => {
    setReservedNotice(null);
    setRestoreFocusFloorId(null);
    setSelectedFloor(floorSelection);
  }, []);

  const handleCloseFloorExplorer = useCallback(
    (lastViewedFloorId) => {
      const targetFocusId = lastViewedFloorId || selectedFloor?.floorId || null;
      setSelectedFloor(null);
      setRestoreFocusFloorId(targetFocusId);
    },
    [selectedFloor]
  );

  const handleFocusRestored = useCallback(() => {
    setRestoreFocusFloorId(null);
  }, []);

  const dismissReservedNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setReservedNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = noticeRef.current;
    if (!el || !reservedNotice) return undefined;

    if (prefersReducedMotion()) {
      gsap.set(el, { autoAlpha: 1, y: 0 });
      return undefined;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' }
      );
    }, noticeRef);

    return () => ctx.revert();
  }, [reservedNotice]);

  return (
    <>
      <div
        className={`app-shell ${isExplorerOpen ? 'is-explorer-open' : ''}`}
        data-stage={stage}
        inert={isExplorerOpen ? true : undefined}
        aria-hidden={isExplorerOpen || undefined}
      >
        <ArchitecturalScene
          videoRef={videoRef}
          imageRef={imageRef}
          shouldPreloadImage={shouldPreloadImage}
          isImageReady={isImageReady}
          isInteractiveReady={isInteractiveReady}
          hasVideoError={hasVideoError}
          showAvailability={showAvailability}
          isExplorerOpen={isExplorerOpen}
          onSelectFloor={handleSelectFloor}
          restoreFocusFloorId={restoreFocusFloorId}
          onFocusRestored={handleFocusRestored}
          onImageLoad={handleImageLoad}
          onImageError={handleImageError}
        />

        {!isLoadingDismissed && (
          <LoadingScreen
            isVisible={isLoading}
            progress={loadProgress}
            onDismissed={handleLoadingDismissed}
          />
        )}

        <IntroControls
          isActive={isIntroPlaying}
          autoplayBlocked={autoplayBlocked}
          playbackProgressBarRef={playbackProgressBarRef}
          onSkipIntro={skipIntro}
          onPlayIntro={playIntroManually}
        />

        <Navbar
          isVisible={isInteractiveReady}
          showAvailability={showAvailability}
          onToggleAvailability={toggleAvailability}
          onSelectReservedFeature={showReservedNotice}
        />

        <HeroContent
          isVisible={isInteractiveReady}
          isFloorExplorerActive={isInteractiveReady && isImageReady}
          onExploreResidences={() =>
            handleSelectFloor({ floorId: 'tower-a-floor-12', towerId: 'tower-a', floorNumber: 12 })
          }
          onDiscoverAmenities={() => showReservedNotice('Discover Amenities')}
        />

        {isInteractiveReady && isImageReady && (
          <div className="availability-dock">
            <button
              type="button"
              role="switch"
              aria-checked={showAvailability}
              className={`availability-toggle ${showAvailability ? 'is-on' : ''}`}
              onClick={toggleAvailability}
            >
              <span className="availability-toggle__track" aria-hidden="true">
                <span className="availability-toggle__thumb" />
              </span>
              <span className="availability-toggle__label">
                Show Availability
              </span>
            </button>

            <AvailabilityLegend isVisible />
          </div>
        )}

        {reservedNotice && isInteractiveReady && (
          <aside
            ref={noticeRef}
            className="phase-notice"
            role="status"
            aria-live="polite"
          >
            <div className="phase-notice__body">
              <span className="phase-notice__label">COMING SOON</span>
              <p className="phase-notice__text">
                <strong>{reservedNotice}</strong> — Residence details, floor plans,
                and private concierge enquiries arrive in a future stage.
              </p>
            </div>
            <button
              type="button"
              className="phase-notice__close"
              aria-label="Dismiss notice"
              onClick={dismissReservedNotice}
            >
              <X size={14} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </aside>
        )}
      </div>

      {isExplorerOpen && (
        <FloorExplorer
          initialFloor={selectedFloor}
          onClose={handleCloseFloorExplorer}
        />
      )}
    </>
  );
}
