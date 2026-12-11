// Renders every page from the JSON files in data/. To change the website, edit those files.
// Each HTML page names its data file with <body data-page="...">. Strings in the JSON may contain simple HTML (<i>, <b>, <a>).
// Text written in [square brackets] is a placeholder and is shown greyed out, as are entries with "placeholder": true.

var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function loadJSON(name) {
  return fetch("data/" + name + ".json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("Could not load data/" + name + ".json (" + r.status + ")");
    return r.json();
  });
}

function each(list, fn) { return (list || []).map(fn).join(""); }

function link(url, text) {
  if (!url) return text;
  var external = /^https?:/.test(url) ? ' target="_blank" rel="noopener"' : "";
  return '<a href="' + url + '"' + external + ">" + text + "</a>";
}

// Only links that have a URL; placeholder links (empty url) are left out.
function linkList(links, sep) {
  return (links || []).filter(function (l) { return l.url; })
    .map(function (l) { return link(l.url, l.label); }).join(sep || " ");
}

// "[Student name]" -> greyed placeholder text
function ph(s) {
  s = s == null ? "" : String(s);
  return /^\[.*\]$/.test(s.trim()) ? '<span class="placeholder">' + s + "</span>" : s;
}

// "2024-07" -> "Jul 2024"; "2019-11-19" -> "19 Nov 2019"
function shortDate(s) {
  var p = String(s).split("-");
  if (p[2]) return parseInt(p[2], 10) + " " + MONTHS[parseInt(p[1], 10) - 1] + " " + p[0];
  return p[1] && MONTHS[parseInt(p[1], 10) - 1] ? MONTHS[parseInt(p[1], 10) - 1] + " " + p[0] : p[0];
}

// Section with an optional MIT-style number ("01") before the heading.
function section(id, title, body, num) {
  return '<section id="' + id + '"><h2>' + (num ? '<span class="num">' + num + "</span>" : "") + title + "</h2>" + body + "</section>";
}

function profileLinks(site) {
  return '<p class="links">' + site.profiles.map(function (p) {
    return link(p.url, p.label);
  }).join('<span class="sep">/</span> ') + "</p>";
}

function moreLinks(list) {
  var items = (list || []).filter(function (c) { return c.href; });
  return items.length ? '<p class="more">' + each(items, function (c) { return link(c.href, c.label + " →"); }) + "</p>" : "";
}

// ---------- Shared header, nav and footer ----------

function renderNav(site, page) {
  var current = page === "home" ? "index.html" : page === "course" ? "teaching.html" : page + ".html";
  return '<nav aria-label="Pages">' + each(site.nav, function (n) {
    var active = n.href === current ? ' class="active" aria-current="page"' : "";
    return '<a href="' + n.href + '"' + active + ">" + n.label + "</a>";
  }) + "</nav>";
}

function renderIntro(site) {
  var c = site.contact || {};
  var contact = [c.email ? '<a href="mailto:' + c.email + '">' + c.email + "</a>" : "", c.office ? '<span class="muted">' + ph(c.office) + "</span>" : ""]
    .filter(Boolean).join('<span class="sep">·</span>');
  return '<header class="intro"><div>' +
    (site.eyebrow ? '<p class="eyebrow">' + site.eyebrow + "</p>" : "") +
    "<h1>" + site.name + "</h1>" +
    '<p class="position">' + site.position + each(site.affiliations, function (a) { return "<span>" + a + "</span>"; }) + "</p>" +
    (contact ? '<p class="contact-row">' + contact + "</p>" : "") +
    profileLinks(site) +
    '</div><div class="photo"><img src="' + site.photo + '" alt="' + site.name + '"></div></header>';
}

// Subpages: a slim name bar, then a page heading with jump links (as on the MIT reference site).
function renderPageHead(site, title, intro, jumps) {
  return '<header class="topbar"><a class="brand" href="index.html">' + site.name + "</a></header>" +
    "{{NAV}}" +
    '<div class="page-head">' +
    '<p class="eyebrow">' + site.eyebrow + "</p>" +
    "<h1>" + title + "</h1>" +
    (intro ? '<p class="sub">' + intro + "</p>" : "") +
    (jumps && jumps.length ? '<p class="jump">' + each(jumps, function (j) {
      var ext = /^https?:/.test(j.href) ? ' target="_blank" rel="noopener"' : "";
      return '<a class="chip" href="' + j.href + '"' + ext + ">" + j.label + " →</a>";
    }) + "</p>" : "") +
    "</div>";
}

function renderFooter(site) {
  return "<footer>" + (site.footer ? "<span>" + site.footer + "</span>" : "") + "<span>Last updated " + site.lastUpdated + "</span></footer>";
}

// Timeline rows: a left column (years) and the text.
function timeline(rows) {
  return '<ul class="plain dated timeline">' + each(rows, function (r) {
    return "<li><span class=\"when\">" + ph(r.years || r.year || "") + "</span><span>" + ph(r.text) + "</span></li>";
  }) + "</ul>";
}

// ---------- Pages ----------

var pages = {
  home: function (site, d) {
    var html = renderIntro(site) + "{{NAV}}";
    var n = 0;
    function num() { n += 1; return (n < 10 ? "0" : "") + n; }

    html += section("about", "About",
      (d.lede ? '<p class="lede">' + d.lede + "</p>" : "") +
      each(d.bio, function (p) { return "<p>" + p + "</p>"; }) +
      (d.aboutNote ? '<p class="muted">' + d.aboutNote + "</p>" : "") +
      moreLinks((d.cta || []).map(function (c) { return c.label === "CV" ? { label: "CV", href: site.cv } : c; })), num());

    html += section("news", "News",
      '<ul class="plain dated">' + each(d.news, function (x) {
        return '<li><time datetime="' + x.date + '">' + shortDate(x.date) + "</time><span>" + x.text + "</span></li>";
      }) + "</ul>", num());

    html += section("research", "Research",
      "<p>" + d.research.intro + "</p><ul class=\"areas\">" + each(d.research.areas, function (a) {
        return "<li><b>" + a.title + ".</b> " + a.text + "</li>";
      }) + "</ul>" +
      moreLinks([{ label: "Publications", href: "publications.html" }, { label: "Patents &amp; projects", href: "projects.html" }, { label: "Talks", href: "talks.html" }]), num());

    html += section("teaching", "Teaching",
      "<p>" + d.teaching + "</p>" +
      moreLinks([{ label: "Courses", href: "teaching.html" }]), num());

    if (d.students) html += section("students", "Students &amp; Advisees",
      "<p>" + d.students.text + "</p>" + (d.students.prospective ? "<p>" + d.students.prospective + "</p>" : "") +
      moreLinks([{ label: "Students &amp; alumni", href: "students.html" }]), num());

    if ((d.education && d.education.length) || (d.experience && d.experience.length)) html += section("cv", "Education &amp; Experience",
      (d.education && d.education.length ? "<h3>Education</h3>" + timeline(d.education) : "") +
      (d.experience && d.experience.length ? "<h3>Experience</h3>" + timeline(d.experience) : ""), num());

    if (d.awards && d.awards.length) html += section("awards", "Awards &amp; Honours", timeline(d.awards), num());

    if (d.service && d.service.length) html += section("service", "Service",
      '<ul class="plain service">' + each(d.service, function (s) { return "<li>" + ph(s) + "</li>"; }) + "</ul>", num());

    var c = site.contact;
    html += section("contact", "Contact",
      "<p>" + c.address.join("<br>") + "</p>" +
      "<p>Email: " + link("mailto:" + c.email, c.email) +
      (c.phone ? "<br>Phone: " + c.phone : "") + "</p>", num());

    return html;
  },

  publications: function (site, d) {
    var highlight = site.highlightAuthors || [];
    var present = d.sections.filter(function (s) { return d.papers.some(function (p) { return p.type === s.type; }); });

    var counts = present.filter(function (s) { return s.count; }).map(function (s) {
      var k = d.papers.filter(function (p) { return p.type === s.type && !p.placeholder; }).length;
      return k + " " + s.count;
    });
    var countLine = counts.length ? " " + (counts.length > 1 ? counts.slice(0, -1).join(", ") + " and " + counts[counts.length - 1] : counts[0]) + "." : "";
    var scholar = (site.profiles || []).filter(function (p) { return p.label === "Google Scholar"; })[0];
    var jumps = present.map(function (s) { return { href: "#" + s.id, label: s.title }; });
    if (scholar) jumps.push({ href: scholar.url, label: "Google Scholar" });
    if (site.cv) jumps.push({ href: site.cv, label: "CV" });

    var html = renderPageHead(site, d.title, d.intro + countLine, jumps);

    present.forEach(function (s) {
      var papers = d.papers.filter(function (p) { return p.type === s.type; })
        .sort(function (a, b) { return b.year - a.year; });
      var numbered = s.numbered !== false;
      var total = papers.length;

      var body = "", lastYear = null;
      papers.forEach(function (p, i) {
        if (numbered && p.year !== lastYear) {
          if (lastYear !== null) body += "</ul>";
          body += '<h3 class="year">' + p.year + '</h3><ul class="plain pubs numbered">';
          lastYear = p.year;
        } else if (!numbered && i === 0) body += '<ul class="plain pubs">';
        var no = total - i;
        var authors = p.authors.map(function (a) {
          return highlight.indexOf(a) >= 0 ? "<b>" + a + "</b>" : a;
        }).join(", ");
        var badges = (p.award ? '<span class="badge award">' + p.award + "</span>" : "") +
          (p.badge ? '<span class="badge">' + p.badge + "</span>" : "");
        var links = linkList(p.links);
        var label = (s.prefix || "") + no;
        body += '<li id="' + label.toLowerCase() + '"' + (p.placeholder ? ' class="ph"' : "") + ">" +
          (numbered ? '<span class="num">' + label + "</span>" : "") +
          '<span class="t">' + ph(p.title) + "</span>" + badges +
          '<span class="a">' + authors + "</span>" +
          '<span class="v">' + p.venue + (numbered ? "" : (p.year ? ", " + p.year : "")) + "</span>" +
          (links || p.abstract ? '<span class="l">' + links +
            (p.abstract ? '<details class="abs"><summary>abstract</summary><p>' + p.abstract + "</p></details>" : "") + "</span>" : "") +
          "</li>";
      });
      body += "</ul>";
      html += section(s.id, s.title, body);
    });
    return html;
  },

  projects: function (site, d) {
    var html = renderPageHead(site, d.title, d.intro, [
      { href: "#patents", label: "Patents" },
      { href: "#grants", label: "Funded projects" }
    ]);

    html += section("patents", "Patents",
      '<ul class="plain items">' + each(d.patents, function (p) {
        var meta = [p.number ? "Patent No. " + p.number : "", p.office, p.filed ? "filed " + shortDate(p.filed) : "",
          p.granted ? "granted " + shortDate(p.granted) : (p.status || "")].filter(Boolean).join(" · ");
        return '<li><span class="t">' + link(p.url, p.title) + "</span>" +
          (p.status === "Granted" ? '<span class="badge">Granted</span>' : "") +
          (p.inventors ? '<span class="m">Inventors: ' + p.inventors + "</span>" : "") +
          '<span class="m">' + meta + "</span></li>";
      }) + "</ul>");

    html += section("grants", "Funded Projects",
      '<ul class="plain items">' + each(d.grants, function (g) {
        var agency = g.agency + (g.scheme ? ", " + g.scheme : "");
        return '<li><span class="t">' + g.title + "</span>" +
          (g.status ? '<span class="badge' + (g.status === "Ongoing" ? " award" : "") + '">' + g.status + "</span>" : "") +
          '<span class="m">' + agency + "</span>" +
          '<span class="m">' + [g.role, g.amount, g.year].filter(Boolean).join(" · ") + "</span></li>";
      }) + "</ul>");
    return html;
  },

  // Teaching, laid out like a Stanford profile's teaching tab: the current academic year's courses,
  // then "Prior Year Courses" by year. Each course title links to its own page (course.html?id=...).
  teaching: function (site, d) {
    var years = [];
    (d.courses || []).forEach(function (c) { if (years.indexOf(c.academicYear) < 0) years.push(c.academicYear); });
    years.sort(function (a, b) { return b < a ? -1 : b > a ? 1 : 0; });

    var html = renderPageHead(site, d.title, d.intro, [
      { href: "#current", label: (years[0] || "") + " courses" },
      { href: "#prior", label: "Prior year courses" },
      { href: "#playlists", label: "Recorded lectures" },
      { href: "#videos", label: "Tutorial videos" }
    ]);

    function courseList(year) {
      return '<ul class="plain items courses">' + each(d.courses.filter(function (c) { return c.academicYear === year; }), function (c) {
        var line = [(c.code ? c.code + " " : "") + "(" + (TERM_ABBR[c.session] || c.session) + ")",
          c.institute && c.institute !== "NIT Srinagar" ? c.institute : ""].filter(Boolean).join(" · ");
        return '<li><span class="t">' + link(courseUrl(c), c.title) + "</span>" +
          '<span class="m">' + line + (c.units ? " · lectures &amp; videos" : "") + "</span></li>";
      }) + "</ul>";
    }

    if (years.length) html += section("current", years[0] + " Courses", courseList(years[0]));
    if (years.length > 1) html += section("prior", "Prior Year Courses", each(years.slice(1), function (y) {
      return '<h3 id="y' + y + '">' + y + " Courses</h3>" + courseList(y);
    }));

    html += section("playlists", "Recorded Lectures",
      '<p class="muted">Full YouTube playlists of my lectures.</p><ul class="plain items">' + each(d.playlists, function (c) {
        return '<li><span class="t">' + link(c.url, c.title) + "</span></li>";
      }) + "</ul>");

    if (d.videos && d.videos.length) html += section("videos", "Tutorial Videos",
      '<p class="muted">Short how-to videos for students.</p><ul class="plain items">' + each(d.videos, function (v) {
        return '<li><span class="t">' + link(v.url, v.title) + "</span></li>";
      }) + "</ul>");
    return html;
  },

  // One course's own page (course.html?id=...), in the spirit of a course website:
  // course information, announcements, lecture schedule, textbooks and resources.
  course: function (site, d) {
    var id = new URLSearchParams(location.search).get("id");
    var c = (d.courses || []).filter(function (x) { return x.id === id; })[0];
    if (!c) {
      return renderPageHead(site, "Course not found", 'No course with this link. See the <a href="teaching.html">list of courses</a>.');
    }
    var term = c.session + " " + c.year;
    var html = '<header class="topbar"><a class="brand" href="index.html">' + site.name + "</a></header>{{NAV}}" +
      '<div class="page-head">' +
      '<p class="eyebrow">' + [c.code, term, c.institute].filter(Boolean).join(" · ") + "</p>" +
      "<h1>" + c.title + "</h1>" +
      (c.description ? '<p class="sub">' + c.description + "</p>" : "") +
      '<p class="jump">' + each([
        { href: "#info", label: "Course information" },
        c.announcements ? { href: "#announcements", label: "Announcements" } : null,
        { href: "#schedule", label: "Schedule" },
        c.textbooks ? { href: "#books", label: "Textbooks" } : null,
        c.references ? { href: "#resources", label: "Resources" } : null
      ].filter(Boolean), function (j) { return '<a class="chip" href="' + j.href + '">' + j.label + " →</a>"; }) + "</p></div>";

    var rows = [
      ["Instructor", c.instructor],
      ["Semester", term + (c.academicYear ? " (" + c.academicYear + ")" : "")],
      ["Lectures", c.days || "[Days and time to be added]"],
      ["Venue", c.venue || "[Venue to be added]"],
      c.prerequisites ? ["Prerequisites", c.prerequisites] : null,
      c.playlist ? ["Videos", link(c.playlist.url, c.playlist.label)] : null
    ].filter(Boolean);
    html += section("info", "Course Information",
      (c.overview ? "<p>" + c.overview + "</p>" : "") +
      '<dl class="info">' + each(rows, function (r) { return "<dt>" + r[0] + "</dt><dd>" + ph(r[1]) + "</dd>"; }) + "</dl>");

    if (c.announcements) html += section("announcements", "Announcements",
      '<ul class="plain items">' + each(c.announcements, function (a) {
        return "<li>" + a.text + (a.url ? " " + link(a.url, a.label || "link") : "") + "</li>";
      }) + "</ul>");

    html += section("schedule", "Schedule", c.units ? scheduleTable(c) :
      '<p class="placeholder">[Lecture schedule, slides and videos to be added]</p>' +
      (c.playlist ? "<p>Recorded lectures: " + link(c.playlist.url, c.playlist.label) + "</p>" : ""));

    if (c.textbooks) html += section("books", "Textbooks &amp; References",
      '<ul class="plain items">' + each(c.textbooks, function (t) {
        return '<li><span class="muted">' + t.type + ":</span> <i>" + t.title + "</i>, " + t.author + "</li>";
      }) + "</ul>");

    if (c.references) html += section("resources", "Additional Resources",
      '<ul class="plain items">' + each(c.references, function (r) {
        return "<li>" + r.text + " " + link(r.url, "[" + r.label + "]") + "</li>";
      }) + "</ul>");

    html += '<p class="more back"><a href="teaching.html">← All courses</a></p>';
    return html;
  },

  students: function (site, d) {
    var cats = d.categories || [{ id: "all", title: "" }];
    var groups = d.groups.filter(function (g) { return g.members && g.members.length; });
    var html = renderPageHead(site, d.title, d.intro,
      groups.map(function (g) { return { href: "#" + g.id, label: g.title }; }));

    cats.forEach(function (cat) {
      var inCat = groups.filter(function (g) { return (g.category || "all") === cat.id; });
      if (!inCat.length) return;
      if (cat.title) html += '<h2 class="year-head" id="' + cat.id + '">' + cat.title + "</h2>";
      inCat.forEach(function (g) {
        var total = g.members.length;
        html += section(g.id, g.title, '<ul class="plain roster">' + each(g.members, function (m, i) {
          var meta = [m.note, m.coAdvisor ? "with " + m.coAdvisor : "", m.now ? "Now: " + ph(m.now) : ""].filter(Boolean).join(" · ");
          return "<li" + (m.placeholder ? ' class="ph"' : "") + ">" +
            '<span class="when">' + ph(m.placeholder ? "[" + (m.year || "") + "]" : m.year || "") + "</span><span>" +
            (g.numbered ? '<span class="ord">' + (total - i) + ".</span> " : "") +
            '<span class="t">' + link(m.url, ph(m.name)) + "</span>" +
            (m.topic ? '<span class="m">' + link(m.topicUrl, ph(m.topic)) + "</span>" : "") +
            (meta ? '<span class="m faint">' + meta + "</span>" : "") + "</span></li>";
        }) + "</ul>");
      });
    });

    if (!groups.length) html += '<section><p class="muted">The group list will be posted here soon.</p></section>';
    if (d.prospective) html += section("prospective", "Prospective Students", "<p>" + d.prospective + "</p>");
    return html;
  },

  talks: function (site, d) {
    var present = d.sections.filter(function (s) { return d.talks.some(function (t) { return t.section === s.id; }); });
    var html = renderPageHead(site, d.title, d.intro, present.map(function (s) { return { href: "#" + s.id, label: s.title }; }));
    present.forEach(function (s) {
      var talks = d.talks.filter(function (t) { return t.section === s.id; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      html += section(s.id, s.title, '<ul class="plain pubs">' + each(talks, function (t) {
        var when = /^\d{4}/.test(t.date) ? shortDate(t.date) : ph("[" + (t.date || "date") + "]");
        var links = linkList(t.links);
        return "<li" + (t.placeholder ? ' class="ph"' : "") + '><span class="t">' + ph(t.title) + "</span>" +
          '<span class="v">' + [ph(t.venue), when, ph(t.place)].filter(Boolean).join(", ") + "</span>" +
          (links ? '<span class="l">' + links + "</span>" : "") + "</li>";
      }) + "</ul>");
    });
    if (!present.length) html += '<section><p class="muted">Talks will be listed here soon.</p></section>';
    return html;
  }
};

// ---------- Course pages ----------

var TERM_ABBR = { Autumn: "Aut", Spring: "Spr", Summer: "Sum", Winter: "Win" };

function courseUrl(c) { return c.website || "course.html?id=" + encodeURIComponent(c.id); }

// Lectures grouped into units; rows keep the order in the file (units may hold unnumbered rows such as quizzes).
function scheduleTable(c) {
  return '<div class="table-wrap"><table class="lectures"><thead><tr>' +
    "<th>No.</th><th>Topic</th><th>Date</th><th>Material</th></tr></thead><tbody>" +
    each(c.units, function (u) {
      return '<tr class="unit"><td colspan="4">' + u.title +
        (u.selfReading ? ' <span class="badge">Self reading</span>' : "") +
        (u.reference ? ' <span class="ref">' + u.reference + "</span>" : "") + "</td></tr>" +
        each(u.lectures, function (l) {
          var links = linkList(l.links);
          return '<tr><td class="no">' + l.no + "</td><td>" + l.topic + "</td>" +
            '<td class="date">' + (l.date ? shortDate(l.date) : "—") + "</td><td>" + (links || "—") + "</td></tr>";
        });
    }) + "</tbody></table></div>";
}

// ---------- Boot ----------

(function () {
  var root = document.getElementById("app");
  var page = document.body.getAttribute("data-page") || "home";

  var dataFile = { course: "teaching" }[page] || page;

  Promise.all([loadJSON("site"), loadJSON(dataFile)]).then(function (res) {
    var site = res[0], data = res[1];
    root.innerHTML = pages[page](site, data).replace("{{NAV}}", renderNav(site, page)) + renderFooter(site);
    var title = page === "course" ? (root.querySelector("h1") || {}).textContent : data.title;
    var heading = page === "home" ? site.name : (title || "").replace(/&amp;/g, "&") + " · " + site.name;
    document.title = heading;

    // The browser does not re-scroll to #anchors added after load, so do it here.
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }).catch(function (err) {
    root.innerHTML = '<p class="error">' + err.message +
      ".<br>If you opened this file directly, serve the folder instead, e.g. run <code>python -m http.server</code> in it and visit http://localhost:8000.</p>";
  });
})();
