# Janibul Bashir — homepage

All content lives in `data/*.json`. The HTML pages are empty shells; `script.js` fills them in.

**Easiest way to update content: double-click `edit-site.bat` (Windows) or `edit-site.command` (Mac).** It opens a website editor in the browser (http://localhost:8766/admin/) with forms for every page: news, papers, students, courses and lectures, talks, settings. Press **Save** and the changes are written into `data/*.json`. The previous version of each file is kept in `admin/backups/` and can be restored with **History**. Files uploaded through the editor (PDFs, slides, photo, CV) go into `files/`. The editor needs Python 3 and works only on your own computer: anywhere else (the `open-site` preview, or a web server) `admin/` shows only "Not Found", and on Apache servers `admin/.htaccess` blocks the folder completely. Still, there's no need to upload `admin/` or the `edit-site` launchers to the web server.

**To edit the JSON files by hand, see [GUIDE.md](GUIDE.md)**: a step-by-step guide with copy-paste examples for papers, news, students, courses, talks and more.

| Page | Data file |
|---|---|
| every page (name, photo, profile links, menu, contact, "last updated") | `data/site.json` |
| `index.html` (numbered sections: About, News, Research, Teaching, Students, Education &amp; Experience, Awards, Service, Contact) | `data/home.json` |
| `publications.html` | `data/publications.json` |
| `projects.html` (patents, funded projects) | `data/projects.json` |
| `teaching.html` (courses by academic year) | `data/teaching.json` |
| `course.html?id=...` (one page per course: information, announcements, schedule, textbooks) | `data/teaching.json` |
| `students.html` | `data/students.json` |
| `talks.html` | `data/talks.json` |

## Common edits

- **News item:** add `{ "date": "2026-10", "text": "..." }` at the top of `news` in `home.json`.
- **Paper:** add an object to `papers` in `publications.json`. `type` decides the section: `"conference"`, `"journal"`, `"book"` (books and chapters), `"preprint"` or `"thesis"`. Papers are grouped by `year` and numbered automatically per section, counting down so the newest has the highest number: C13 … C1 (conference), J17 … J1 (journal), B (books and chapters), P (preprints). The letter is the section's `prefix` in `sections`; change it there. Each entry can be linked directly, e.g. `publications.html#j5`. Names listed in `highlightAuthors` (site.json) are shown in bold. Optional fields: `"links": [{ "label": "DOI", "url": "..." }, { "label": "pdf", "url": "..." }]`, `"award": "Best Paper"` (highlighted badge), `"badge": "Poster"` (plain badge), `"abstract": "..."` (shown behind an "abstract" toggle). Entries with a `"source"` note were added from DBLP/Crossref/ORCID and were not on the previous website; check them and delete the note.
- **Student:** add `{ "name": "...", "topic": "...", "year": "...", "url": "", "note": "" }` to a group's `members` in `students.json`. Groups are Ph.D. / Masters / Bachelors / Project staff (under "Current Students") and Ph.D. / M.Tech. theses and B.Tech. projects (under "Alumni"); each group's `category` decides which. Alumni can have `"now": "current position"`. Empty groups are hidden.
- **Talk:** add `{ "section": "invited", "title": "...", "venue": "...", "date": "2025-03", "place": "City", "links": [{ "label": "slides", "url": "..." }] }` to `talks` in `talks.json`. Sections: `recorded`, `invited`, `conference`.
- **Placeholders:** text written in `[square brackets]` and entries with `"placeholder": true` are shown greyed out. They stand in for details not yet available (students, talks, the Ph.D. thesis title, reviewer roles). Replace the text and delete `"placeholder": true` when the real details are known.
- **Courses** (`teaching.json`): `courses` has one entry per course per semester. The Teaching page lists them by academic year (the newest year as "2026-27 Courses", older ones under "Prior Year Courses"), and each title links to that course's own page, `course.html?id=<id>`.
  - Required: `id` (unique, e.g. `"itt303-autumn-2027"`), `title`, `session` (`"Autumn"`/`"Spring"`), `year`, `academicYear` (`"2027-28"`).
  - Shown on the course page when present: `code`, `institute`, `instructor`, `days`, `venue`, `description`, `overview`, `prerequisites`, `playlist` (`{ "label", "url" }`), `announcements` (`{ "text", "url", "label" }`), `textbooks` (`{ "type", "title", "author" }`), `references` (`{ "text", "url", "label" }`).
  - The schedule is `units`: `[{ "title": "Processor Pipelining", "reference": "TB-Chapter 9", "lectures": [{ "no": 1, "topic": "...", "date": "2027-08-04", "links": [{ "label": "slides", "url": "..." }, { "label": "video", "url": "..." }] }] }]`. Without `units` the page shows a "to be added" placeholder.
  - If a course has its own external website, add `"website": "https://..."` and the Teaching page links there instead.
  - To add a new semester, copy an entry (`_example_course` shows all fields), give it a new `id`, and change the term and lectures.
  - `playlists` are the full YouTube lecture playlists; `videos` are short tutorial videos.
- **CV:** put a link (e.g. `"cv": "cv.pdf"`) in `site.json` and a "CV →" link appears on the home page and the publications page.
- **Menu:** edit `nav` in `site.json`.

Text may contain simple HTML such as `<i>`, `<b>`, `<a href="...">`. Write `&` as `&amp;`. Keep the JSON valid: double quotes, commas between items, no comma after the last item.

## Viewing locally

Browsers block loading JSON from a page opened directly from disk, so use the launcher instead of double-clicking `index.html`. It starts a small local server and opens the site at http://localhost:8765. Close its window to stop it. Python 3 must be installed.

- **Windows:** double-click `open-site.bat`.
- **macOS:** double-click `open-site.command`. The first time only, macOS may need it marked as runnable: in Terminal, run `chmod +x open-site.command` in this folder. If macOS says it is from an unidentified developer, right-click it → Open.
- **Linux:** run `sh open-site.command`.

Or by hand: `python -m http.server 8000`, then open http://localhost:8000.

On a real web host (GitHub Pages, the institute server) none of this is needed. Upload the folder as-is; the launcher files can be left out.
