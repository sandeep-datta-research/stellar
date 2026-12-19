export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

export interface EqPreset {
  name: string;
  category: 'Standard' | 'AutoEq';
  bands: number[];
  preamp: number;
}

export const EQ_PRESETS: EqPreset[] = [
  { name: 'Flat', category: 'Standard', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], preamp: 0 },
  { name: 'Bass Boost', category: 'Standard', bands: [6, 5, 3.5, 1.5, 0, 0, 0, 0.5, 1, 1.5], preamp: -2 },
  { name: 'Vocal', category: 'Standard', bands: [-2, -1.5, -1, 1, 3.5, 4, 3, 1.5, 0.5, -0.5], preamp: -1.5 },
  { name: 'Electronic', category: 'Standard', bands: [5, 4, 1.5, 0, -1.5, 0.5, 2.5, 4, 4.5, 3.5], preamp: -2 },
  { name: 'Rock', category: 'Standard', bands: [4, 3, 1.5, -0.5, -1.5, 0.5, 2.5, 3.5, 4, 3], preamp: -1.5 },
  { name: 'Jazz', category: 'Standard', bands: [2.5, 2, 1, 1.5, -1, -1, 0, 1.5, 2.5, 3], preamp: -1 },
  { name: 'Pop', category: 'Standard', bands: [-1, 1.5, 3, 3.5, 2, 0, -0.5, 1, 2, 2.5], preamp: -1 },
  { name: 'Air & Sparkle', category: 'Standard', bands: [0, 0, 0, 0, 0, 0.5, 1.5, 3, 5, 6], preamp: -2 },
  { name: 'Late Night', category: 'Standard', bands: [3, 2, 0.5, -0.5, -1, 0.5, 1, -1, -2, -3], preamp: -1 },
  { name: 'Harman 2019', category: 'AutoEq', bands: [4.2, 3.6, 2.1, 0.4, -0.6, 0.2, 1.8, 3.1, 2.4, 0.8], preamp: -2.2 },
  { name: 'Sony WH-1000XM5', category: 'AutoEq', bands: [-1.5, -3.2, -3.8, -1.6, 0.8, 1.4, 2.8, 1.2, 2.6, 1.5], preamp: -1.8 },
  { name: 'AirPods Pro 2', category: 'AutoEq', bands: [1.2, 0.6, -0.8, -1.2, 0.4, 1.6, 2.2, 1.0, 2.8, 2.0], preamp: -1.5 },
  { name: 'Sennheiser HD 600', category: 'AutoEq', bands: [4.8, 3.2, 1.0, -0.5, -0.8, 0.0, 0.4, 1.2, 1.8, 2.2], preamp: -2.5 },
];
