// The promo video page (public/promo.html): a video with play controls, both files present, and no scripts.
import { describe, expect, it } from 'vitest';

const pages = import.meta.glob('../../public/promo.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const html = Object.values(pages)[0] || '';
const files = Object.keys(import.meta.glob('../../public/*.{mp4,png}'));

describe('the promo video page', () => {
  it('plays the video with voice, with controls, and offers the quiet one', () => {
    expect(html).toMatch(/<video controls[^>]*poster="promo-poster.png"/);
    expect(html).toContain('<source src="ghumo-india-promo.mp4" type="video/mp4">');
    expect(html).toContain('href="ghumo-india-promo-no-voice.mp4"');
  });
  it('has its files, and runs no scripts', () => {
    for (const f of ['ghumo-india-promo.mp4', 'ghumo-india-promo-no-voice.mp4', 'promo-poster.png']) expect(files.some((x) => x.endsWith('/' + f)), f).toBe(true);
    expect(html).toContain("media-src 'self'");
    expect(html).not.toMatch(/<script/i);
  });
});
