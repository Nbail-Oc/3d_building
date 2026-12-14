import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import {
  buildFloorId,
  getFloorApartments,
  getFloorAvailability,
  TOWER_FLOOR_NUMBERS,
} from '../../data/floorAvailability';
import { prefersReducedMotion } from '../../utils/motion';
import ApartmentPreview from './ApartmentPreview';
import { walkthroughUrl } from '../SalesAssist.jsx';
import ApartmentSidebar from './ApartmentSidebar';
import FloorExplorerHeader from './FloorExplorerHeader';
import FloorPlanViewer from './FloorPlanViewer';
import FloorSelector from './FloorSelector';
import './floorExplorer.css';

function findNearestFloorNumber(candidateFloors, targetFloor) {
  if (!Array.isArray(candidateFloors) || candidateFloors.length === 0) {
    return targetFloor;
  }
  if (candidateFloors.includes(targetFloor)) {
    return targetFloor;
  }
  return candidateFloors.reduce((closest, current) =>
    Math.abs(current - targetFloor) < Math.abs(closest - targetFloor)
      ? current
      : closest
  );
}

/**
 * Stage 2.7 Fullscreen Interactive Floor & Apartment Explorer overlay.
 * Maintains separate states for hovered, selected, expanded, and previewed units,
 * preserves sidebar scroll and state across ApartmentPreview navigation, and
 * layers Escape handling cleanly.
 */
export default function FloorExplorer({
  initialFloor,
  onClose,
  sales,
}) {
  const [towerId, setTowerId] = useState(() => initialFloor?.towerId || 'tower-a');
  const [floorNumber, setFloorNumber] = useState(
    () =>
      initialFloor?.floorNumber ||
      Number.parseInt(initialFloor?.floorId?.match(/floor-(\d+)$/)?.[1], 10) ||
      12
  );
  const [hoveredUnitId, setHoveredUnitId] = useState(null);
  const [selectedUnitId, setSelectedUnitId] = useState(initialFloor?.selectedUnitId || null);
  const [expandedUnitId, setExpandedUnitId] = useState(initialFloor?.selectedUnitId || null);
  const [previewUnit, setPreviewUnit] = useState(null);

  const overlayRef = useRef(null);
  const closeButtonRef = useRef(null);
  const selectorRef = useRef(null);
  const planAreaRef = useRef(null);
  const headingRef = useRef(null);
  const labelsGroupRef = useRef(null);
  const sidebarRef = useRef(null);
  const cardsListRef = useRef(null);
  const previewBtnRef = useRef(null);

  const isClosingRef = useRef(false);
  const hasEnteredRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const currentFloorIdRef = useRef('');
  const isPreviewOpenRef = useRef(false);

  const currentFloorId = useMemo(
    () => buildFloorId(towerId, floorNumber),
    [towerId, floorNumber]
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    currentFloorIdRef.current = currentFloorId;
  }, [currentFloorId]);

  useEffect(() => {
    isPreviewOpenRef.current = Boolean(previewUnit);
  }, [previewUnit]);

  const availability = useMemo(
    () => getFloorAvailability(currentFloorId),
    [currentFloorId]
  );

  const units = useMemo(
    () => getFloorApartments(currentFloorId),
    [currentFloorId]
  );

  const towerName = towerId === 'tower-b' ? 'Tower B' : 'Tower A';

  // Stable close callback so changing floors never reverts the overlay entrance context
  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const overlay = overlayRef.current;
    if (!overlay || prefersReducedMotion()) {
      onCloseRef.current?.(currentFloorIdRef.current);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        onCloseRef.current?.(currentFloorIdRef.current);
      },
    });

    tl.to(
      [selectorRef.current, sidebarRef.current].filter(Boolean),
      {
        autoAlpha: 0,
        duration: 0.24,
        ease: 'power2.in',
      },
      0
    )
      .to(
        planAreaRef.current,
        {
          autoAlpha: 0,
          scale: 0.98,
          duration: 0.26,
          ease: 'power2.in',
        },
        0
      )
      .to(
        overlay,
        {
          autoAlpha: 0,
          duration: 0.3,
          ease: 'power2.inOut',
        },
        0.08
      );
  }, []);

  // Opening GSAP entrance & Escape key (respecting top-level ApartmentPreview overlay)
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return undefined;

    closeButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isPreviewOpenRef.current) {
        event.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    if (prefersReducedMotion()) {
      hasEnteredRef.current = true;
      gsap.set(overlay, { autoAlpha: 1 });
      return () => window.removeEventListener('keydown', handleKeyDown);
    }

    const ctx = gsap.context(() => {
      const cards = cardsListRef.current?.querySelectorAll('.fx-unit-card') || [];
      const labels = labelsGroupRef.current?.querySelectorAll('.fx-unit-label') || [];

      const tl = gsap.timeline({
        onComplete: () => {
          hasEnteredRef.current = true;
        },
      });

      tl.fromTo(
        overlay,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.34, ease: 'power2.out' }
      )
        .fromTo(
          planAreaRef.current,
          { autoAlpha: 0, scale: 0.97, y: 12 },
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.45, ease: 'power3.out' },
          0.08
        )
        .fromTo(
          selectorRef.current,
          { autoAlpha: 0, x: -24 },
          { autoAlpha: 1, x: 0, duration: 0.42, ease: 'power3.out' },
          0.12
        )
        .fromTo(
          sidebarRef.current,
          { autoAlpha: 0, x: 28 },
          { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power3.out' },
          0.12
        )
        .fromTo(
          cards,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: 0.34, stagger: 0.055, ease: 'power2.out' },
          0.22
        )
        .fromTo(
          labels,
          { autoAlpha: 0, scale: 0.9 },
          { autoAlpha: 1, scale: 1, duration: 0.3, stagger: 0.045, ease: 'power2.out' },
          0.24
        );
    }, overlayRef);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      ctx.revert();
    };
  }, [handleClose]);

  // Subtle floor switch transition preserving the floor plan stage & scroll state
  useEffect(() => {
    if (!hasEnteredRef.current || prefersReducedMotion()) return undefined;

    const ctx = gsap.context(() => {
      const cards = cardsListRef.current?.querySelectorAll('.fx-unit-card') || [];
      const labels = labelsGroupRef.current?.querySelectorAll('.fx-unit-label') || [];

      gsap.fromTo(
        headingRef.current,
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }
      );
      gsap.fromTo(
        cards,
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.26, stagger: 0.035, ease: 'power2.out' }
      );
      gsap.fromTo(
        labels,
        { autoAlpha: 0, scale: 0.92 },
        { autoAlpha: 1, scale: 1, duration: 0.24, stagger: 0.03, ease: 'power2.out' }
      );
    }, overlayRef);

    return () => ctx.revert();
  }, [currentFloorId]);

  const handleSelectFloorNumber = useCallback((nextFloorNumber) => {
    setFloorNumber(nextFloorNumber);
    setHoveredUnitId(null);
    setSelectedUnitId(null);
    setExpandedUnitId(null);
  }, []);

  const handleSwitchTower = useCallback(
    (nextTowerId) => {
      const nextTowerFloors = TOWER_FLOOR_NUMBERS[nextTowerId] || [];
      const resolvedFloor = findNearestFloorNumber(nextTowerFloors, floorNumber);
      setTowerId(nextTowerId);
      setFloorNumber(resolvedFloor);
      setHoveredUnitId(null);
      setSelectedUnitId(null);
      setExpandedUnitId(null);
    },
    [floorNumber]
  );

  // Hover state never alters selectedUnitId or expandedUnitId
  const handleHoverUnit = useCallback((unitId) => {
    setHoveredUnitId(unitId);
  }, []);

  const handleLeaveUnit = useCallback((unitId) => {
    setHoveredUnitId((prev) => (prev === unitId ? null : prev));
  }, []);

  // Clicking a card or label expands & persistently selects one unit at a time
  const handleToggleExpand = useCallback((unitId) => {
    setSelectedUnitId(unitId);
    setExpandedUnitId((prev) => (prev === unitId ? null : unitId));
  }, []);

  const handleSelectLabel = useCallback((unitId) => {
    setSelectedUnitId(unitId);
    setExpandedUnitId(unitId);
  }, []);

  const handleOpenPreview = useCallback(
    (unit) => {
      window.location.href = walkthroughUrl(unit);
    },
    []
  );

  const handleClosePreview = useCallback(() => {
    setPreviewUnit(null);
    requestAnimationFrame(() => {
      previewBtnRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const isPreviewOpen = Boolean(previewUnit);

  const explorerContent = (
    <div
      ref={overlayRef}
      className={`fx-overlay ${isPreviewOpen ? 'is-under-preview' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="floor-explorer-heading"
      inert={isPreviewOpen ? true : undefined}
      aria-hidden={isPreviewOpen || undefined}
    >
      <FloorExplorerHeader
        towerName={towerName}
        floorNumber={floorNumber}
        explorerHref={`./floor-explorer.html?fromFloor=${encodeURIComponent(currentFloorId)}`}
        closeButtonRef={closeButtonRef}
        onClose={handleClose}
        sales={sales}
      />

      <div className="fx-workspace">
        <FloorSelector
          selectorRef={selectorRef}
          towerId={towerId}
          selectedFloorNumber={floorNumber}
          onSelectFloorNumber={handleSelectFloorNumber}
          onSwitchTower={handleSwitchTower}
        />

        <FloorPlanViewer
          planAreaRef={planAreaRef}
          headingRef={headingRef}
          labelsGroupRef={labelsGroupRef}
          towerName={towerName}
          floorNumber={floorNumber}
          availability={availability}
          units={units}
          hoveredUnitId={hoveredUnitId}
          selectedUnitId={selectedUnitId}
          onHoverUnit={handleHoverUnit}
          onLeaveUnit={handleLeaveUnit}
          onSelectUnit={handleSelectLabel}
        />

        <ApartmentSidebar
          sidebarRef={sidebarRef}
          cardsListRef={cardsListRef}
          previewBtnRef={previewBtnRef}
          floorNumber={floorNumber}
          availability={availability}
          units={units}
          hoveredUnitId={hoveredUnitId}
          selectedUnitId={selectedUnitId}
          expandedUnitId={expandedUnitId}
          onHoverUnit={handleHoverUnit}
          onLeaveUnit={handleLeaveUnit}
          onToggleExpand={handleToggleExpand}
          onOpenPreview={handleOpenPreview}
          sales={sales}
        />
      </div>
    </div>
  );

  return (
    <>
      {typeof document !== 'undefined'
        ? createPortal(explorerContent, document.body)
        : explorerContent}

      {previewUnit && (
        <ApartmentPreview unit={previewUnit} onClose={handleClosePreview} />
      )}
    </>
  );
}
