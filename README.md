# Keiken website

**Production** runs on [www.keiken.pl](https://www.keiken.pl/) in the **keiken** Vercel team’s **keiken-placeholder** project. Keep `keiken.pl` redirecting to `www.keiken.pl` and preserve Google Workspace DNS records.

**Pushing to `origin/main` does not deploy the client site.** Vercel is connected to a different repository. GitHub Actions runs checks here. Deploy the reviewed source to the existing client project and verify its preview before promotion.

## Development

Use Node 24 to match CI. This React and TypeScript site uses Vite to prerender each route.

```sh
npm ci
npx playwright install chromium
npm run dev       # http://localhost:5173
npm run lint
npm test          # Production build and Playwright tests
npm run build     # Build dist/ without tests
npm run serve     # Inspect dist/ at http://localhost:4174
```

## Portfolio and languages

[Work](https://www.keiken.pl/work) lists **15 bilingual projects**. Edit `src/content/projects.ts` and `projects.pl.ts` together. Interface copy lives in `src/i18n/`. English is prerendered. Switching to Polish keeps the same URL and saves the choice in browser storage under `keiken.lang`.

The `homeProjects` list in `projects.ts` selects six projects in this order.

| Position | Client | Project |
| --- | --- | --- |
| Lead | Burger King | Real Fame |
| Tile 1 | Porsche | Creative Talks |
| Tile 2 | Grupa Żywiec | Inside the Breweries |
| Tile 3 | Lincoln Electric | Product Films |
| More projects 1 | AmRest | House of Iconic Brands |
| More projects 2 | Stock Spirits Group | Team Portraits |

Stock Spirits Group is the photo-only gallery. The other 14 projects use native video players with optimized MP4s in `public/video/projects/`, served at `/video/projects/<slug>.mp4`. The homepage showreel is separate. Project WebPs are mapped in `src/content/portfolio-images.json`.

The source Vimeo films are private. Never embed them or publish Drive links. Keep raw originals out of Git and deployment uploads.

## CMS

Leave `SANITY_PROJECT_ID` unset to use the reviewed local content. Enabling Sanity replaces the portfolio, clients, posts and testimonials at build time. The earlier dataset contains prototype material. With no published articles, `/blog` returns 404.

## Contact email

Leave `VITE_CONTACT_ENDPOINT` unset on Vercel to use `/api/contact`. Configure these variables in the client project’s Production environment and any preview that needs email.

| Variable | Setting |
| --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | Full address of the sending Google Workspace account |
| `SMTP_PASS` | Google App Password stored as a sensitive variable |
| `CONTACT_TO` | Receiving inbox, defaults to `hello@keiken.pl` |
| `CONTACT_FROM` | Defaults to `SMTP_USER`. Use only a verified sending alias for an override. |
| `ALLOWED_ORIGINS` | `https://keiken.pl,https://www.keiken.pl` |

Enable 2-Step Verification on the sender account and enter its App Password directly in Vercel. Leave `CONTACT_DRY_RUN` unset in production. Redeploy after changes.

Missing SMTP settings trigger a 503 and a localized email draft that the visitor must send manually. Local static builds also use this fallback. Automated tests use a fake mail transport.

## Release checks

- Keep `SITE_URL` unset or set it to `https://www.keiken.pl`. Check the canonical tags, [robots.txt](https://www.keiken.pl/robots.txt), all 20 [sitemap](https://www.keiken.pl/sitemap.xml) URLs, and a real 404 for unknown paths.
- Check both languages at 375px and desktop widths. Verify all six homepage projects, playback and seeking on all 14 films, the gallery and form validation.
- Confirm delivery and Reply-To with an authorized test inbox. Record the deployment URL and retain the previous release for rollback.
