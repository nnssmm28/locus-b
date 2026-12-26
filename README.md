# LOCUS B.
A mobile-first personal planner for work, research, everyday life, and reflection.

Version 2.1.1 — encrypted local-first personal planner

## Open it in Visual Studio Code (Windows)

1. Extract the ZIP archive to a folder on your computer.
2. Open Visual Studio Code.
3. Choose **File → Open Folder** and select the extracted `locus` folder (the one containing `index.html`).
4. In the Explorer, right-click `index.html` and choose **Open with Live Server**. If there is no such option, install the free Live Server extension first, or use the local server method below.
5. The app opens in your browser. Create your own passphrase on the welcome screen. Then start with the navigation tabs, or use the circular + button.

Do **not** open the HTML by double-clicking it in File Explorer. JavaScript modules and installable app features require an HTTP(S) server.

Alternative local server (if you already have Python installed): open a terminal inside the locus folder and run `python -m http.server 8000`. Open `http://localhost:8000`.

No build process, external JavaScript packages, npm install, or account is needed to run the application. The fonts are included locally.

## Try the app

The initial planner is empty. On its first launch, it requires a passphrase of at least 12 characters. Choose several random words; there is no recovery service. If you want to preview a filled-in version, open **Settings → Try LOCUS B. → Load example data**. This adds clearly fictional sample entries. It is available only when your planner has no data.

Once you are finished testing the example data, use **Settings → Privacy & security → Manage privacy & security → Delete all data** to start fresh. Do not use that action after adding important information unless you've exported a backup.

Suggested first test:
- Add a personal task and a work task.
- Give the work task a due date and a project.
- Check that it appears in Today, Plan/Tasks, and the project.
- Complete the task and verify it is no longer an outstanding task in any view.
- Add a calendar event, journal entry, exercise session and meal.
- Change the theme in Settings.
- Close and reopen the same browser address; verify your entries remain.
- Export an encrypted backup (choose a backup passphrase), and try restoring it on an empty test copy.

## Implemented functionality in this preview
- Today dashboard, priorities, schedule, check-in, meals, exercise, tomorrow, low-energy mode
- Plan: daily, weekly, and monthly date navigation; tasks, events, priorities, recurring tasks and events (including yearly events), subtasks, tomorrow preparation
- Work: projects and linked tasks, notes, and reading material; focus timer
- Research library: save URLs/DOIs, filter and search, status, favorites, authors, publication metadata, tags, personal notes and takeaways
- Public Crossref DOI metadata lookup (requires an internet connection; review the retrieved metadata)
- Import ordinary BibTeX entries, export individual or all references, copy citation keys and BibTeX
- Basic citation fields for journal articles, conference papers, books and other resources
- arXiv URLs can be saved and their identifier is included in BibTeX when recognized
- Notes: search, pin, categories, tags, project links, export as TXT, Markdown, and a LaTeX section fragment
- Life: free-form date-based journal, eleven consistent mood choices, well-being, meal and activity logs, weekly review with optional free-text notes, descriptive insights
- Global Quick Add and Search across tasks, events, projects, research and notes
- Two themes, larger text, dashboard preferences
- AES-256-GCM encrypted planner storage in IndexedDB (browser storage fallback if IndexedDB is unavailable), with PBKDF2-HMAC-SHA-256 at 600,000 iterations, a random salt and fresh 96-bit nonce per encryption
- Required first-launch passphrase; existing version 1.1 data migrated in place; automatic lock (default 5 minutes, adjustable to 1/5/15/30), manual lock and passphrase change
- Independent passphrase-encrypted JSON backup and restore; older plaintext backup import; permanent local data reset
- App manifest, custom LOCUS icon, offline service worker, Android share-target handling

## Production installation on Android (after hosting)
The folder is static and can be hosted on a static HTTPS host such as GitHub Pages. Upload the contents of the locus folder, including assets and js subfolders, to the site's published directory. Do not upload private backups or personal data to a public repository.

After the HTTPS URL is working:
1. Open the site on his Android phone in Chrome.
2. Wait until the initial page and local assets have loaded.
3. In the browser menu, choose the available Install app / Add to home screen option.
4. Open the installed LOCUS app and confirm it starts.
5. Test offline launch after the service worker has cached the asset files.
6. From another app or browser, share a public resource URL and see whether LOCUS is offered in the Android share menu. If available, choose it, select Resource / Note / Task, review the information, and save.

The share-target manifest and in-memory service-worker handler are included, but Android's OS integration must be verified on the actual installed device. If the share option is not available, open Quick Add → Resource and paste the URL or DOI. DOI lookup requires internet access and is optional. Shared content is held temporarily in service-worker memory (up to 2 minutes; it can disappear sooner if Android suspends the worker). Unlock promptly; if sharing expires, paste the public resource link manually. Share only public URLs and public excerpts.

## Research and LaTeX workflow
Open a resource, then use **Copy BibTeX**, **Copy citation**, or **Download .bib**. The library can export all saved references at once. A downloaded .bib file can be imported in a LaTeX environment or added to an Overleaf project. Check generated references against the publication before using them in academic work.

The importer handles ordinary literal BibTeX fields. Macro expansion, complex BibTeX expressions, automatic full-text paper scraping, and direct Overleaf/Zotero synchronization are not included. The LaTeX note export is a section fragment to include in a document, not a complete document.

## Updating from version 1.1
Before replacing the old files, make a backup from the old app if any entries matter. That older JSON backup is **unencrypted**; keep it private, never commit it to GitHub. Close all LOCUS tabs and the installed app, replace the source files (including js, assets, manifest and service worker), then reopen the exact same browser URL. Version 2.0 will ask you to create a passphrase and encrypt existing data in place. No entries should be lost when using the same origin, but check them after migration. Keep the old backup until you have verified the new encrypted backup and entries, then securely manage or remove the old copy. Do not open old app code again on the same origin. If the old version appears, close all tabs and relaunch, or unregister the old service worker without clearing site data. A change of website/domain/port creates separate storage: use backup/restore to transfer.

## Storage, privacy and limitations
- No account, tracking scripts, cloud synchronization or planner-data upload. The optional Crossref DOI lookup sends the requested public DOI to Crossref; the hosting provider may see normal website traffic. External links open external websites.
- Local planner entries are encrypted under a key derived from your passphrase using the browser Web Crypto API. Only the salt, algorithm details, nonce and authenticated ciphertext are written by the new app. The active key and plaintext exist in memory when unlocked. Migration overwrites the existing plaintext record, but cannot guarantee forensic erasure of previously unencrypted data or OS/browser backups.
- Use a strong unique passphrase (several random words). There is no reset or recovery service; forgetting it requires deleting the vault or restoring a backup whose passphrase you know. A password manager can help. First-launch protection requires HTTPS or localhost. Keep device and browser updated, use a device screen lock, and trust the host/app code and its updates. Encryption at rest cannot defend against malicious code on the same origin, compromised browser extensions/OS, or someone reading the unlocked planner. This is not an independently security-audited product or an approved DLR data system; do not store confidential employer material.
- Manual lock: toolbar padlock or Settings → Privacy & security → Lock now. Automatic lock defaults to five minutes of inactivity and checks elapsed time when returning to a backgrounded app. Browser/OS suspension can delay timers. Unsaved editor drafts are discarded on lock; saved entries persist. The encrypted focus session deadline is retained so a long focus timer can finish across a lock; completion is recorded on next unlock. Phone app-switcher previews may still reveal an unlocked screen.
- Export encrypted backups regularly using a separate passphrase. Save both file and passphrase somewhere safe. Restoring replaces entries after confirmation and retains the current vault passphrase. Prior exports retain their old password. Clipboard, note and BibTeX exports are plaintext by design. Do not upload backups to a public repository. Clearing browser site data, some uninstalls, or storage eviction can erase the planner.
- Delete all data removes the local active vault and settings, and requires typing DELETE. Forgot-passphrase reset also removes the local vault. Exported backups and other devices are not affected. This is logical deletion, not guaranteed forensic erasure.
- Data is scoped to browser origin and device; the same hosted address on another device creates an independent planner. Use a dedicated, trusted origin if possible. The app uses an exclusive tab lock on supported browsers, with a stored-record conflict check to reduce accidental overwrites. Use one active tab only.
- Push notifications, external calendar sync, cloud sync, document/PDF attachments and live Overleaf integration are not implemented.
- Recurring task completion creates the next occurrence. Each chain gets a stable series ID, including existing linked completions from older versions. Calendar dots indicate unfinished scheduled tasks or events, never completed tasks alone. The trash icon beside each task offers skipping an outstanding occurrence, stopping all remaining repetitions while keeping completed history, or deleting the whole recurring series. Setting Repeat to None also stops future repetitions after confirmation. Separate series with the same title remain separate. Recurring events are series; edits/deletion affect the entire series. Yearly events recur on the same month and day; February 29 appears on February 28 in non-leap years.
- Journal and weekly review each use a single free-text field. Previously saved responses to the old prompts are combined into the corresponding text field on load. Existing mood labels (including Good) remain readable and selectable for their saved dates.
- The service worker caches the app shell, not planner entries or Crossref responses. Close all old tabs when upgrading so the new worker can activate. Do not clear site data just to refresh the code.

## Project structure
```
locus/
  index.html              App shell
  styles.css              Responsive design; Nordic Navy and Midnight Red
  manifest.webmanifest    PWA configuration and share target
  sw.js                   Offline cache and incoming Android shares
  assets/
    fonts/                Local open-source Lora and Cormorant Garamond fonts and licenses
    icons/                App icons
  js/
    app.js                Navigation, actions, editors and persistence calls
    data.js               Encrypted storage, dates, validation and citation exports
    vault.js              Web Crypto passphrase derivation and authenticated encryption
    privacy.js            Welcome, lock and security form templates
    views.js              Screen templates
    forms.js              Forms and editors
    icons.js              Interface icons
    bibimport.js          Basic BibTeX importer
    demo.js               Optional fictional example data
  tests/                  Automated checks
  package.json            Optional Node test script; no runtime dependencies
```

## Verification
Run `npm test` from the locus folder with Node 24 or newer. Automated tests cover yearly event recurrence, calendar dots, recurring task series deletion and undo, journal/review migration, consistent mood choices, existing screens, editors, input escaping, encryption/migration, tamper and wrong-passphrase rejection, changing passphrases, deletion, and a simulated UI workflow. The optional `tests/browser-check.cjs` requires Playwright and a working Chromium executable (set CHROMIUM to its path). The actual Chromium executable was unavailable in the build environment, so real Chrome rendering, IndexedDB/service-worker behavior on Android, the OS share sheet and live DOI lookup must still be verified on the target device before gifting. No independent security audit has been performed.

Font licenses are in assets/fonts. LOCUS B. uses the bundled open-source Cormorant Garamond and Lora families.
