import { shapes } from './photos.js';
import { load_settings, save_settings, save_photo } from './store.js';

export const tones = {
  marshmallow: { light: 91, black: 8, contrast: 25, color: 62, warmth: 0, clean: 80 },
  sugar: { light: 96, black: 12, contrast: 10, color: 58, warmth: 0, clean: 95 },
  moonlight: { light: 85, black: 10, contrast: 20, color: 45, warmth: -6, clean: 65 },
  vanilla: { light: 92, black: 14, contrast: 5, color: 70, warmth: 7, clean: 60 },
  inkpot: { light: 91, black: 7, contrast: 35, color: 0, warmth: 0, clean: 80 },
};

export const settings = {
  tone: { ...tones.marshmallow },
  shape: '3:4',
  user: '',
  name: '',
  bio: '',
  followers: '',
  following: '',
  face: '',
};

const saved = load_settings();
for (const key in settings) {
  if (typeof saved[key] !== typeof settings[key]) continue;
  settings[key] = key === 'tone' ? { ...settings.tone, ...saved.tone } : saved[key];
}
if (!(settings.shape in shapes)) settings.shape = '3:4';

export const photos = [];

export const keep = () => save_settings(settings);
export const keep_order = () => Promise.all(photos.map(save_photo));
