import { it, expect } from 'vitest';
import { paginatedRows, sitemapXML } from './sitemap';
it('includes all pages of public content', async () => { const rows = await paginatedRows(async offset => ({ data: offset < 4 ? [offset, offset + 1] : [], error: null }), 2); expect(rows).toEqual([0,1,2,3]); });
it('does not serve partial content after a later query failure', async () => { await expect(paginatedRows(async offset => offset ? { data: null, error: 'denied' } : { data: [1,2], error: null }, 2)).rejects.toThrow(); });
it('omits lastmod without page-specific timestamps', () => { const xml = sitemapXML('https://bead-and-blush-boutique.lovable.app', [{ path: '/' }]); expect(xml).not.toContain('lastmod'); });