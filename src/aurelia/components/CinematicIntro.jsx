import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SCENE_ASSETS, SCENE_DIMENSIONS } from '../constants/scene';
import { prefersReducedMotion } from '../utils/motion';

/**
 * Fullscreen HTML5 architectural film layer.
 * Lives inside ArchitecturalScene's shared coordinate stage so video and final
 * static frame share identical dimensions, object-fit, and object-position.
 *
 * Remains visible until the static final image is fully decoded, then dissolves
 * cleanly without blank frames or camera jumps.
 */
export default function CinematicIntro({
  videoRef,
  isRevealed,
  hasVideoError,
}) {
  const layerRef = useRef(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return undefined;

    if (hasVideoError) {
      gsap.set(layer, { autoAlpha: 0 });
      return undefined;
    }

    if (!isRevealed) {
      gsap.set(layer, { autoAlpha: 1 });
      return undefined;
    }

    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) {
        gsap.set(layer, { autoAlpha: 0 });
        return;
      }

      gsap.to(layer, {
        autoAlpha: 0,
        duration: 0.35,
        ease: 'power1.out',
      });
    }, layerRef);

    return () => ctx.revert();
  }, [isRevealed, hasVideoError]);

  return (
    <div ref={layerRef} className="scene-layer scene-layer--video" aria-hidden="true">
      <video
        ref={videoRef}
        className="scene-media"
        src={SCENE_ASSETS.INTRO_VIDEO}
        width={SCENE_DIMENSIONS.WIDTH}
        height={SCENE_DIMENSIONS.HEIGHT}
        muted
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        controlsList="nodownload nofullscreen noremoteplayback"
      />
    </div>
  );
}
