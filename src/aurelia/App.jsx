import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { APP_STAGE } from './constants/scene';
import { useCinematicIntro } from './hooks/useCinematicIntro';
import { prefersReducedMotion } from './utils/motion';
import ArchitecturalScene from './components/ArchitecturalScene';
import LoadingScreen from './components/LoadingScreen';
import IntroControls from './components/IntroControls';
import LandingNavigation from './components/LandingNavigation';
import HeroContent from './components/HeroContent';
import FloorExplorer from './components/floor-explorer/FloorExplorer';
import SalesAssist from './components/SalesAssist.jsx';
import { getApartment } from './data/floorAvailability.js';

function parseInitialLandingState() {
  if (typeof window === 'undefined') return { skipIntro: false, initialFloor: null };
  const params = new URLSearchParams(window.location.search);
  const shared = getApartment(params.get('unit') || window.location.pathname.match(/\/residences\/([^/]+)/)?.[1]);
  if (shared) return { skipIntro: true, initialFloor: { ...shared, selectedUnitId: shared.id } };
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

function readList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? [...new Set(list.filter(getApartment))] : [];
  } catch {
    return [];
  }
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
  const [salesScreen, setSalesScreen] = useState(null);
  const [saved, setSaved] = useState(() => readList('aurelia-saved'));
  const [compare, setCompare] = useState(() => readList('aurelia-compare').slice(0, 3));
  const [matchedFloors, setMatchedFloors] = useState(null);
  useEffect(() => {
    try {
      localStorage.setItem('aurelia-saved', JSON.stringify(saved));
      localStorage.setItem('aurelia-compare', JSON.stringify(compare));
    } catch { /* Keep the current session usable when browser storage is blocked. */ }
  }, [saved, compare]);
  const sales = {
    saved, compare,
    open: (screen, unit) => setSalesScreen({ screen, unit }),
    toggleSaved: id => setSaved(items => items.includes(id) ? items.filter(item => item !== id) : [...items, id]),
    toggleCompare: id => setCompare(items => items.includes(id)
      ? items.filter(item => item !== id) : items.length < 3 ? [...items, id] : items),
  };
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
  const exploreResidences = () =>
    handleSelectFloor({ floorId: 'tower-a-floor-12', towerId: 'tower-a', floorNumber: 12 });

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
          matchedFloors={matchedFloors}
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

        {isInteractiveReady && <LandingNavigation
          showAvailability={showAvailability}
          onToggleAvailability={toggleAvailability}
          onReservedFeature={showReservedNotice}
          onFindHome={() => sales.open('find')}
          onExploreResidences={exploreResidences}
        />}

        <HeroContent
          isVisible={isInteractiveReady}
          isFloorExplorerActive={isInteractiveReady && isImageReady}
          onExploreResidences={exploreResidences}
          onFindHome={() => sales.open('find')}
        />

        {matchedFloors && isInteractiveReady && <div className="sa-tower-matches">
          <span>{matchedFloors.size} matching floors</span>
          <button type="button" onClick={() => setMatchedFloors(null)}>Clear</button>
        </div>}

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
          key={selectedFloor.selectedUnitId || selectedFloor.floorId}
          initialFloor={selectedFloor}
          onClose={handleCloseFloorExplorer}
          sales={sales}
        />
      )}
      <SalesAssist screen={salesScreen?.screen} unit={salesScreen?.unit} sales={sales}
        onClose={() => setSalesScreen(null)}
        onSelect={unit => {
          setSalesScreen(null);
          handleSelectFloor({ ...unit, selectedUnitId: unit.id });
        }}
        onShowFloors={matches => {
          setMatchedFloors(new Set(matches.map(unit => unit.floorId)));
          if (selectedFloor) handleCloseFloorExplorer();
          setSalesScreen(null);
        }}
      />
    </>
  );
}
