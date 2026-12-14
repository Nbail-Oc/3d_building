import { SCENE_ASSETS, SCENE_DIMENSIONS } from '../constants/scene';
import CinematicIntro from './CinematicIntro';
import InteractiveFloorOverlay from './InteractiveFloorOverlay';

/**
 * Shared architectural scene container.
 *
 * Coordinate System Contract (Stage 1 -> Stage 2):
 * - `.scene-cover-frame` locks the exact 16:9 aspect ratio (1280 x 720),
 *   uniformly scaled to cover the viewport and centered at (50%, 50%).
 * - Intro video, final architectural image, and the SVG floor overlay
 *   all render inside `.scene-cover-frame`, guaranteeing identical width,
 *   height, scaling factor, origin, and viewport cropping at every screen size.
 */
export default function ArchitecturalScene({
  videoRef,
  imageRef,
  shouldPreloadImage,
  isImageReady,
  isInteractiveReady,
  hasVideoError,
  showAvailability = false,
  matchedFloors,
  isExplorerOpen = false,
  onSelectFloor,
  restoreFocusFloorId = null,
  onFocusRestored,
  onImageLoad,
  onImageError,
}) {
  const showStaticFrame = isInteractiveReady && isImageReady;

  return (
    <div
      className="architectural-scene"
      data-scene-width={SCENE_DIMENSIONS.WIDTH}
      data-scene-height={SCENE_DIMENSIONS.HEIGHT}
    >
      <div className="scene-stage">
        <div className="scene-cover-frame">
          {shouldPreloadImage && (
            <div
              className={`scene-layer scene-layer--image ${
                isImageReady ? 'is-decoded' : ''
              }`}
            >
              <img
                ref={imageRef}
                className="scene-media"
                src={SCENE_ASSETS.FINAL_FRAME}
                alt="Aurelia Residences — twin architectural towers surrounded by lush forest canopy and swimming pool"
                width={SCENE_DIMENSIONS.WIDTH}
                height={SCENE_DIMENSIONS.HEIGHT}
                decoding="async"
                fetchPriority="high"
                draggable={false}
                onLoad={onImageLoad}
                onError={onImageError}
              />
            </div>
          )}

          <CinematicIntro
            videoRef={videoRef}
            isRevealed={showStaticFrame}
            hasVideoError={hasVideoError}
          />

          <div
            className="scene-overlay-slot"
            data-viewbox={SCENE_DIMENSIONS.VIEWBOX}
          >
            <InteractiveFloorOverlay
              isInteractive={showStaticFrame && !isExplorerOpen}
              shouldLoad={shouldPreloadImage}
              showAvailability={showAvailability}
              matchedFloors={matchedFloors}
              onSelectFloor={onSelectFloor}
              restoreFocusFloorId={restoreFocusFloorId}
              onFocusRestored={onFocusRestored}
            />
          </div>
        </div>
      </div>

      {/* Subtle top and center-valley legibility scrims that leave towers & pool clear */}
      <div
        className={`scene-vignette ${
          isInteractiveReady ? 'is-interactive' : ''
        }`}
        aria-hidden="true"
      />
    </div>
  );
}
