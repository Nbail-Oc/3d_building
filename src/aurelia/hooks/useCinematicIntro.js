import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_STAGE } from '../constants/scene';

/**
 * Coordinates the Phase 1 cinematic state machine:
 *   loading -> intro-playing -> interactive-ready
 *
 * Guarantees:
 * - Intro plays at most once per page load (immune to React re-renders / StrictMode).
 * - Loading reflects real video readiness rather than an artificial timer.
 * - Final architectural image begins preloading & decoding during intro playback.
 * - Video remains on its final frame until the static image is fully decoded.
 * - Video errors fall back gracefully to the final architectural image.
 */
export function useCinematicIntro({ initialReady = false } = {}) {
  const [stage, setStage] = useState(() =>
    initialReady ? APP_STAGE.INTERACTIVE_READY : APP_STAGE.LOADING
  );
  const [loadProgress, setLoadProgress] = useState(initialReady ? 1 : 0);
  const [shouldPreloadImage, setShouldPreloadImage] = useState(initialReady);
  const [isImageReady, setIsImageReady] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [hasVideoError, setHasVideoError] = useState(initialReady);
  const [isLoadingDismissed, setIsLoadingDismissed] = useState(initialReady);

  const videoRef = useRef(null);
  const imageRef = useRef(null);
  const playbackProgressBarRef = useRef(null);

  const stageRef = useRef(initialReady ? APP_STAGE.INTERACTIVE_READY : APP_STAGE.LOADING);
  const hasStartedIntroRef = useRef(initialReady);
  const hasCompletedRef = useRef(initialReady);
  const isImageReadyRef = useRef(false);
  const pendingFinalTransitionRef = useRef(false);
  const rafIdRef = useRef(null);

  const updateStage = useCallback((nextStage) => {
    stageRef.current = nextStage;
    setStage(nextStage);
  }, []);

  const stopPlaybackRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const finalizeInteractiveState = useCallback(() => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    pendingFinalTransitionRef.current = false;
    stopPlaybackRaf();

    if (playbackProgressBarRef.current) {
      playbackProgressBarRef.current.style.transform = 'scaleX(1)';
    }

    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }

    setAutoplayBlocked(false);
    updateStage(APP_STAGE.INTERACTIVE_READY);
  }, [stopPlaybackRaf, updateStage]);

  const requestFinalTransition = useCallback(() => {
    if (hasCompletedRef.current) return;
    pendingFinalTransitionRef.current = true;
    setShouldPreloadImage(true);

    if (isImageReadyRef.current) {
      finalizeInteractiveState();
    }
  }, [finalizeInteractiveState]);

  const handleImageDecoded = useCallback(() => {
    if (isImageReadyRef.current) return;
    isImageReadyRef.current = true;
    setIsImageReady(true);

    if (pendingFinalTransitionRef.current) {
      finalizeInteractiveState();
    }
  }, [finalizeInteractiveState]);

  const handleImageLoad = useCallback(() => {
    const img = imageRef.current;
    if (!img) return;

    if (typeof img.decode === 'function') {
      img
        .decode()
        .catch(() => {})
        .finally(() => {
          handleImageDecoded();
        });
    } else {
      handleImageDecoded();
    }
  }, [handleImageDecoded]);

  const handleImageError = useCallback(() => {
    // Allow transition even if image fails, avoiding an indefinite hang.
    handleImageDecoded();
  }, [handleImageDecoded]);

  const startPlaybackProgressLoop = useCallback(() => {
    stopPlaybackRaf();

    const tick = () => {
      const video = videoRef.current;
      const bar = playbackProgressBarRef.current;

      if (video && bar && Number.isFinite(video.duration) && video.duration > 0) {
        const ratio = Math.min(1, Math.max(0, video.currentTime / video.duration));
        bar.style.transform = `scaleX(${ratio})`;
      }

      if (stageRef.current === APP_STAGE.INTRO_PLAYING && !hasCompletedRef.current) {
        rafIdRef.current = requestAnimationFrame(tick);
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [stopPlaybackRaf]);

  const attemptVideoPlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasCompletedRef.current) return;

    video.muted = true;
    video.defaultMuted = true;

    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setAutoplayBlocked(false);
          startPlaybackProgressLoop();
        })
        .catch((err) => {
          if (err?.name === 'AbortError') return;
          setAutoplayBlocked(true);
        });
    } else {
      startPlaybackProgressLoop();
    }
  }, [startPlaybackProgressLoop]);

  const beginIntro = useCallback(() => {
    if (hasStartedIntroRef.current || hasCompletedRef.current) return;
    hasStartedIntroRef.current = true;

    setLoadProgress(1);
    setShouldPreloadImage(true);
    updateStage(APP_STAGE.INTRO_PLAYING);
    attemptVideoPlay();
  }, [attemptVideoPlay, updateStage]);

  const skipIntro = useCallback(() => {
    if (hasCompletedRef.current) return;
    hasStartedIntroRef.current = true;
    setLoadProgress(1);
    setIsLoadingDismissed(true);

    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }

    requestFinalTransition();
  }, [requestFinalTransition]);

  const playIntroManually = useCallback(() => {
    if (hasCompletedRef.current) return;
    setAutoplayBlocked(false);
    attemptVideoPlay();
  }, [attemptVideoPlay]);

  const handleLoadingDismissed = useCallback(() => {
    setIsLoadingDismissed(true);
  }, []);

  // Wire HTML5 video lifecycle listeners once
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    const updateBufferedProgress = () => {
      if (hasStartedIntroRef.current) return;
      if (Number.isFinite(video.duration) && video.duration > 0 && video.buffered.length > 0) {
        const bufferedEnd = video.buffered.end(video.buffered.length - 1);
        const ratio = Math.min(0.95, Math.max(0.1, bufferedEnd / video.duration));
        setLoadProgress((prev) => Math.max(prev, ratio));
      } else if (video.readyState >= 1) {
        setLoadProgress((prev) => Math.max(prev, 0.25));
      }
    };

    const onCanPlay = () => {
      beginIntro();
    };

    const onEnded = () => {
      requestFinalTransition();
    };

    const onError = () => {
      setHasVideoError(true);
      setLoadProgress(1);
      hasStartedIntroRef.current = true;
      requestFinalTransition();
    };

    const onPlay = () => {
      setAutoplayBlocked(false);
      startPlaybackProgressLoop();
    };

    video.addEventListener('loadedmetadata', updateBufferedProgress);
    video.addEventListener('progress', updateBufferedProgress);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('canplaythrough', onCanPlay);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);
    video.addEventListener('play', onPlay);

    // Handle cached or already-ready media on mount
    if (video.error) {
      onError();
    } else if (video.readyState >= 3) {
      onCanPlay();
    } else {
      updateBufferedProgress();
    }

    return () => {
      stopPlaybackRaf();
      video.removeEventListener('loadedmetadata', updateBufferedProgress);
      video.removeEventListener('progress', updateBufferedProgress);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('canplaythrough', onCanPlay);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      video.removeEventListener('play', onPlay);
    };
  }, [beginIntro, requestFinalTransition, startPlaybackProgressLoop, stopPlaybackRaf]);

  // If image was cached and loaded before React attached onLoad
  useEffect(() => {
    if (!shouldPreloadImage || isImageReadyRef.current) return;
    const img = imageRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      handleImageLoad();
    }
  }, [shouldPreloadImage, handleImageLoad]);

  return {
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
  };
}
