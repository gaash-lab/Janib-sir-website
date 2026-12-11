# Updating the website

This guide shows how to add or change content on the website: papers, news, students, courses, talks and so on. You don't need to know any programming. Everything on the site comes from a few text files in the `data/` folder. Edit those files, save them, and the pages update.

You will never need to edit `index.html`, `script.js` or `style.css` for content changes.

---

## 0. The easiest way: the website editor

You don't have to edit the files by hand. The editor gives you forms for everything in this guide.

1. Double-click **`edit-site.bat`** (Windows) or **`edit-site.command`** (Mac). A black window opens, and the editor opens in your browser at http://localhost:8766/admin/. Python 3 must be installed.
2. Pick a page on the left (Site settings, Home page, Publications, Patents & projects, Students, Talks, Teaching) and change what you need. Click an entry to open it. The arrows reorder entries, ⧉ duplicates one and ✕ deletes it.
3. Press **Save** (or Ctrl+S). Then **View page ↗** shows the result on the site.
4. Close the black window when you're done.

Useful features:

- **Upload…** next to a link uploads a PDF, slides or an image from your computer into the `files/` folder and fills in the link.
- **New semester** on a course copies it for the next year. It sets the new year, academic year and page ID, and clears the announcements and lecture dates.
- **Move to…** on a student moves them to another group, for example from Ph.D. Students to Ph.D. Theses when they graduate.
- **History** lists earlier versions of a file. Before every save, the editor keeps the previous version (the last 50 per file, in `admin/backups/`). Load one and press Save to go back to it.
- **Edit as text** shows the raw file for anything the forms don't cover.
- Type `&` normally. The editor stores it as `&amp;` for you. The **B**, **I** and **Link** buttons add bold, italics and links.
- "Last updated" is set to the current month automatically when you save. You can turn this off under Site settings.

When you publish, upload the `data/` folder, plus `files/` if you uploaded anything. There's no need to upload `admin/` or the `edit-site` files: the editor only works on your own computer. If they're uploaded by mistake, the editor page just shows "Not Found".

The rest of this guide explains the files themselves, in case you prefer to edit them by hand.

---

## 1. Before you start

### Which file holds what

| To change… | Edit this file |
|---|---|
| Name, photo, profile links, menu, address, email, "Last updated" date | `data/site.json` |
| Home page: About, News, Research, Teaching blurb, Students blurb, Education & Experience, Awards, Service | `data/home.json` |
| Publications | `data/publications.json` |
| Patents and funded projects | `data/projects.json` |
| Courses, course pages, lecture schedules, YouTube playlists | `data/teaching.json` |
| Students and alumni | `data/students.json` |
| Talks | `data/talks.json` |

### Use a proper text editor

Open the files in **VS Code** (free) or Notepad++. Don't use Word, because it changes the quote marks and breaks the file. VS Code also underlines mistakes in red, which helps a lot.

### Preview your changes

1. Double-click **`open-site.bat`** (Windows) or **`open-site.command`** (Mac). The site opens in your browser at http://localhost:8765.
2. Edit and save a file in `data/`.
3. Refresh the browser page to see the change.
4. Close the black window when you're done.

Double-clicking `index.html` directly will **not** work. The browser refuses to load the data files that way, so always use the launcher. Python 3 must be installed for it to work.

---

## 2. The five rules of these files

The data files are written in a format called JSON. It is strict, and one small slip stops the page from loading. These five rules prevent almost every problem:

1. **Text goes in straight double quotes:** `"like this"`. Not single quotes, and not curly “smart” quotes.
2. **Put a comma between items, but not after the last one.**
   ```json
   "authors": ["A. Khan", "B. Shah", "Janibul Bashir"]
   ```
   A comma after `"Janibul Bashir"` would break the file.
3. **Write `&` as `&amp;`**, for example `JKST&amp;IC` or `Teaching &amp; Research`.
4. **If you need a double quote inside text**, use curly quotes (“ ”) or write `\"`.
5. **Every opening bracket needs its closing bracket:** `{ }` and `[ ]`.

The easiest way to add something new is to **copy an existing entry, paste it right below, and change the text.** That way the structure is already correct.

Text can contain simple formatting:

- `<i>italic</i>`
- `<b>bold</b>`
- `<a href="https://...">a link</a>`

### Placeholders

Some details aren't known yet, such as student names, talks and the Ph.D. thesis title. These are shown greyed out on the site. There are two kinds:

- Text in square brackets, such as `"[Student name]"`, is shown grey.
- An entry with `"placeholder": true` is shown grey as a whole.

When you have the real information, replace the text and **delete the `"placeholder": true` line** (and the comma before it, if it was the last field).

---

## 3. Common tasks

### Add a news item

In `data/home.json`, add a line at the **top** of the `news` list:

```json
"news": [
  { "date": "2026-12", "text": "Paper on XYZ accepted at <i>ISCA 2027</i>." },
  { "date": "2024-07", "text": "Patent Granted on Optical NoCs for GPUs." },
```

The date is written as year-month (`2026-12`) and shows as "Dec 2026".

### Add a publication

In `data/publications.json`, copy any paper in the `papers` list and edit it:

```json
{
  "year": 2026,
  "type": "journal",
  "title": "Title of the Paper",
  "authors": ["First Author", "Janibul Bashir", "Third Author"],
  "venue": "IEEE Transactions on Computers, vol. 75, no. 2, pp. 101–115",
  "links": [
    { "label": "DOI", "url": "https://doi.org/10.xxxx/xxxxx" },
    { "label": "pdf", "url": "https://..." }
  ]
},
```

- **`type`** decides the section the paper appears in:

  | `type` | Section | Label |
  |---|---|---|
  | `"conference"` | Conference & Workshop Papers | C |
  | `"journal"` | Journal Articles | J |
  | `"book"` | Books & Book Chapters | B |
  | `"preprint"` | Preprints | P |
  | `"thesis"` | Thesis | (no number) |

- **Numbering (C14, J18, …) is automatic.** Papers are sorted by year and numbered newest-first within each section. Don't type numbers yourself, and don't worry about where in the list you paste the paper.
- **Bold name:** any author spelled exactly as in `highlightAuthors` in `site.json` (currently "Janibul Bashir" and "J. Bashir") is shown in bold. If a paper spells the name differently, either use one of those spellings or add the new spelling to that list.
- **Optional extras:**
  - `"award": "Best Paper Award"` adds a highlighted badge.
  - `"badge": "Poster"` adds a plain grey badge (e.g. Workshop, Poster, Book chapter).
  - `"abstract": "..."` adds an "abstract" link that expands the abstract.
- **`links`** can hold any labels you like (`DOI`, `pdf`, `arXiv`, `code`, `slides`). Leave it empty as `"links": []` if there are none.
- **When a preprint is published**, change its `type` (e.g. to `"journal"`), update `venue` and `year`, and add the DOI link.

**Papers marked "Added from DBLP…":** 14 papers were found on DBLP/Crossref but were not on the old website. Each has a `"source"` line. After checking that a paper is correct, delete its `"source"` line. If a paper should not be listed, delete the whole entry.

**Ph.D. thesis:** the thesis entry at the end of the list has a placeholder title. Replace `"[Ph.D. thesis title]"` with the real title, delete `"placeholder": true`, and optionally add a link to Shodhganga or the IIT Delhi repository in `links`.

### Add a patent or funded project

In `data/projects.json`:

```json
"patents": [
  {
    "title": "Patent Title",
    "number": "2025110XXXXX",
    "office": "Indian Patent Office",
    "inventors": "Janibul Bashir, Co-Inventor",
    "filed": "2025-03-14",
    "year": 2025,
    "granted": "",
    "status": "Filed",
    "url": ""
  },
```

When a patent is granted, set `"status": "Granted"` and `"granted": "2026-05"`.

```json
"grants": [
  {
    "title": "Project Title",
    "agency": "ANRF",
    "scheme": "Core Research Grant",
    "role": "PI",
    "amount": "₹40 lakh",
    "year": "2026",
    "status": "Ongoing"
  },
```

When a project finishes, change `"status"` to `"Completed"`.

### Add or update a student

In `data/students.json`, find the right group and add a member. The groups are:

| Group `id` | Shown as | Where it appears |
|---|---|---|
| `phd` | Ph.D. Students | Current Students |
| `mtech` | Masters (M.Tech.) Students | Current Students |
| `btech` | Bachelors (B.Tech.) Students | Current Students |
| `staff` | Project Staff & Research Interns | Current Students |
| `phd-alumni` | Ph.D. Theses | Alumni & Theses Advised |
| `mtech-alumni` | M.Tech. Theses | Alumni & Theses Advised |
| `btech-alumni` | B.Tech. Projects | Alumni & Theses Advised |

A student entry looks like this:

```json
{ "name": "Aisha Khan", "topic": "Energy-efficient accelerators for transformers", "year": "2024", "url": "", "note": "joined 2024" },
```

- **`year`:** the year they joined (current students) or graduated (alumni).
- **`url`:** an optional link to the student's own page. The name becomes a link.
- **Optional fields:**
  - `"note"`: any short remark.
  - `"coAdvisor": "Prof. X"`: shown as "with Prof. X".
  - `"topicUrl"`: a link for the thesis title, e.g. Shodhganga.
  - `"now"` (alumni): their current position, e.g. `"now": "Software Engineer, Google"`.

**First real entries:** delete the placeholder entries (the ones with `"placeholder": true`) in that group, then add your students.

**When a student graduates:** move their entry from the current group to the matching alumni group. Change `year` to the graduation year, set `topic` to the final thesis title, and add `now`.

A group with no members is hidden automatically.

### Add a talk

In `data/talks.json`, add to the `talks` list:

```json
{ "section": "invited", "title": "Talk Title", "venue": "IIT Bombay", "date": "2026-11", "place": "Mumbai", "links": [{ "label": "slides", "url": "https://..." }] },
```

`section` is one of:

- `"recorded"`: Recorded Talks & Lectures
- `"invited"`: Invited Talks
- `"conference"`: Conference Talks & Slides

Talks are sorted newest-first automatically. Delete the placeholder talks once you add real ones.

### Add an award, job or degree

In `data/home.json`:

```json
"awards": [
  { "year": "2026", "text": "Best Paper Award at XYZ 2026." },
```

```json
"experience": [
  { "years": "January 2027 – Present", "text": "<b>Associate Professor</b>, National Institute of Technology, Srinagar" },
```

The `education` list uses the same format as `experience`. Add new entries at the top. You can also add lines to `service`, e.g. `"Program Committee, IEEE HPCA 2027."`, and delete the `"[Reviewer / program committee roles to be added]"` placeholder.

---

## 4. Courses and course pages

All teaching content is in `data/teaching.json`.

### How it fits together

- The **Teaching** page lists every course by academic year: "2026-27 Courses" at the top, older years under "Prior Year Courses".
- Each course title links to that course's **own page**, `course.html?id=<id>`. The course page shows course information, announcements, the lecture schedule and textbooks.
- **Each semester a course is taught is a separate entry.** Computer Organization in Autumn 2026 and in Autumn 2027 are two entries, each with its own page.

### Start a new semester of a course

1. Copy the previous semester's entry in the `courses` list (or the `_example_course` near the top of the file) and paste it **at the top** of `courses`.
2. Change these fields:

   ```json
   "id": "itt303-autumn-2027",
   "session": "Autumn",
   "year": 2027,
   "academicYear": "2027-28",
   ```

   - **`id`** must be unique. Use the pattern code-session-year, in lowercase with hyphens.
   - **`academicYear`:** an Autumn semester belongs to `"2027-28"`, and a Spring semester in 2028 belongs to `"2027-28"` too.
3. Update `days`, `venue` and `announcements`, and clear or replace `units` (the schedule).

The newest `academicYear` automatically becomes the "current" year at the top of the Teaching page.

### Course information fields

| Field | Example | Shown as |
|---|---|---|
| `title` | `"Computer Organization and Architecture"` | Page heading |
| `code` | `"ITT303"` | Above the heading and in the course list |
| `institute` | `"NIT Srinagar"` | Above the heading |
| `instructor` | `"Dr. Janibul Bashir"` | Course Information |
| `days` | `"Mon, Tue, Wed (10–11 am)"` | Course Information → Lectures |
| `venue` | `"PF3"` | Course Information → Venue |
| `description` | one or two lines | Under the heading |
| `overview` | a paragraph | Course Information |
| `prerequisites` | `"Computer Programming"` | Course Information |
| `playlist` | `{ "label": "Video playlist", "url": "https://youtube.com/..." }` | Course Information → Videos |
| `website` | `"https://..."` | If set, the Teaching page links to this external site instead of the generated page |

Leave out any field you don't have. A missing `days` or `venue` shows a "to be added" placeholder.

### Announcements, textbooks, extra resources

```json
"announcements": [
  { "text": "Classes start on 20-07-2027.", "url": "", "label": "" },
  { "text": "Assignment 1 released, due 15 August.", "url": "https://drive.google.com/...", "label": "Assignment 1" }
],
"textbooks": [
  { "type": "Text Book (TB 1)", "title": "Computer Organisation and Architecture", "author": "Smruti Ranjan Sarangi" }
],
"references": [
  { "text": "Stanford CS229: Machine Learning", "url": "https://...", "label": "videos" }
]
```

### The lecture schedule

The schedule is a list of `units` (topics). Each unit has its own lectures:

```json
"units": [
  {
    "title": "Processor Pipelining",
    "reference": "TB-Chapter 9",
    "lectures": [
      { "no": 1, "topic": "Introduction to pipelining", "date": "2027-09-01", "links": [{ "label": "video", "url": "https://youtu.be/..." }, { "label": "slides", "url": "https://..." }] },
      { "no": 2, "topic": "Pipeline hazards", "date": "2027-09-02", "links": [] }
    ]
  }
]
```

- **To add a lecture:** copy the last lecture line in the unit, paste it below (with a comma between), and change `no`, `topic`, `date` and `links`.
- **Dates** are written `2027-09-01` and shown as "1 Sep 2027". Leave a date empty (`""`) if it isn't known.
- **Lecture numbers** start at 1 in each unit.
- **Non-lecture rows** such as a quiz can use `"no": "-"`.
- **Self-reading units:** add `"selfReading": true` to a unit to mark it with a "Self reading" badge.
- **No lectures yet:** if a course has no `units`, its page shows "[Lecture schedule, slides and videos to be added]".

### Playlists and tutorial videos

At the end of `teaching.json`:

- `playlists` holds the full YouTube playlist for each course, shown under "Recorded Lectures".
- `videos` holds short how-to videos for students, shown under "Tutorial Videos".

Each item is `{ "title": "...", "url": "..." }`.

---

## 5. Site-wide settings (`data/site.json`)

- **Photo:** replace `photo.jpg` in the main folder with a new picture of the same name. A portrait shape (about 4:5) works best.
- **Profile links:** edit `profiles`. Each item is `{ "label": "Google Scholar", "url": "https://..." }`.
- **Contact details:**
  - `contact.address`: a list, one line per item.
  - `contact.office`: shown under the name on the home page.
  - `contact.email` and `contact.phone`.
- **CV:** put the PDF in the main folder (e.g. `cv.pdf`) and set `"cv": "cv.pdf"`. A "CV →" link then appears on the home page and the Publications page. Leave it as `""` to hide the link.
- **Menu:** edit `nav`. Each item is `{ "label": "Talks", "href": "talks.html" }`.
- **Last updated:** change `"lastUpdated": "November 2026"` whenever you update the site. It shows at the bottom of every page.

---

## 6. If something goes wrong

**The page is blank or shows "Could not load data/….json".** The file named in the message has a typing mistake. Open it in VS Code and look for the red underline. It is almost always one of these:

- a missing comma between two entries
- an extra comma after the last entry in a list
- a missing closing `}` or `]`
- curly quotes (“ ”) used around a field name or value instead of straight quotes (`"`)

You can also paste the file's contents into https://jsonlint.com, which points to the exact line.

**My change doesn't show up.**

- Make sure you saved the file.
- Refresh the page.
- If it still looks old, press Ctrl+F5 (Cmd+Shift+R on a Mac) to force a full reload.

**A name isn't bold in a publication.** The spelling doesn't exactly match `highlightAuthors` in `site.json`. Fix the spelling or add the new spelling to that list.

**A course link says "Course not found".** The `id` in the link doesn't match any course's `id` in `teaching.json`. Check for typos, and make sure no two courses share the same `id`.

**Keep a backup.** Before a large edit, copy the `data/` folder somewhere safe. If something breaks and you can't find the mistake, you can put the copy back.

---

## 7. Publishing

When everything looks right in the preview, upload the whole folder to the web server, replacing the old files. Usually only the files in `data/` (and any new PDF or photo, or the `files/` folder if you used the editor's Upload button) have changed. The `open-site` and `edit-site` launchers and the `admin/` folder are only for use on your own computer and shouldn't be uploaded.
