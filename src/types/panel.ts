export type FeatureKey =
  | 'autoHeadshot'
  | 'aimbot'
  | 'esp'
  | 'wallhack'
  | 'aimLock'
  | 'headshotMode'
  | 'enemyDetection'
  | 'playerInformation'
  | 'sensitivitySettings'
  | 'hudCustomization';

export type FeatureState = Record<FeatureKey, boolean>;

export interface FeatureDefinition {
  key: FeatureKey;
  title: string;
  category: 'Targeting' | 'Visuals' | 'Calibration';
  description: string;
}

export interface SensitivityConfig {
  general: number;
  redDot: number;
  scope2x: number;
  scope4x: number;
  sniperScope: number;
  freeLook: number;
}

export type CrosshairStyle = 'cross' | 'dot' | 'tactical' | 'diamond';
export type HudAccent = 'crimson' | 'amber' | 'ice';

export interface HudConfig {
  crosshairStyle: CrosshairStyle;
  hudAccent: HudAccent;
  hudOpacity: number;
  hudScale: number;
  showMiniRadar: boolean;
}

export interface PlayerProfile {
  callsign: string;
  clanTag: string;
  region: string;
  rankTitle: string;
  activePreset: 'Balanced' | 'Rush' | 'Sniper' | 'Custom';
}

export const FEATURE_LIST: FeatureDefinition[] = [
  {
    key: 'autoHeadshot',
    title: 'Auto Headshot',
    category: 'Targeting',
    description: 'Simulates upper-hitbox reticle bias in the training preview.',
  },
  {
    key: 'aimbot',
    title: 'Aimbot',
    category: 'Targeting',
    description: 'Simulates smooth target-tracking reticle guidance on hover.',
  },
  {
    key: 'esp',
    title: 'ESP',
    category: 'Visuals',
    description: 'Renders simulated bounding frames around arena targets.',
  },
  {
    key: 'wallhack',
    title: 'Wallhack',
    category: 'Visuals',
    description: 'Displays translucent target silhouettes behind cover blocks.',
  },
  {
    key: 'aimLock',
    title: 'Aim Lock',
    category: 'Targeting',
    description: 'Visualizes magnetic reticle lock arcs on the nearest target.',
  },
  {
    key: 'headshotMode',
    title: 'Headshot Mode',
    category: 'Targeting',
    description: 'Highlights critical head-zone markers inside the viewport.',
  },
  {
    key: 'enemyDetection',
    title: 'Enemy Detection',
    category: 'Visuals',
    description: 'Enables directional proximity radar alerts in the preview.',
  },
  {
    key: 'playerInformation',
    title: 'Player Information',
    category: 'Visuals',
    description: 'Shows simulated distance and health telemetry on targets.',
  },
  {
    key: 'sensitivitySettings',
    title: 'Sensitivity Settings',
    category: 'Calibration',
    description: 'Applies custom pointer sensitivity curves to the preview.',
  },
  {
    key: 'hudCustomization',
    title: 'HUD Customization',
    category: 'Calibration',
    description: 'Applies custom crosshair geometry, accent, and overlay scale.',
  },
];

export const DEFAULT_FEATURES: FeatureState = {
  autoHeadshot: true,
  aimbot: false,
  esp: true,
  wallhack: false,
  aimLock: false,
  headshotMode: true,
  enemyDetection: true,
  playerInformation: true,
  sensitivitySettings: true,
  hudCustomization: true,
};

export const DEFAULT_SENSITIVITY: SensitivityConfig = {
  general: 92,
  redDot: 86,
  scope2x: 78,
  scope4x: 68,
  sniperScope: 54,
  freeLook: 75,
};

export const DEFAULT_HUD: HudConfig = {
  crosshairStyle: 'tactical',
  hudAccent: 'crimson',
  hudOpacity: 90,
  hudScale: 100,
  showMiniRadar: true,
};

export const DEFAULT_PROFILE: PlayerProfile = {
  callsign: 'NIMO_PRO',
  clanTag: 'RED-VII',
  region: 'BD / SG',
  rankTitle: 'Grandmaster IV',
  activePreset: 'Balanced',
};
