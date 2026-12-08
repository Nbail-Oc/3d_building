export const APP_STAGE = {
  LOADING: 'loading',
  INTRO_PLAYING: 'intro-playing',
  INTERACTIVE_READY: 'interactive-ready',
};

export const SCENE_ASSETS = {
  INTRO_VIDEO: './assets/videos/intro.mp4',
  FINAL_FRAME: './assets/images/aurelia-final-frame.png',
  FLOOR_MASKS: './assets/masks/refined-floor-masks.svg',
};

export const SCENE_DIMENSIONS = {
  WIDTH: 1280,
  HEIGHT: 720,
  VIEWBOX: '0 0 1280 720',
};

export const NAV_ITEMS = [
  { id: 'residences', label: 'Residences', phase: 2 },
  { id: 'amenities', label: 'Amenities', phase: 2 },
  { id: 'experience', label: 'The Experience', phase: 2 },
  { id: 'about', label: 'About', phase: 2 },
];
