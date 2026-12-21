# Keiken website

**Production domain** is [www.keiken.pl](https://www.keiken.pl/) in the **keiken** Vercel team’s **keiken-placeholder** project. Keep `keiken.pl` redirecting to `www.keiken.pl` and preserve Google Workspace DNS records.

**Production deploys automatically from `AdrianMartinez2019/Keiken_web` on `main`.** GitHub Actions checks each change independently. Check the current deployment in the existing Keiken project and verify the live pages after a save.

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

[Work](https://www.keiken.pl/work) lists **15 bilingual projects**. Use the editor at `/admin` to update the English and Polish content together. Both languages are prerendered. Unprefixed URLs serve Polish. The [English homepage](https://www.keiken.pl/en) and every English inner page use the `/en` prefix. Switching languages keeps the same page, query and fragment. Browser preferences do not override these URLs.

The Featured work screen selects six projects. The launch selection is below. The public gallery initially shows nine images for sets with more than twelve. The viewer opens the full set with swipe, arrow keys and bilingual captions.

| Position | Client | Project |
| --- | --- | --- |
| Lead | AmRest | House of Iconic Brands |
| Tile 1 | Burger King | Real Fame |
| Tile 2 | Grupa Żywiec | Inside the Breweries |
| Tile 3 | Lincoln Electric | Product Films |
| More projects 1 | Porsche | Creative Talks |
| More projects 2 | Stock Spirits Group | Team Portraits |

Stock Spirits Group is the photo-only gallery. The other 14 projects use native video players with optimized MP4s in `public/video/projects/`, served at `/video/projects/<slug>.mp4`. The homepage showreel is separate. The film paths, posters and project photos are managed in the editor.

The source Vimeo films are private. Never embed them or publish Drive links. Keep raw originals out of Git and deployment uploads.

## CMS

Keiken Studio edits `content/website.json`. The website uses that file for the pre-rendered pages, translations, search metadata and client-side routing. Leave `SANITY_PROJECT_ID` unset. The old Sanity import contains prototype content that would override parts of the website.

### Editing locally

1. Run `npm run dev` and open `/admin` on the local address shown by Vite. Only loopback requests are accepted. This mode does not use a password or contact GitHub.
2. Choose a page or collection. EN and PL change the text you are editing. Media, order and business details are shared. Save both translations together. Keep variables such as `{count}`, `{year}` and `{email}` intact.
3. Choose a cover from the image library or upload a JPEG, PNG, AVIF or WebP. The editor creates a WebP up to 2.8 MB. Files are written immediately. Removing a reference leaves the file in place. Use an already optimized site MP4 or import a film locally with FFmpeg and FFprobe installed. The private Vimeo library is separate.
4. Use Preview to check the unsaved version in a new tab. Drafts are stored in this browser. Undo or discard a draft before saving if needed. Reviewing and saving writes all changed sections together. A version conflict means another editor has saved changes, so keep a copy of your edits and reload before trying again.
5. Local saves update the development site and files in this checkout. Check the changes and include any new optimized media when publishing. The browser draft is local to your device.

### Hosted editor

The Vercel editor stays locked until both secrets below have been added as sensitive runtime variables in the client project and the site has been deployed again. Never prefix them with VITE_. Do not reuse an account password, build token or temporary delivery key.

| Variable | Setting |
| --- | --- |
| `CMS_PASSWORD` | Unique editor password of at least 16 characters |
| `CMS_GITHUB_TOKEN` | Fine-grained GitHub token limited to `AdrianMartinez2019/Keiken_web`, with repository Contents read and write permissions |

The editor uses an eight-hour session. Changing either secret invalidates existing sessions on the next deployment. Image uploads create public files under `public/uploads/` immediately. The Save to GitHub confirmation commits only the bilingual website document to `main`. Never upload confidential material.

### Users and access

The owner signs in with the Studio password. Use **Users → Add editor** to issue an email and a generated password to each person. Copy the details before closing the dialog and share them privately. No email is sent automatically. Editors use **Sign in as editor**. They can publish content and upload media. Only the owner can create accounts, reset passwords or remove users. Password resets and account removal invalidate that editor's sessions on their next request.

Keep the private `keiken-studio-users` store connected to the Production environment with the `USERS` prefix. The server uses project identity and the `USERS_STORE_ID` setting. It reads the private directory without CDN caching and uses conditional writes. Editor credentials are salted scrypt hashes. Sign-in cookies are valid for eight hours. Updating accounts does not trigger website builds. On localhost the directory is temporary and resets when the dev server restarts.

### Uploading films online

In [Studio](https://www.keiken.pl/admin), use **Homepage → Film & posters** to upload the main MP4 first. That clears the previous alternate cuts. Add an optional mobile version, update the still posters, then choose **Preview** and **Save changes → Save to GitHub**. For project films, open **Projects → client → Film → Upload MP4**. The project cover doubles as a poster.

The browser loads the converter only after a file is chosen. It accepts MP4 inputs up to 300 MB, prepares fast-start web copies, strips hero audio and retains project audio. Output limits are 25 MB per hero and 80 MB per project. Use a current browser with WebCodecs for resizing or re-encoding. For a browser without that capability, export a smaller H.264 MP4 with AAC audio before uploading.

Keiken's public Vercel Blob store `keiken-studio-films` connects to `keiken-placeholder` via Vercel project identity. Keep the connection's `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY` environment variables. The signed-in editor requests a short-lived upload URL for one MP4, with an enforced size limit and no overwrite access. Only the resulting public media URL is saved in Git. Uploaded web copies are readable immediately by URL and remain in storage after a draft is discarded or a different film is chosen. Check all published and in-progress uses before removing unused copies from storage. If migrating stores, update the permitted origin in `src/film-store.json` and the media policies in `vercel.json`, `public/.htaccess` and `deploy/nginx.conf`.

The existing Vercel project builds from `AdrianMartinez2019/Keiken_web` on `main`. A successful save or image upload starts a deployment. Monitor it in Vercel and verify the live result. The test suite includes checks for the initial editorial selection and copy. Update those expectations as approved campaigns change.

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
