"""Local server for the website editor (admin/index.html).

Serves the website folder and lets the editor save data/*.json and upload files.
It only listens on this computer (127.0.0.1) and refuses requests from other web pages.

Run with:  python admin/server.py   (or double-click edit-site.bat / edit-site.command)
"""

import datetime
import json
import os
import re
import sys
import threading
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlparse

PORT = int(os.environ.get("EDITOR_PORT", "8766"))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
BACKUP_DIR = os.path.join(ROOT, "admin", "backups")
UPLOAD_DIR = os.path.join(ROOT, "files")
DATA_FILES = {"site", "home", "publications", "projects", "students", "talks", "teaching"}
KEEP_BACKUPS = 50
MAX_JSON = 10 * 1024 * 1024
MAX_UPLOAD = 100 * 1024 * 1024
UPLOAD_TYPES = {
    ".pdf", ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg",
    ".ppt", ".pptx", ".doc", ".docx", ".xls", ".xlsx", ".odp", ".odt",
    ".zip", ".txt", ".csv", ".ipynb", ".py", ".c", ".cpp", ".mp4", ".mp3",
}
BACKUP_NAME = re.compile(r"^(?P<file>[a-z]+)-(?P<stamp>\d{8}-\d{6}(?:-\d+)?)\.json$")
# The editor page may only load its own files, and no other site may show it inside a frame.
EDITOR_CSP = ("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; "
              "object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


def safe_filename(name):
    base, ext = os.path.splitext(os.path.basename(name or ""))
    base = re.sub(r"[^A-Za-z0-9._-]+", "-", base).strip("-.") or "file"
    return base[:80] + ext.lower()


class Handler(SimpleHTTPRequestHandler):
    server_version = "SiteEditor/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        if self.command != "GET":
            sys.stderr.write("  %s %s\n" % (self.command, self.path))

    def end_headers(self):
        path = urlparse(self.path).path
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        if path.startswith("/files/"):
            # Uploaded files open as inert documents: a script hidden in one (e.g. inside an SVG) cannot run.
            self.send_header("Content-Security-Policy", "sandbox")
        elif path.startswith(("/admin/", "/api/")):
            self.send_header("Content-Security-Policy", EDITOR_CSP)
        else:
            self.send_header("Content-Security-Policy", "frame-ancestors 'none'")
        super().end_headers()

    # --- request guards -------------------------------------------------
    def host_ok(self):
        host = (self.headers.get("Host") or "").lower()
        return host in ("127.0.0.1:%d" % PORT, "localhost:%d" % PORT)

    def write_ok(self):
        # A custom header cannot be sent cross-site without a CORS preflight, which this server never approves.
        if self.headers.get("X-Site-Editor") != "1":
            return False
        origin = self.headers.get("Origin")
        return origin in (None, "http://127.0.0.1:%d" % PORT, "http://localhost:%d" % PORT)

    def send_json(self, obj, status=HTTPStatus.OK):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def fail(self, message, status=HTTPStatus.BAD_REQUEST):
        self.send_json({"ok": False, "error": message}, status)

    def refuse_read(self):
        """Checks shared by GET and HEAD. Sends an error and returns True if the request is refused."""
        if not self.host_ok():
            self.send_error(HTTPStatus.FORBIDDEN, "Bad host")
            return True
        # Hidden files and folders (.git, .htaccess, …) are never served.
        if any(part.startswith(".") for part in unquote(urlparse(self.path).path).split("/")):
            self.send_error(HTTPStatus.NOT_FOUND)
            return True
        return False

    # --- routes -----------------------------------------------------------
    def do_HEAD(self):
        if self.refuse_read():
            return None
        return super().do_HEAD()

    def do_GET(self):
        if self.refuse_read():
            return None
        url = urlparse(self.path)
        if url.path == "/api/ping":
            return self.send_json({"ok": True, "editor": 1})
        if url.path == "/api/backups":
            return self.list_backups(parse_qs(url.query).get("file", [""])[0])
        if url.path == "/":
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", "/admin/")
            self.end_headers()
            return None
        return super().do_GET()

    def do_POST(self):
        if not self.host_ok() or not self.write_ok():
            return self.fail("Forbidden", HTTPStatus.FORBIDDEN)
        url = urlparse(self.path)
        query = parse_qs(url.query)
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return self.fail("Bad length")
        if url.path == "/api/save":
            return self.save(query.get("file", [""])[0], length)
        if url.path == "/api/upload":
            return self.upload(query.get("name", [""])[0], length)
        return self.fail("Not found", HTTPStatus.NOT_FOUND)

    # --- actions ------------------------------------------------------------
    def save(self, name, length):
        if name not in DATA_FILES:
            return self.fail("Unknown data file: %s" % name)
        if length <= 0 or length > MAX_JSON:
            return self.fail("Empty or too large")
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError) as e:
            return self.fail("Not valid JSON: %s" % e)
        if not isinstance(parsed, dict):
            return self.fail("Top level must be an object")

        target = os.path.join(DATA_DIR, name + ".json")
        backup = None
        with LOCK:
            if os.path.exists(target):
                os.makedirs(BACKUP_DIR, exist_ok=True)
                stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
                backup = os.path.join(BACKUP_DIR, "%s-%s.json" % (name, stamp))
                n = 1
                while os.path.exists(backup):
                    backup = os.path.join(BACKUP_DIR, "%s-%s-%d.json" % (name, stamp, n))
                    n += 1
                with open(target, "rb") as src, open(backup, "wb") as dst:
                    dst.write(src.read())
                self.prune_backups(name)
            tmp = target + ".tmp"
            with open(tmp, "wb") as f:
                f.write(raw)
            os.replace(tmp, target)
        return self.send_json({"ok": True, "backup": os.path.basename(backup) if backup else None})

    def prune_backups(self, name):
        mine = sorted(f for f in os.listdir(BACKUP_DIR) if (BACKUP_NAME.match(f) or {"file": None})["file"] == name)
        for old in mine[:-KEEP_BACKUPS]:
            try:
                os.remove(os.path.join(BACKUP_DIR, old))
            except OSError:
                pass

    def list_backups(self, name):
        if name not in DATA_FILES:
            return self.fail("Unknown data file")
        items = []
        if os.path.isdir(BACKUP_DIR):
            for f in os.listdir(BACKUP_DIR):
                m = BACKUP_NAME.match(f)
                if m and m.group("file") == name:
                    p = os.path.join(BACKUP_DIR, f)
                    items.append({"name": f, "size": os.path.getsize(p), "url": "/admin/backups/" + quote(f),
                                  "time": datetime.datetime.fromtimestamp(os.path.getmtime(p)).strftime("%d %b %Y, %H:%M")})
        items.sort(key=lambda x: x["name"], reverse=True)
        return self.send_json({"ok": True, "backups": items})

    def upload(self, name, length):
        fname = safe_filename(name)
        stem, ext = os.path.splitext(fname)
        if ext not in UPLOAD_TYPES:
            return self.fail("File type %s is not allowed" % (ext or "(none)"))
        if length <= 0 or length > MAX_UPLOAD:
            return self.fail("Empty or larger than 100 MB")
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        with LOCK:
            path, n = os.path.join(UPLOAD_DIR, fname), 1
            while os.path.exists(path):
                path = os.path.join(UPLOAD_DIR, "%s-%d%s" % (stem, n, ext))
                n += 1
            remaining = length
            with open(path, "wb") as f:
                while remaining > 0:
                    chunk = self.rfile.read(min(remaining, 1 << 20))
                    if not chunk:
                        break
                    f.write(chunk)
                    remaining -= len(chunk)
        if remaining > 0:
            os.remove(path)
            return self.fail("Upload was interrupted")
        return self.send_json({"ok": True, "path": "files/" + os.path.basename(path)})


LOCK = threading.Lock()


def main():
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        url = "http://localhost:%d/admin/" % PORT
        print("Port %d is busy. The editor may already be running: opening %s" % (PORT, url))
        webbrowser.open(url)
        return
    url = "http://localhost:%d/admin/" % PORT
    print("Website editor running at %s" % url)
    print("Close this window (or press Ctrl+C) to stop it.")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
