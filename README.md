# Dr. Janibul Bashir — Academic Website

Personal academic website of Dr. Janibul Bashir, Assistant Professor, Department of Information Technology, NIT Srinagar, and lead of the Gaash Research Group.

The site is fully static: plain HTML, CSS and JavaScript, with all content stored in JSON files. There is no build step, no database and no server-side code. Any web server that can serve files can host it.

---

## Deploying

### What to publish

Publish these files and folders, keeping the same structure:

```
index.html  publications.html  projects.html  talks.html  students.html  teaching.html  course.html
script.js   style.css          photo.jpg
data/                       all site content (JSON)
files/                      uploaded PDFs, slides and images (exists once something has been uploaded)
```

Leave these out. They are only used for editing on a local computer:

```
admin/   edit-site.bat   edit-site.command   open-site.bat   open-site.command
README.md   GUIDE.md   _config.yml   .gitignore   .git/
```

If `admin/` is uploaded by mistake, nothing breaks. The editor only works on a local computer, so on a live server the page shows "Not Found". On Apache servers, `admin/.htaccess` also blocks the folder completely.

### Option A: institute web server (Apache, Nginx or similar)

Copy the files listed above into the web root, or into any subfolder. All paths are relative, so the site works at a domain root (`https://example.ac.in/`) or in a subfolder (`https://example.ac.in/~janib/`).

With `rsync` over SSH:

```bash
rsync -av \
  --exclude '.git' --exclude '.gitignore' --exclude 'admin/' \
  --exclude 'edit-site.*' --exclude 'open-site.*' \
  --exclude '*.md' --exclude '_config.yml' \
  ./ user@server:/path/to/public_html/
```

SFTP or a control-panel file manager works just as well: upload the files and folders listed under "What to publish".

Server requirements:

- Serve `.json` files. All common servers do this by default, as `application/json`.
- Make the files readable by the web server (typically `644` for files, `755` for folders).
- HTTPS is recommended. Nothing else is needed.

### Option B: GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, select the `master` branch and the `/ (root)` folder, then **Save**.
3. After a minute or two the site is live at `https://gaash-lab.github.io/<repository-name>/`.

The included `_config.yml` keeps the editor, launchers and documentation out of the published site. Every push to `master` redeploys the site automatically.

For a custom domain, add it under **Settings → Pages → Custom domain** and point the domain's DNS at GitHub Pages as described in GitHub's documentation.

### After deploying: quick check

1. Open the home page. The name, photo, menu and sections should appear.
2. Open **Publications**, **Teaching** and one course page (e.g. `course.html?id=itt303-autumn-2026`).
3. Open the browser's developer console (F12). There should be no errors.

---

## Updating content

Content changes only touch `data/*.json` (and `files/` for uploads). The HTML, JavaScript and CSS don't need to change.

**With the website editor (recommended).** On a computer with Python 3, double-click `edit-site.bat` (Windows) or `edit-site.command` (macOS). A form-based editor opens at http://localhost:8766/admin/ for news, publications, students, courses and lectures, talks and site settings. **Save** writes straight into `data/`, and the previous version of each file is kept in `admin/backups/`.

**By hand.** Edit the JSON files directly. [GUIDE.md](GUIDE.md) explains every file with copy-paste examples.

To publish an update:

- **GitHub Pages:** commit and push to `master`. The site redeploys on its own.
- **Institute server:** upload the changed `data/` files (and `files/`, if anything was uploaded), replacing the old ones.

**Local preview.** Double-click `open-site.bat` (Windows) or `open-site.command` (macOS), or run `python -m http.server 8000` in this folder and open http://localhost:8000. Opening `index.html` directly from disk won't work, because browsers block loading the JSON files that way.

---

## How it works

Each HTML page is an empty shell that names its data file. `script.js` loads `data/site.json` plus that page's data file and renders the page in the browser.

| Page | Content file |
|---|---|
| Every page: name, photo, profile links, menu, contact, footer | `data/site.json` |
| `index.html`: About, News, Research, Teaching, Students, Experience, Awards, Service, Contact | `data/home.json` |
| `publications.html` | `data/publications.json` |
| `projects.html`: patents and funded projects | `data/projects.json` |
| `talks.html` | `data/talks.json` |
| `students.html` | `data/students.json` |
| `teaching.html`, and `course.html?id=…` for each course | `data/teaching.json` |

Repository layout:

```
├── index.html, publications.html, …   page shells
├── course.html                         one page per course, chosen by ?id=
├── script.js                           renders every page from data/
├── style.css                           styles
├── photo.jpg                           profile photo
├── data/                               all content (JSON)
├── files/                              uploads from the editor (created on first upload)
├── admin/                              local website editor (not deployed)
│   ├── index.html, admin.js, admin.css
│   ├── server.py                       local server: saves data/, takes uploads, keeps backups
│   └── .htaccess                       blocks this folder if it's ever uploaded to Apache
├── edit-site.bat / edit-site.command   start the editor
├── open-site.bat / open-site.command   preview the site locally
├── GUIDE.md                            content-editing guide
└── _config.yml                         GitHub Pages: keeps local-only files out of the published site
```

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Blank page, or "Could not load data/….json" | The `data/` folder is missing or unreadable on the server, or a JSON file has a syntax error. Check that `data/` was uploaded with read permissions, and validate the named file (e.g. at jsonlint.com). |
| A course page says "Course not found" | The `id` in the link doesn't match any course `id` in `data/teaching.json`. |
| Changes don't show up | Hard-refresh the page (Ctrl+F5, or Cmd+Shift+R on macOS). Data files are requested with `no-cache`, so a normal reload usually picks up changes. |
| Fonts look different | The site uses Google Fonts (Source Serif 4, Source Sans 3). If a network blocks Google Fonts, the site falls back to system fonts and works normally. |
| `/admin/` shows "Not Found" on the live site | Expected. The editor only runs on a local computer. |

---

## Security notes

- The live site is static and has no login, forms or server-side code.
- The editor's server (`admin/server.py`) only listens on `127.0.0.1`. It refuses requests from other websites and other host names, never serves hidden files such as `.git`, and serves uploads with scripts disabled.
- Text in the data files is rendered as HTML so that it can include links and italics. Only trusted people should have write access to `data/`.
