import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Icons are generated once from public/icon.svg with `npm run icons` and committed.
const background = '#0F766E';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background } },
  },
  images: ['public/icon.svg'],
});
