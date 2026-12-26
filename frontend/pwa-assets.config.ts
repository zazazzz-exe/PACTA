import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the installed-app icons (64, 192, 512, maskable 512, apple-touch 180) from the
// simplified PACTA mark: a white P on a flat orange rounded square. The full
// logo blurs at small sizes, so it is never used for icons (docs/brand/BRAND.md).
// Maskable and apple-touch icons fill the corners with the same orange, and the
// P sits inside the maskable safe zone, so no padding is added.
const orange = '#FF5F1F';
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // favicons: none. The tab icons are the cube, committed in public/.
    transparent: { ...minimal2023Preset.transparent, padding: 0, favicons: [] },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: orange } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: orange } },
  },
  images: ['public/pacta-icon.svg'],
});
