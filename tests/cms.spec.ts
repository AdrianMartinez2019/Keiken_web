import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { embedUrl, imageUrls, mapContent } from '../scripts/cms/map.mjs';

const raw = JSON.parse(readFileSync('tests/fixtures/sanity-result.json', 'utf8'));

test.describe('CMS mapping (Sanity → site content)', () => {
  const { content, problems } = mapContent(raw);

  test('projects: complete ones mapped, broken ones skipped with a warning', () => {
    expect(content.projects.map((p) => p.slug)).toEqual(['fixture-film']);
    expect(problems).toEqual([expect.stringContaining('"Broken"')]);
    const p = content.projects[0];
    expect(p.video).toBe('https://player.vimeo.com/video/123456789?dnt=1');
    expect(p.results).toEqual([{ value: '3 days', label: 'Shoot to delivery' }]);
    expect(p.cover.alt).toBe('Fixture cover');
    expect(p.gallery[0].ratio).toBe('1200/1600');
  });

  test('cover: crop rect, 4:3 around the hotspot, modern formats, responsive widths', () => {
    const u = new URL(content.projects[0].cover.src!);
    expect(u.searchParams.get('rect')).toBe('0,0,2000,1350');
    expect(u.searchParams.get('ar')).toBe('4:3');
    expect(u.searchParams.get('fp-x')).toBe('0.3');
    expect(u.searchParams.get('auto')).toBe('format');
    expect(content.projects[0].cover.srcSet).toMatch(/w=480 480w, .*w=1600 1600w$/);
    expect(imageUrls({ asset: { url: 'https://cdn.sanity.io/x.jpg', w: 300, h: 200 } })!.srcSet).toBe('https://cdn.sanity.io/x.jpg?auto=format&q=75&w=300 300w');
  });

  test('clients, testimonials, posts', () => {
    expect(content.clients).toEqual([
      { name: 'Fixture Co', logo: expect.stringContaining('logo-200x100.svg'), color: expect.stringContaining('logo-color'), aspect: 2 },
    ]);
    expect(content.testimonials[0].quote).toBe('Fast and great.');
    expect(content.posts[0].cover).toEqual({ label: 'Post cover', alt: 'Fixture Post' });
    expect(content.posts[0].body.map((b) => b.type)).toEqual(['p', 'h2', 'quote', 'image']);
    expect(content.posts[0].body[0]).toEqual({ type: 'p', text: 'Hello world.' });
  });

  test('video links become privacy-friendly embeds', () => {
    expect(embedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(embedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(embedUrl('https://vimeo.com/123/abcdef')).toBe('https://player.vimeo.com/video/123?h=abcdef&dnt=1');
    expect(embedUrl('https://vimeo.com/123456789')).toBe('https://player.vimeo.com/video/123456789?dnt=1');
    expect(embedUrl('https://player.vimeo.com/video/123?h=abcdef')).toBe('https://player.vimeo.com/video/123?h=abcdef&dnt=1');
    expect(embedUrl('https://example.com/x')).toBeUndefined();
  });
});
