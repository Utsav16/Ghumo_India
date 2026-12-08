// The privacy page (public/privacy.html), which Google's sign-in setup links to: it must exist, cover what the app
// really does, run no scripts, and publish no personal contact details.
import { describe, expect, it } from 'vitest';

const pages = import.meta.glob('../../public/privacy.html', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const html = Object.values(pages)[0] || '';

describe('the privacy page', () => {
  it('exists and covers accounts, the AI planner and deleting your account', () => {
    expect(html).toContain('<title>Privacy · Ghumo India</title>');
    for (const words of ['row-level security', "Google's Gemini API", 'Delete my account', 'Supabase database', 'No ads']) expect(html).toContain(words);
  });
  it('runs no scripts and shows no email address', () => {
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});
