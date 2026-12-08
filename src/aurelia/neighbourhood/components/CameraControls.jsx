import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { prefersReducedMotion } from '../../utils/motion';
import {
  CAMERA_LIMITS,
  INITIAL_CAMERA_POSITION,
  INITIAL_CAMERA_TARGET,
} from '../data/worldConfig';

/**
 * Damped OrbitControls constrained safely above the ground plane
 * and supporting smooth GSAP Reset View transitions.
 */
export default function CameraControls({ resetSignal }) {
  const controlsRef = useRef(null);
  const tweenRef = useRef(null);
  const { camera } = useThree();

  // Set initial camera look target on mount
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.set(...INITIAL_CAMERA_TARGET);
    controls.update();
  }, []);

  // Clamp pan target within world bounds and strictly above ground
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return undefined;

    const handleChange = () => {
      controls.target.x = Math.max(-360, Math.min(360, controls.target.x));
      controls.target.z = Math.max(-380, Math.min(360, controls.target.z));
      controls.target.y = Math.max(2, Math.min(60, controls.target.y));
      if (camera.position.y < 6) {
        camera.position.y = 6;
      }
    };

    controls.addEventListener('change', handleChange);
    return () => {
      controls.removeEventListener('change', handleChange);
    };
  }, [camera]);

  // Trigger smooth Reset View whenever resetSignal increments
  useEffect(() => {
    if (resetSignal === 0) return undefined;
    const controls = controlsRef.current;
    if (!controls) return undefined;

    if (tweenRef.current) {
      tweenRef.current.kill();
    }

    if (prefersReducedMotion()) {
      camera.position.set(...INITIAL_CAMERA_POSITION);
      controls.target.set(...INITIAL_CAMERA_TARGET);
      controls.update();
      return undefined;
    }

    const state = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
    };

    tweenRef.current = gsap.to(state, {
      px: INITIAL_CAMERA_POSITION[0],
      py: INITIAL_CAMERA_POSITION[1],
      pz: INITIAL_CAMERA_POSITION[2],
      tx: INITIAL_CAMERA_TARGET[0],
      ty: INITIAL_CAMERA_TARGET[1],
      tz: INITIAL_CAMERA_TARGET[2],
      duration: 1.05,
      ease: 'power3.inOut',
      onUpdate: () => {
        camera.position.set(state.px, state.py, state.pz);
        controls.target.set(state.tx, state.ty, state.tz);
        controls.update();
      },
    });

    return () => {
      if (tweenRef.current) {
        tweenRef.current.kill();
        tweenRef.current = null;
      }
    };
  }, [resetSignal, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enableRotate
      enableZoom
      enablePan
      rotateSpeed={0.68}
      zoomSpeed={0.85}
      panSpeed={0.85}
      minDistance={CAMERA_LIMITS.minDistance}
      maxDistance={CAMERA_LIMITS.maxDistance}
      minPolarAngle={CAMERA_LIMITS.minPolarAngle}
      maxPolarAngle={CAMERA_LIMITS.maxPolarAngle}
    />
  );
}
