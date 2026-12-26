/* Artist workspace: uses the portal's authenticated API and existing record editors. */
(() => {
  function assetFolderButton(client) {
    const match = String(client.notes || "").match(/^Artist assets\s*•\s*Google Drive[ \t]*(https:\/\/drive\.google\.com\/drive\/folders\/[\w-]{15,})[ \t]*$/m);
    if (!match) return "";
    return `<a class="button button-secondary" style="margin-top:10px" href="${match[1]}" target="_blank" rel="noopener noreferrer" aria-label="Open Asset Folder for ${e(client.name)} in a new tab">Open Asset Folder ↗</a>`;
  }
  const tabs = ["Overview", "Tasks", "Events & tickets", "Socials", "Files", "Roadmap", "Meetings"];
  const cache = new Map();
  window.clearArtistWorkspace = () => cache.clear();
  window.refreshArtistWorkspace = () => cache.forEach((data) => { data.loadedAt = 1; });
  const photos = { "jason mendoza": "assets/roster-jason-mendoza.jpg", "algee smith": "assets/roster-algee-smith.jpg", "bobby outside": "assets/roster-bobby-outside.jpg", medusa: "assets/roster-medusa.jpg", schuster: "assets/roster-schuster.png" };
  window.artistRosterPortrait = (client) => {
    const candidate = client.rosterPortrait;
    const portrait = typeof candidate === "string" && candidate.length <= 106691 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(candidate) ? candidate : photos[client.name.toLowerCase()];
    return portrait ? `<img class="artist-roster-portrait" src="${portrait}" alt="" loading="lazy">` : "";
  };
  const safeUrl = (value) => { try { return new URL(value).protocol === "https:" ? value : ""; } catch { return ""; } };
  const e = (value) => escapeHtml(value == null ? "" : String(value));
  const podcastPlatforms = [
    ["Pocket Casts", "pca.st"],
    ["Amazon Music", "music.amazon.com"],
    ["Castbox", "castbox.fm"],
    ["iHeartRadio", "www.iheart.com"],
  ];
  function podcastListeningSection(client, placement = "overview") {
    if (String(client.name).trim().toLowerCase() !== "bobby outside") return "";
    const lines = String(client.notes || "").split(/\r?\n/);
    const start = lines.findIndex(line => line.trim() === "Bobby Outside Podcast • Listening links");
    const links = podcastPlatforms.flatMap(([label, host]) => {
      const line = start < 0 ? null : lines.slice(start + 1, start + 5).find(line => line.startsWith(label + ": "));
      if (!line) return [];
      try {
        const url = new URL(line.slice(label.length + 2).trim());
        if (url.protocol !== "https:" || url.hostname !== host || url.username || url.password || url.port) return [];
        return [`<a class="button button-secondary" href="${e(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="Listen on ${e(label)} (opens in a new tab)">${e(label)} ↗</a>`];
      } catch { return []; }
    });
    links.unshift('<a class="button button-secondary" href="https://open.spotify.com/show/1SzXg9f2e72Vmwu5F8fizq" target="_blank" rel="noopener noreferrer" aria-label="Listen on Spotify (opens in a new tab)">Spotify ↗</a>');
    const title = placement === "socials" ? "Podcast links" : "Listen to the Bobby Outside Podcast";
    return `<section class="artist-section" aria-labelledby="bobby-podcast-links-title"><h3 id="bobby-podcast-links-title">${title}</h3><div class="meeting-actions">${links.join("")}</div></section>`;
  }
  // Render only the current strategy block from authenticated notes; never embed artist data in assets.
  function artistStrategy(client) {
    if (String(client.name || "").trim().toLowerCase() !== "schuster") return null;
    const notes = String(client.notes || "").replace(/\r\n/g, "\n");
    const start = notes.search(/^2027 ARTIST DISCOVERY UPDATE\s*\|[^\n]*$/m);
    if (start < 0) return null;
    const tail = notes.slice(start);
    const history = tail.search(/^HISTORICAL PLAN\b.*$/m);
    const current = (history < 0 ? tail : tail.slice(0, history)).trim();
    const labels = [
      ["CREATIVE DIRECTION", "Creative direction"],
      ["ARTIST-REPORTED AUDIENCE (DEC 2026 DOCUMENT, NOT CURRENT VERIFIED COUNTS)", "Audience · artist-reported"],
      ["BUSINESS / RIGHTS TO VERIFY (ARTIST-REPORTED)", "Business & rights to verify"],
      ["NEXT THREE ACTIONS (PROPOSED; NO NEW COMMITMENTS)", "Next three actions · proposed"]
    ];
    const lines = current.split("\n");
    const positions = labels.map(([marker]) => lines.findIndex(line => line.trim() === marker));
    if (positions.some((position, index) => position < 1 || (index > 0 && position <= positions[index - 1]))) return null;
    const sections = labels.map(([, label], index) => ({
      label, body: lines.slice(positions[index] + 1, positions[index + 1] ?? lines.length).join("\n").trim()
    }));
    if (sections.some(section => !section.body)) return null;
    return { sections, source: lines.slice(1, positions[0]).join("\n").trim(), date: lines[0].split("|").slice(1).join("|").trim(), remainder: (notes.slice(0, start) + (history < 0 ? "" : tail.slice(history))).trim() };
  }
  function renderArtistStrategy(strategy) {
    if (!strategy) return "";
    const [direction, audience, business, actions] = strategy.sections;
    return `<section class="artist-section artist-strategy" aria-labelledby="artist-strategy-heading">
      <div class="artist-section-head"><div><p class="eyebrow">Artist discovery · ${e(strategy.date)}</p><h3 id="artist-strategy-heading">2027 Artist Strategy</h3></div><span class="status-pill">For team review</span></div>
      <div class="artist-strategy-lead"><h4>${e(direction.label)}</h4><p class="artist-prewrap">${e(direction.body)}</p></div>
      <div class="artist-strategy-grid"><section><h4>${e(audience.label)}</h4><p class="artist-prewrap">${e(audience.body)}</p></section><section><h4>${e(business.label)}</h4><p class="artist-prewrap">${e(business.body)}</p></section></div>
      <h4>${e(actions.label)}</h4><ol class="artist-strategy-actions">${actions.body.split(/\n+/).filter(Boolean).map(line => { const colon = line.indexOf(":"); return colon > 0 ? `<li><strong>${e(line.slice(0,colon))}</strong><p>${e(line.slice(colon+1).trim())}</p></li>` : `<li><p>${e(line)}</p></li>`; }).join("")}</ol>
      ${strategy.source ? `<p class="artist-strategy-source">${e(strategy.source)}</p>` : ""}
    </section>`;
  }
  function contactLink(type, value) {
    const label = String(value || "").trim();
    if (!label) return '<span class="artist-contact-empty">Not added</span>';
    if (type === "email" && /^[^\s@<>?#%,;:]+@[^\s@<>?#%,;:]+\.[^\s@<>?#%,;:]+$/.test(label)) return `<a href="mailto:${e(encodeURIComponent(label).replace(/%40/g, "@"))}">${e(label)}</a>`;
    if (type === "phone" && /^\+?[\d(). -]+$/.test(label)) {
      const dial = label.replace(/[^\d+]/g, "");
      if (dial.replace(/\D/g,"").length >= 7) return `<a href="tel:${e(dial)}">${e(label)}</a>`;
    }
    return e(label);
  }
  function contacts(client, profile, data) {
    const canEdit = typeof isAdminUser === "function" && isAdminUser();
    const bio = String(profile.bio || "").trim();
    const isLongBio = bio.length > 170 || (bio.match(/\n/g) || []).length > 1;
    const bioCopy = isLongBio ? `<details class="artist-bio-read"><summary>Read bio</summary><p class="artist-prewrap">${e(bio)}</p></details>` : `<p class="artist-prewrap">${e(bio || "No bio added yet.")}</p>`;
    return `<section class="artist-section artist-contact-card" aria-label="Client contact">
      <div class="artist-section-head"><h3>Client contact</h3>${canEdit ? `<button class="button button-secondary" type="button" data-edit-client="${e(client.id)}">Edit contact details</button>` : ""}</div>
      <dl class="artist-contact-grid"><div><dt>Email</dt><dd>${contactLink("email", client.email)}</dd></div><div><dt>Phone</dt><dd>${contactLink("phone", client.phone)}</dd></div><div><dt>Kijiji point person</dt><dd>${e(client.owner || "Not assigned")}</dd></div></dl>
      ${data.loading || data.error ? "" : `<div class="artist-client-bio"><h4>Bio</h4>${bioCopy}${canEdit ? form("profile", "Edit bio", area("bio", "Artist bio", profile.bio)) : ""}</div>`}
    </section>`;
  }
  function teamMembers(entries) {
    const seen = new Set();
    return entries.filter(item => {
      if (item.kind !== "team-member") return false;
      const id = item.memberId || item.id;
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return item.mode !== "archive";
    }).sort((a,b) => a.name.localeCompare(b.name));
  }
  function renderTeam(client, data) {
    const members = teamMembers(data.entries);
    const editor = data.teamEditor && (data.teamEditor === "new" ? {} : members.find(item => (item.memberId || item.id) === data.teamEditor));
    const disabled = data.loading || Boolean(data.error) || data.busy ? "disabled" : "";
    return `<section class="artist-section artist-team-card" aria-label="Client team">
      <div class="artist-section-head"><div><h3>Client team</h3><p>People working with ${e(client.name)}. Adding someone here does not invite them or give them access.</p></div><button class="button button-primary" type="button" data-team-edit="new" ${disabled}>Add team member</button></div>
      ${editor ? `<form data-artist-form="team-member" class="artist-form"><input type="hidden" name="mode" value="${editor.name ? "edit" : "add"}"><input type="hidden" name="memberId" value="${e(editor.memberId || editor.id)}">${input("name", "Name", editor.name, "text", 'required maxlength="120"')}${input("role", "Role", editor.role, "text", 'required maxlength="100" placeholder="e.g. Publicist"')}${input("organization", "Organization (optional)", editor.organization, "text", 'maxlength="120"')}${input("email", "Work email (optional)", editor.email, "email", 'maxlength="254"')}${input("phone", "Work phone (optional)", editor.phone, "tel", 'maxlength="40"')}<div class="artist-wide meeting-actions"><button class="button button-primary" type="submit">Save team member</button><button class="button button-secondary" type="button" data-team-cancel>Cancel</button></div></form>` : ""}
      ${members.map(item => `<article class="artist-team-person"><div><strong>${e(item.name)}</strong><p>${e(item.role)}${item.organization ? " · " + e(item.organization) : ""}</p><div class="artist-team-links">${item.email ? contactLink("email", item.email) : ""}${item.phone ? contactLink("phone", item.phone) : ""}</div></div><div class="meeting-actions"><button class="text-action" type="button" data-team-edit="${e(item.memberId || item.id)}" aria-label="Edit ${e(item.name)}" ${disabled}>Edit</button><button class="text-action" type="button" data-team-archive="${e(item.memberId || item.id)}" aria-label="Archive ${e(item.name)}" ${disabled}>Archive</button></div></article>`).join("") || (!data.loading && !data.error ? empty("No team members logged yet.") : "")}
    </section>`;
  }
  const todayValue = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const input = (name, label, value = "", type = "text", extra = "") => `<label>${label}<input name="${name}" type="${type}" value="${e(value)}" ${extra}></label>`;
  const area = (name, label, value = "", max = 4000) => `<label class="artist-wide">${label}<textarea name="${name}" rows="5" maxlength="${max}">${e(value)}</textarea></label>`;
  const select = (name, label, values) => `<label>${label}<select name="${name}">${values.map(([value, text]) => `<option value="${e(value)}">${e(text)}</option>`).join("")}</select></label>`;
  const empty = (text) => `<p class="artist-empty">${e(text)}</p>`;
  const metric = (label, value, unit = "") => `<div class="artist-metric"><span>${e(label)}</span><strong>${value == null ? "Not entered" : e(Number(value).toLocaleString()) + unit}</strong></div>`;
  const form = (kind, title, body) => `<details class="artist-editor"><summary>${title}</summary><form data-artist-form="${kind}" class="artist-form">${body}<div class="artist-wide"><button class="button button-primary" type="submit">${kind === "draft" ? "Save draft" : "Save to artist profile"}</button></div></form></details>`;
  const entryStamp = (item) => `<small>Manual entry · ${e(item.date || item.createdAt?.slice(0, 10))} · ${e(item.author)}</small>`;

  const setupDefinitions = [["Set up under Kijiji",["Intake form completed and saved","Management agreement signed and on file","Point person and backup named; artist added to the Roster","Group text started with the artist and their Kijiji team","Team inventory done: everyone involved in their career","Current contracts and deals logged (terms, end dates)"]],["Booking",["Booking agent in place, or introductions made","Booking plan written: markets, fee range, live setup, riders"]],["Music and income",["Distribution in place, with the account owned by the artist","Catalogue inventory built: every release, track, and version","Catalogue audit done: metadata, credits, splits, owners","Publishing registered: PRO, MLC, and admin if needed","Master income registered: SoundExchange, Content ID, neighboring rights","Streaming, merch, and fan platforms set up to get paid","Sync and licensing set up (catalogs, library, pitches)"]],["Who Has It and Buy.Live",["Signed up for Who Has It and Buy.Live","Profile, photos, and gifting preferences completed","First brand and gifting opportunities identified"]],["The basics",["Accounts and handles claimed; access documented","Business entity, bank account, and accountant or business manager set","Artist name, logo, and likeness ownership confirmed","Emergency contact and communication preferences on file"]],["Plan",["Goals conversation held with the artist","12–18 month plan written and agreed","Plan items added to the From the Plan block below","Monthly update to the artist scheduled"]]];
  const setupStatuses = ["Needs confirmation","Verified","Not started","Not applicable"];
  const showSetup = (client) => /^(active|onboarding)$/i.test(String(client?.status || "").trim());
  function renderSetup(client, data) {
    if (!showSetup(client)) return "";
    if (data.loading || data.error) return `<section class="artist-section"><h3>Artist Setup Checklist</h3><p>${data.error ? "Checklist unavailable. Retry loading the profile." : "Loading checklist…"}</p></section>`;
    const current = new Map();
    for (const entry of data.entries) {
      if (entry.kind === "artist-setup" && !current.has(entry.item)) current.set(entry.item, entry.status);
    }
    const lead = client.owner || "Talent lead not assigned";
    const ownership = `<div class="artist-contact-grid"><div><h4>Talent lead: ${e(lead)}</h4><p>Owns the artist relationship, intake, goals, gathering decisions and approved assets, and following through on commitments.</p></div><div><h4>Business and finance: Joe</h4><p>Owns agreements, deal terms, budgets, and business and money follow-up across all Kijiji clients.</p></div><div><h4>Digital owner: Max</h4><p>Owns websites and hosting, dashboard and digital access, approved platform setup and publishing, and analytics.</p></div></div><p>Collaborate as needed. The named owner is responsible for moving the work forward.</p>`;
    const checklistOwner = (item) => ({
      2: "Joe: management agreement",
      6: "Joe: contracts and deal terms",
      7: lead + ": booking introductions · Joe: business terms",
      8: lead + ": live and market plan · Joe: fees and terms",
      9: "Max: technical setup when in scope · Joe: distribution terms and account ownership · " + lead + ": artist approvals",
      11: "Joe: rights, credits, splits, and ownership",
      12: "Joe: publishing registrations",
      13: "Joe: rights and royalty registrations · Max: approved Content ID setup",
      14: "Joe: payments and payout readiness · Max: approved platform setup",
      15: "Joe: sync and licensing business terms · " + lead + ": artist coordination",
      16: "Max: approved platform setup · " + lead + ": artist consent",
      17: "Max: profile setup · " + lead + ": approved assets and preferences",
      18: "Joe: brand opportunities and terms · " + lead + ": artist fit",
      19: "Max: digital access setup and documentation · " + lead + ": artist authorization",
      20: "Joe: entity, banking, and finance coordination",
      21: "Joe: name, logo, and likeness ownership"
    }[item] || lead);
    const canEdit = typeof isAdminUser === "function" && isAdminUser();
    const names = [...new Set([client.owner, "Joe", "Max"].filter(Boolean))];
    const ownerNames = (item) => {
      const business = [2,6,7,8,9,11,12,13,14,15,18,20,21].includes(item);
      const digital = [9,13,14,16,17,19].includes(item);
      const talent = !business && !digital || [7,8,9,15,16,17,18,19].includes(item);
      return [...new Set([business ? "Joe" : "", digital ? "Max" : "", talent ? client.owner : ""].filter(Boolean))];
    };
    const filterOwner = names.includes(data.setupOwner) ? data.setupOwner : "";
    let index = 0;
    const model = setupDefinitions.map(([name, items]) => [name, items.map(label => {
      const item = ++index;
      return { item, label, status: current.get(item) || "Needs confirmation" };
    })]);
    const verifiedCount = rows => rows.filter(row => row.status === "Verified").length;
    const ring = (done, total) => {
      const percent = total ? Math.round(done * 100 / total) : 0;
      return `<span class="setup-ring" aria-hidden="true"><svg viewBox="0 0 40 40" focusable="false"><circle cx="20" cy="20" r="16" pathLength="100"/><circle class="setup-ring-value" cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${percent} 100" transform="rotate(-90 20 20)"/></svg><b>${done}</b></span>`;
    };
    const all = model.flatMap(([, rows]) => rows);
    const count = verifiedCount(all);
    const groups = model.map(([name, allRows]) => {
      const shown = filterOwner ? allRows.filter(row => ownerNames(row.item).includes(filterOwner)) : allRows;
      if (!shown.length) return "";
      const done = verifiedCount(shown);
      const open = data.openSetupGroups?.includes(name) || (!data.openSetupGroups && name === setupDefinitions[0][0]);
      const rows = shown.map(({item, label, status}) => {
        const verified = status === "Verified";
        const ids = ownerNames(item);
        return `<li class="setup-item" data-check-state="${verified ? "verified" : "open"}">
          <span class="setup-check" aria-hidden="true">${verified ? '<svg viewBox="0 0 16 16" focusable="false"><path d="M3.5 8l3 3 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ""}</span>
          <div class="setup-item-copy"><${canEdit ? 'label for="artist-setup-' + item + '"' : 'strong'}>${e(label)}</${canEdit ? "label" : "strong"}><p class="team-task-context">${e(checklistOwner(item))}</p></div>
          <div class="setup-item-controls">${ids.map(owner => `<span class="setup-initial" title="${e(owner)}" aria-hidden="true">${e(owner.slice(0,1).toUpperCase())}</span>`).join("")}
          ${canEdit ? `<select id="artist-setup-${item}" data-artist-setup-item="${item}" ${data.busy ? "disabled" : ""}>${setupStatuses.map(value => `<option${status === value ? " selected" : ""}>${e(value)}</option>`).join("")}</select>` : `<span class="status-pill">${e(status)}</span>`}</div>
        </li>`;
      }).join("");
      return `<details class="setup-card" data-setup-group="${e(name)}"${open ? " open" : ""}><summary>
        ${ring(done, shown.length)}<span class="setup-card-heading"><strong>${e(name)}</strong><span>${done} of ${shown.length} verified</span></span><span class="setup-chevron" aria-hidden="true"></span>
        </summary><ul class="setup-rows">${rows}</ul><div class="setup-card-foot">${shown.length - done} not yet verified</div></details>`;
    }).join("");
    const view = filterOwner ? all.filter(row => ownerNames(row.item).includes(filterOwner)) : all;
    return `<section class="artist-section artist-setup"><div class="artist-section-head"><h3>Artist Setup Checklist</h3><span class="status-pill">${count} / ${all.length} verified</span><button class="button button-primary" type="button" data-roadmap-add-task="${e(client.id)}">Add task</button></div>
      <p>Confirm what’s in place here. Mark items that don’t fit this client as Not applicable. Use the task list for agreed next actions.</p>
      <details class="artist-editor setup-ownership"><summary>Who owns what</summary>${ownership}</details>
      <div class="setup-toolbar"><div class="setup-filters" role="group" aria-label="Filter checklist by owner">${["", ...names].map(name => `<button type="button" data-setup-owner="${e(name)}" aria-pressed="${filterOwner === name}"${data.busy ? " disabled" : ""}>${e(name || "All owners")}</button>`).join("")}</div><span class="setup-visible" role="status">${filterOwner ? `${verifiedCount(view)} of ${view.length} verified for ${e(filterOwner)}` : ""}</span></div>
      <div class="setup-cards">${groups || empty("No checklist items match this owner.")}</div>
    </section>`;
  }

  const socialPlatforms = { x: "X", facebook: "Facebook", instagram: "Instagram", twitch: "Twitch", tiktok: "TikTok", youtube: "YouTube", website: "Website", spotify: "Spotify", appleMusic: "Apple Music", whoHasIt: "Who Has It" };
  const socialIconPaths = {"x":"<path d=\"M4 4h4.4L20 20h-4.4L4 4Zm15.6 0-6.2 7.2M4.4 20l6.4-7.5\"/>","facebook":"<path d=\"M14 21v-8h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3c-3.5 0-5 2-5 5v2H7v4h3v8\" fill=\"currentColor\" stroke=\"none\"/>","instagram":"<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><circle cx=\"17.5\" cy=\"6.5\" r=\".7\" fill=\"currentColor\" stroke=\"none\"/>","twitch":"<path d=\"M4 3h17v12l-4 4h-4l-4 3v-3H4zM11 7v5m5-5v5\"/>","tiktok":"<path d=\"M14 3v12a4.5 4.5 0 1 1-4.5-4.5M14 3a6 6 0 0 0 6 6\" stroke-width=\"3\"/>","youtube":"<rect x=\"2\" y=\"5\" width=\"20\" height=\"14\" rx=\"4\" fill=\"currentColor\" stroke=\"none\"/><path d=\"m10 8 6 4-6 4z\" fill=\"var(--artist-social-icon-cutout, #fff)\" stroke=\"none\"/>","website":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"9\"/><path d=\"M3 12h18\"/>","spotify":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M6.5 9a13 13 0 0 1 11 1m-10 3a11 11 0 0 1 9 1m-8 2a9 9 0 0 1 7 .7\"/>","appleMusic":"<path d=\"M9 18V5l11-2v13M9 9l11-2\"/><ellipse cx=\"6\" cy=\"18.5\" rx=\"3\" ry=\"2\" fill=\"currentColor\"/><ellipse cx=\"17\" cy=\"16.5\" rx=\"3\" ry=\"2\" fill=\"currentColor\"/>"};
  socialIconPaths.whoHasIt = '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13m0-13H8.5A2.5 2.5 0 1 1 11 5.5L12 8zm0 0h3.5A2.5 2.5 0 1 0 13 5.5L12 8z"/>';
  const socialIcon = (key) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-3px;margin-inline-end:7px">${socialIconPaths[key]}</svg>`;
  const socialMotionStyles = `<style>.artist-social-tile a.social-motion-link{position:relative;display:flex;align-items:center;min-height:24px;width:fit-content;max-width:100%}
.social-motion-link .social-motion-float{position:absolute;bottom:100%;left:50%;z-index:3;display:grid;place-items:center;width:44px;height:44px;border:1px solid var(--line,#ddd);border-radius:13px;color:var(--white,#222);background:var(--espresso,#fff);box-shadow:0 6px 16px #0002;pointer-events:none;opacity:0;transform:translate(-50%,6px) rotate(-8deg) scale(.88)}
.social-motion-float svg{width:24px;height:24px;margin:0!important}
.social-motion-link:focus-visible{outline:2px solid currentColor;outline-offset:4px;border-radius:3px}
@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){.social-motion-link .social-motion-float{transition:opacity .18s ease,transform .22s ease}.social-motion-link:is(:hover,:focus-visible) .social-motion-float{opacity:1;transform:translate(-50%,-5px) rotate(0) scale(1)}.social-motion-link:active .social-motion-float{transform:translate(-50%,-5px) scale(.94)}}
@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:reduce){.social-motion-link:is(:hover,:focus-visible) .social-motion-float{opacity:1;transform:translate(-50%,-5px)}}</style>`;
  function renderSocialLinks(profile, entry, data) {
    if (data.loading || data.error) return "";
    const links = Object.fromEntries(Object.keys(socialPlatforms).map(key => [key, safeUrl(entry && Object.hasOwn(entry, key) ? entry[key] : profile[key])]));
    const editable = typeof isAdminUser === "function" && isAdminUser();
    const cards = Object.entries(socialPlatforms).map(([key,label]) => `<li class="artist-social-tile">${links[key] ? `<a class="social-motion-link" href="${e(links[key])}" target="_blank" rel="noopener noreferrer" aria-label="${e(label)} (opens in a new tab)"><span class="social-motion-float" aria-hidden="true">${socialIcon(key)}</span>${socialIcon(key)}<span>${e(label)} ↗</span></a>` : `<strong>${e(label)}</strong><span class="artist-contact-empty">Not added</span>`}</li>`).join("");
    return `${socialMotionStyles}<div class="artist-section-head"><h3>Social links</h3></div><ul class="artist-social-grid">${cards}</ul>${editable ? form("social-links", "Edit social links", Object.entries(socialPlatforms).map(([key,label]) => input(key, (key === "whoHasIt" ? label + " shop URL" : label + " profile URL"), links[key], "url", 'maxlength="500" placeholder="https://"')).join("")) : ""}`;
  }
  function taskRow(task) {
    return `<button class="artist-record team-task-row" type="button" data-jump-action="${e(task.id)}"><span class="team-task-dot" aria-hidden="true"></span><span><strong>${e(task.title || task.name)}</strong><span class="team-task-context">${e(task.owner || "Owner needed")} · ${task.dueDate ? e(formatDate(task.dueDate)) : "Date needed"}</span></span><span class="status-pill">${e(task.status || "Open")}</span></button>`;
  }
  function renderRoadmap(client, tasks, events, data) {
    const milestones = events.filter(event => /^milestone$/i.test(event.type || "")).sort((a,b) => String(a.name).localeCompare(String(b.name), undefined, {numeric: true}));
    const grouped = new Set();
    const groups = milestones.map((milestone, index) => {
      const number = String(milestone.name || "").match(/^(\d+)[.\s]/)?.[1];
      // The approved Medusa reset predates stored milestone context on some records.
      // Only these exact, agreed task titles use a fallback; other tasks stay ungrouped.
      const approvedMedusaGroups = {
        "hold medusa listening and direction session": "1",
        "review and edit strategic plan for medusa": "1",
        "finalize management agreement following independent attorney review": "1",
        "establish medusa communication rhythm": "1",
        "inventory released and unreleased catalog": "2",
        "assess master ownership and existing rights obligations": "2",
        "audit publishing registrations and royalty collection": "2",
        "map medusa’s existing relationships": "3",
        "assess team strengths and support gaps": "3",
        "confirm outstanding hip hop under the big top items": "4",
        "follow up on marcus johnson/ln show and opportunities": "4",
        "review collaboration project idea": "4",
      };
      const linked = tasks.filter(task => {
        const linkedId = String(task.notes || "").match(/Roadmap milestone ID: ([^\n]+)/)?.[1];
        if (linkedId) return linkedId === milestone.id;
        const explicit = String(task.notes || "").match(/milestone\s+(\d+)\s*:/i)?.[1];
        const approved = /^medusa$/i.test(client.name) ? approvedMedusaGroups[String(task.title || task.name || "").trim().toLowerCase()] : undefined;
        return Boolean(number) && (explicit || approved) === number;
      });
      linked.forEach(task => grouped.add(task.id));
      const done = linked.filter(isComplete).length;
      const open = data.openGroups ? data.openGroups.includes(milestone.id) : index === 0;
      return `<details class="team-milestone" data-roadmap-group="${e(milestone.id)}" ${open ? "open" : ""}><summary><span class="team-milestone-number">${index+1}</span><strong>${e(String(milestone.name).replace(/^\d+[.\s]+/, ""))}</strong><span>${done} / ${linked.length} actions</span></summary><div class="team-milestone-body"><p>${e(milestone.notes || "Open the milestone to review its completion conditions.")}</p><button class="text-action" data-jump-event="${e(milestone.id)}">Edit milestone →</button>${linked.map(taskRow).join("") || empty("No tasks linked by milestone number yet. Choose this milestone in the task editor to link an action.")}</div></details>`;
    }).join("");
    const remaining = tasks.filter(task => !grouped.has(task.id));
    return `<div class="artist-section-head"><div><h3>Roadmap</h3><p>Outcomes first. Actions underneath.</p></div><div class="meeting-actions"><button class="button button-secondary" data-roadmap-add-task="${e(client.id)}">Add Task</button><button class="button button-primary" data-roadmap-add-milestone="${e(client.id)}">Add Milestone</button></div></div><section class="artist-section"><h4>Next step</h4>${getClientNextTask(client.id) ? taskRow(getClientNextTask(client.id)) : empty("No open tasks. Add the next agreed action.")}</section><div class="team-roadmap">${groups || empty("Add the first milestone for this client.")}</div>${remaining.length ? `<details class="team-milestone" open><summary><strong>Other actions</strong><span>${remaining.length} tasks</span></summary><div class="team-milestone-body">${remaining.map(taskRow).join("")}</div></details>` : ""}`;
  }
  function renderMeetings(data) {
    const latest = data.entries.find(entry => entry.kind === "meeting") || {};
    const history = data.entries.filter(entry => entry.kind === "meeting" && entry.mode === "recap");
    const draft = latest.mode === "recap" ? { ...latest, meetingDate: "", meetingTime: "", notes: "", decisions: "", actions: "" } : latest;
    const zoom = safeUrl(latest.zoomUrl);
    const agenda = draft.agenda || "Artist check-in\nReview last week’s commitments\nResolve decisions and blockers\nAgree on the next three priorities";
    return `<div class="team-meeting-head"><div><p class="eyebrow">Internal team check-in</p><h3>${latest.mode !== "recap" && latest.meetingDate ? e(formatDate(latest.meetingDate)) + " · " + e(latest.meetingTime) : "Set up the next conversation"}</h3><p>${e(latest.timeZone || "America/New_York")} · ${e(latest.lead || "Lead manager needed")}</p></div>${zoom ? `<a class="button button-primary" href="${e(zoom)}" target="_blank" rel="noopener noreferrer">Join Zoom →</a>` : '<span class="status-pill">Add a Zoom link below</span>'}</div><p class="artist-notice">Internal notes save to the shared artist profile in Notion. Saving does not send invitations, texts, or create a Google Calendar event. Use Events & tickets to manage the connected calendar.</p><form data-artist-form="meeting" class="artist-form"><input type="hidden" name="mode" value="draft">${input("zoomUrl", "Zoom meeting link", draft.zoomUrl, "url")}${input("lead", "Lead manager", draft.lead)}${input("meetingDate", "Next meeting date", draft.meetingDate, "date")}${input("meetingTime", "Meeting time", draft.meetingTime, "time")}${input("timeZone", "Meeting timezone (e.g. America/New_York)", draft.timeZone || "America/New_York")}${area("agenda", "Agenda", agenda)}${area("notes", "Internal notes", draft.notes)}${area("decisions", "Decisions agreed", draft.decisions)}${area("actions", "Next actions · owner · due date", draft.actions)}<div class="artist-wide meeting-actions"><button class="button button-primary" type="submit" value="draft">Save meeting draft</button><button class="button button-secondary" type="submit" value="recap">Save recap to history</button></div></form><section class="artist-section"><h3>Past meeting recaps</h3>${history.map(entry => `<details class="artist-editor"><summary>${e(entry.meetingDate || entry.createdAt?.slice(0,10))} · ${e(entry.author)}</summary><p>${e(entry.meetingTime)} ${e(entry.timeZone)} · Lead: ${e(entry.lead || "Not assigned")}</p><h4>Notes</h4><p class="artist-prewrap">${e(entry.notes)}</p><h4>Decisions</h4><p class="artist-prewrap">${e(entry.decisions)}</p><h4>Next actions</h4><p class="artist-prewrap">${e(entry.actions)}</p></details>`).join("") || empty("No recaps yet. Save the first one after your check-in.")}</section>`;
  }
  async function api(clientId, body) {
    const response = await fetch(`/api/notion-clients?view=artist-workspace&clientId=${encodeURIComponent(clientId)}`, { method: body ? "POST" : "GET", headers: getRequestHeaders(), ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await parseJsonResponse(response);
    if (!response.ok) throw new Error(result.message || "Unable to load artist workspace.");
    return result;
  }
  function render(client, host) {
    const key = `${state.teamUser?.email || state.teamUser?.owner || "session"}:${client.id}`;
    let data = cache.get(key);
    if (!data) { data = { entries: [], tab: 0, loading: true, forms: {} }; cache.set(key, data); }
    if (data.loadedAt && Date.now() - data.loadedAt > 60000 && !data.loading && !data.busy) { data.loading = true; data.requested = false; data.error = ""; }
    const retainedOpen = Array.from(host.querySelectorAll("details[open][data-roadmap-group]")).map(el => el.dataset.roadmapGroup);
    const oldLegacy = host.querySelector("[data-artist-legacy]");
    const legacy = oldLegacy ? Array.from(oldLegacy.children).filter((node) => node.tagName !== "SUMMARY").map((node) => node.outerHTML).join("") : host.innerHTML;
    const legacyTemplate = document.createElement('template'); legacyTemplate.innerHTML = legacy;
    legacyTemplate.content.querySelectorAll('.client-roadmap').forEach(node => node.remove());
    const strategy = artistStrategy(client);
    if (strategy) {
      const notes = legacyTemplate.content.querySelector(".detail-notes");
      if (notes) notes.textContent = strategy.remainder;
    }
    const clientDetails = legacyTemplate.innerHTML;
    const profile = data.entries.find((item) => item.kind === "profile") || {};
    const privatePhoto = data.entries.find(item => item.kind === "profile-photo")?.image;
    const photo = (typeof privatePhoto === "string" && privatePhoto.length <= 106691 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(privatePhoto) ? privatePhoto : "") || safeUrl(profile.photo) || photos[client.name.toLowerCase()];
    host.innerHTML = `<button type="button" class="text-action workspace-back" data-back-to-roster>← All clients & projects</button><div class="artist-header">${photo ? `<img src="${e(photo)}" alt="${e(client.name)}" class="artist-portrait">` : `<span class="artist-avatar" aria-hidden="true">${e(client.name.slice(0, 1))}</span>`}<div><p class="eyebrow">${typeof isProjectClient === "function" && isProjectClient(client) ? "Project workspace" : "Artist workspace"}</p><h2>${e(client.name)}</h2><p>${e(typeof isProjectClient === "function" && isProjectClient(client) ? getProjectMetadata(client).format : client.category || "Talent")} · ${e(client.owner || "Assign a team member")}</p>${assetFolderButton(client)}</div><span class="status-pill">${e(client.status)}</span></div>
      <nav class="artist-tabs" aria-label="Artist profile sections">${tabs.map((tab, index) => `<button type="button" data-artist-tab="${index}" aria-current="${index === data.tab ? "page" : "false"}">${tab}</button>`).join("")}</nav>
      ${contacts(client, profile, data)}
      <p class="artist-message" role="status">${e(data.message || "")}</p><div data-artist-content></div><details data-artist-legacy ${data.tab === 0 ? "" : "hidden"}><summary>More client details</summary>${clientDetails}</details>`;
    const panel = host.querySelector("[data-artist-content]");
    const tasks = getRelated(state.actions, client.id).sort((a,b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || String(a.title).localeCompare(String(b.title)));
    const events = getRelated(state.events, client.id);
    const files = state.documents.filter((item) => item.clientIds?.includes(client.id));
    const tickets = data.entries.filter((item) => item.kind === "tickets").sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    if (data.tab === 0) {
      panel.innerHTML = `${renderArtistStrategy(strategy)}${renderTeam(client, data)}${podcastListeningSection(client)}${typeof renderProjectSummary === "function" ? renderProjectSummary(client) : ""}<div class="artist-metrics">${metric("Open tasks", tasks.filter((t) => !isComplete(t)).length)}${metric("Linked events", events.length)}${metric("Shared files", state.documentsError && !state.documentsLoaded ? null : files.length)}</div><section class="artist-section"><h3>Current priority</h3><p>${e(getClientNextStep(client))}</p><div class="artist-section-head"><h3>Next actions</h3><button class="text-action" type="button" data-overview-roadmap>Open roadmap →</button></div>${tasks.filter(t => !isComplete(t)).slice(0,3).map(taskRow).join("") || empty("No open tasks. Add the next agreed action.")}</section>${typeof renderWriterProjects === "function" ? renderWriterProjects(client) : ""}`;
    } else if (data.tab === 1) {
      const owners = [...new Set(tasks.map(t => t.owner || "Unassigned"))];
      panel.innerHTML = `${renderSetup(client, data)}<div class="artist-section-head"><h3>${showSetup(client) ? "Next actions" : "Client tasks"}</h3><button class="button button-primary" data-roadmap-add-task="${e(client.id)}">Add task</button></div><div class="artist-task-filters"><label>Owner<select data-task-owner><option value="">Everyone</option>${owners.map(owner => `<option ${data.taskOwner === owner ? "selected" : ""}>${e(owner)}</option>`).join("")}</select></label><label>Status<select data-task-status>${["Open", "All", "Done", "Waiting"].map(status => `<option ${status === (data.taskStatus || "Open") ? "selected" : ""}>${status}</option>`).join("")}</select></label></div><div data-artist-task-list>${tasks.filter(t => (!data.taskOwner || (t.owner || "Unassigned") === data.taskOwner) && ((data.taskStatus || "Open") === "All" || (data.taskStatus || "Open") === "Open" && !isComplete(t) || data.taskStatus === "Done" && isComplete(t) || data.taskStatus === "Waiting" && /waiting/i.test(t.status))).map(taskRow).join("") || empty("No tasks match these filters.")}</div>${showSetup(client) ? '<section class="artist-section"><h3>From the Plan</h3><p>Add plan items after the 12–18 month plan is agreed.</p></section>' : ""}`;
    } else if (data.tab === 5) {
      panel.innerHTML = renderRoadmap(client, tasks, events, data, retainedOpen);
    } else if (data.tab === 6) {
      panel.innerHTML = renderMeetings(data);
    } else if (data.tab === 2) {
      const eventDay = (event) => /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(String(event.date || "")) ? String(event.date).slice(0, 10) : "";
      const today = todayValue();
      const sorted = [...events].sort((a,b) => (eventDay(a) || "9999").localeCompare(eventDay(b) || "9999") || String(a.name).localeCompare(String(b.name)));
      const upcoming = sorted.filter(event => eventDay(event) >= today && !/^(cancel(?:l)?ed|completed|past)$/i.test(String(event.status || "").trim()));
      const upcomingIds = new Set(upcoming.map(event => event.id));
      const other = sorted.filter(event => !upcomingIds.has(event.id)).reverse();
      const calendarIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/></svg>';
      const dateInfo = event => {
        if (!eventDay(event)) return "Date not set";
        const date = formatDate(eventDay(event));
        const raw = String(event.date);
        const time = /T\d{2}:\d{2}/.test(raw) ? new Date(raw) : null;
        const explicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
        return time && Number.isFinite(+time) && explicitZone ? date + " · " + new Intl.DateTimeFormat("en-US", {hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(time) : date;
      };
      const row = event => {
        const ticket = tickets.find(item => item.eventId === event.id);
        return `<li class="artist-event-row"><button type="button" class="artist-event-open" data-jump-event="${e(event.id)}"><span><strong>${e(event.name)}</strong><small>${calendarIcon}${e(dateInfo(event))}</small></span><span class="artist-event-badges">${event.type ? `<span class="artist-event-badge">${e(event.type)}</span>` : ""}${event.status ? `<span class="artist-event-status">${e(event.status)}</span>` : ""}</span></button>${ticket ? `<div class="artist-event-sales"><div class="artist-metrics">${metric("Tickets sold",ticket.sold)}${metric("Remaining capacity",ticket.capacity == null ? null : Math.max(0,ticket.capacity-ticket.sold))}${metric(`Revenue (${ticket.currency})`,ticket.revenue)}</div>${entryStamp(ticket)}${safeUrl(ticket.ticketUrl) ? `<p><a href="${e(ticket.ticketUrl)}" target="_blank" rel="noopener noreferrer">Open ticket page ↗</a></p>` : ""}</div>` : ""}</li>`;
      };
      panel.innerHTML = `<section class="artist-event-card" aria-label="Upcoming events"><div class="artist-event-head"><h3>${calendarIcon} Upcoming events</h3><button type="button" class="button button-primary" data-artist-add-event>Add internal event</button></div>${upcoming.length ? `<ul class="artist-event-list">${upcoming.map(row).join("")}</ul>` : empty("No upcoming internal events for this client.")}${other.length ? `<details class="artist-event-history"><summary>Past, canceled &amp; undated events (${other.length})</summary><ul class="artist-event-list">${other.map(row).join("")}</ul></details>` : ""}</section>${window.googleCalendar?.profile(client) || ""}<section class="artist-section artist-ticket-section"><h3>Ticket sales</h3><p>Sales are entered manually.</p>${events.length ? form("tickets", "Record a sales update", select("eventId", "Event", events.map((event) => [event.id, event.name])) + input("date", "As of", todayValue(), "date", "required") + input("sold", "Total tickets sold", "", "number", 'required min="0" step="1"') + input("capacity", "Event capacity (optional)", "", "number", 'min="0" step="1"') + input("revenue", "Total revenue (optional)", "", "number", 'min="0" step="0.01"') + select("currency", "Currency", ["USD", "CAD", "GBP", "EUR"].map((v) => [v,v])) + input("ticketUrl", "Ticket page (optional)", "", "url")) : ""}${tickets.length ? `<details class="artist-editor"><summary>Sales history</summary>${tickets.map((t) => `<p>${e(t.eventName)} · ${t.sold} sold · ${t.revenue == null ? "Revenue not entered" : e(t.currency + " " + t.revenue)}<br>${entryStamp(t)}</p>`).join("")}</details>` : ""}</section>`;
    } else if (data.tab === 3) {
      panel.innerHTML = renderSocialLinks(profile, data.entries.find(item => item.kind === "social-links"), data) + (data.loading || data.error ? "" : podcastListeningSection(client, "socials"));
    } else {
      panel.innerHTML = `<div class="artist-section-head"><h3>Client files & brand kit</h3><div class="meeting-actions"><button class="button button-primary" data-artist-files-upload>Upload file</button><button class="button button-secondary" data-artist-files>Open client folder</button></div></div><p>Keep logos, brand guides, contracts, and campaign assets together.</p>${files.map((file) => `<article class="artist-record"><strong>${e(file.name)}</strong><span>${e(file.category)}</span>${safeUrl(file.fileUrl) ? `<a href="${e(file.fileUrl)}" target="_blank" rel="noopener noreferrer">Open file ↗</a>` : ""}</article>`).join("") || empty(state.documentsError ? "Files are unavailable. Open the client folder to retry loading." : "No linked files yet. Open the client folder to upload the first file.")}`;
    }
    if (data.loading || data.error) {
      const notice = document.createElement("p"); notice.className = "artist-notice"; notice.textContent = data.loading ? "Loading shared artist profile…" : data.error; panel.prepend(notice);
      if (data.error) { const retry = document.createElement("button"); retry.type = "button"; retry.textContent = "Retry loading"; retry.className = "button button-secondary"; retry.onclick = () => { data.error = ""; data.loading = true; data.requested = false; render(client, host); }; notice.append(" ", retry); }
    }
    panel.querySelectorAll("[data-team-edit]").forEach(button => { button.onclick = () => {
      if (data.teamEditor && data.forms["team-member"] && !window.confirm("Discard unsaved changes to this team member?")) return;
      delete data.forms["team-member"]; data.teamEditor = button.dataset.teamEdit; data.message = ""; render(client, host);
      host.querySelector('[data-artist-form="team-member"] [name="name"]')?.focus();
    }; });
    panel.querySelector("[data-team-cancel]")?.addEventListener("click", () => {
      delete data.forms["team-member"]; delete data.teamEditor; render(client, host);
    });
    panel.querySelectorAll("[data-team-archive]").forEach(button => { button.onclick = async () => {
      const id = button.dataset.teamArchive;
      const member = teamMembers(data.entries).find(item => (item.memberId || item.id) === id);
      if (!member || data.busy || !window.confirm("Archive " + member.name + " from this client’s team?")) return;
      data.busy = true; data.message = "Archiving…"; render(client, host);
      try {
        const result = await api(client.id, { kind: "team-member", mode: "archive", memberId: id });
        data.entries.unshift(result.entry);
        if (data.teamEditor === id) { delete data.teamEditor; delete data.forms["team-member"]; }
        data.message = "Team member archived.";
      } catch (error) { data.message = error.message; }
      finally { data.busy = false; if (cache.get(key) === data && state.selectedClientId === client.id) render(client, host); }
    }; });

    panel.querySelectorAll("[data-setup-owner]").forEach(button => {
      button.onclick = () => {
        if (data.busy || data.setupOwner === button.dataset.setupOwner) return;
        const desired = button.dataset.setupOwner;
        data.setupOwner = desired;
        data.openSetupGroups = desired ? setupDefinitions.map(([name]) => name) : [setupDefinitions[0][0]];
        render(client, host);
        Array.from(host.querySelectorAll("[data-setup-owner]")).find(el => el.dataset.setupOwner === desired)?.focus();
      };
    });
    panel.querySelectorAll("[data-artist-setup-item]").forEach((select) => {
      select.onchange = async () => {
        if (data.busy) return;
        const item = Number(select.dataset.artistSetupItem), status = select.value;
        data.openSetupGroups = Array.from(panel.querySelectorAll("[data-setup-group][open]"), el => el.dataset.setupGroup);
        data.busy = true; data.message = "Saving checklist…"; render(client, host);
        try {
          const result = await api(client.id, { kind: "artist-setup", item, status });
          data.entries.unshift(result.entry);
          data.message = "Checklist status saved.";
        } catch (error) { data.message = error.message; }
        finally {
          data.busy = false;
          if (cache.get(key) === data && state.selectedClientId === client.id) {
            render(client, host);
            host.querySelector(`[data-artist-setup-item="${item}"]`)?.focus();
          }
        }
      };
    });
    host.querySelectorAll("form[data-artist-form]").forEach((f) => {
      const saved = data.forms[f.dataset.artistForm];
      if (saved) { Object.entries(saved).forEach(([name, value]) => { if (f.elements[name]) f.elements[name].value = value; }); if (f.closest("details")) f.closest("details").open = true; }
      f.querySelectorAll("button").forEach((b) => { b.disabled = data.loading || Boolean(data.error) || data.busy || (b.hasAttribute("data-artist-generate") && !data.aiReady); });
      f.querySelectorAll("input, select, textarea").forEach((field) => { field.disabled = Boolean(data.busy); });
      f.oninput = () => { data.forms[f.dataset.artistForm] = Object.fromEntries(new FormData(f)); };
      f.onsubmit = async (event) => {
        event.preventDefault(); if (data.busy) return;
        const body = { ...Object.fromEntries(new FormData(f)), kind: f.dataset.artistForm };
        if (body.kind === "meeting") body.mode = event.submitter?.value || "draft";
        data.forms[body.kind] = Object.fromEntries(new FormData(f));
        data.busy = true; data.message = "Saving…"; render(client, host);
        try { const result = await api(client.id, body); data.entries.unshift(result.entry); delete data.forms[body.kind]; if (body.kind === "team-member") delete data.teamEditor; data.message = body.kind === "team-member" ? "Team member saved." : "Saved to the shared client profile."; }
        catch (error) { data.message = error.message; }
        finally { data.busy = false; if (cache.get(key) === data && state.selectedClientId === client.id) render(client, host); }
      };
    });
    host.querySelectorAll("[data-artist-tab]").forEach((button) => { button.onclick = () => { data.tab = Number(button.dataset.artistTab); render(client, host); host.querySelector(`[data-artist-tab="${data.tab}"]`).focus(); }; });
    host.querySelector('[data-back-to-roster]')?.addEventListener('click', () => { document.body.classList.remove('client-workspace-open'); location.hash = /luchador/i.test(client.name) ? 'projects' : 'clients'; document.querySelector('#clients')?.scrollIntoView({block: 'start'}); });
    host.querySelector('[data-overview-roadmap]')?.addEventListener('click', () => { data.tab = 5; render(client, host); });
    host.querySelector('[data-task-owner]')?.addEventListener('change', event => { data.taskOwner = event.target.value; render(client, host); });
    host.querySelector('[data-task-status]')?.addEventListener('change', event => { data.taskStatus = event.target.value; render(client, host); });
    host.querySelectorAll('[data-roadmap-group]').forEach(el => el.addEventListener('toggle', () => { data.openGroups = Array.from(host.querySelectorAll('[data-roadmap-group][open]')).map(group => group.dataset.roadmapGroup); }));
    host.querySelector('[data-artist-files-upload]')?.addEventListener('click', () => { state.documentFolder = client.id; renderDocuments(); location.hash = 'files'; openDocumentForm({ clientId: client.id }); });
    host.querySelector("[data-artist-add-event]")?.addEventListener("click", () => openEventForm(null, client.id));
    host.querySelector("[data-artist-files]")?.addEventListener("click", () => { state.documentFolder = client.id; renderDocuments(); location.hash = "files"; });
    host.querySelector("[data-artist-generate]")?.addEventListener("click", async () => {
      if (data.busy) return;
      const f = host.querySelector('[data-artist-form="draft"]');
      const values = Object.fromEntries(new FormData(f)); data.forms.draft = values;
      if (values.content && !window.confirm("Replace the current draft text with a new AI draft?")) return;
      data.busy = true; data.message = "Drafting with AI…"; render(client, host);
      try { const result = await api(client.id, { kind: "generate", format: values.format, brief: values.brief }); data.forms.draft.content = result.content; data.message = "Draft ready. Review it, then save to share with the team."; }
      catch (error) { data.message = error.message; }
      finally { data.busy = false; if (cache.get(key) === data && state.selectedClientId === client.id) render(client, host); }
    });
    host.querySelectorAll("[data-artist-copy]").forEach((button) => { button.onclick = async () => { try { await navigator.clipboard.writeText(data.entries.find((d) => d.id === button.dataset.artistCopy).content); button.textContent = "Copied"; } catch { button.textContent = "Select the draft text to copy"; } }; });
    if (data.loading && !data.requested) {
      data.requested = true;
      api(client.id).then((result) => { data.entries = result.entries; data.aiReady = result.aiReady; }).catch((error) => { data.error = error.message; }).finally(() => { data.loading = false; data.loadedAt = Date.now(); if (cache.get(key) === data && state.selectedClientId === client.id) render(client, host); });
    }
  }
  window.addEventListener("beforeunload", (event) => { if ([...cache.values()].some((data) => Object.keys(data.forms).length)) { event.preventDefault(); event.returnValue = ""; } });
  window.renderArtistWorkspace = render;
  window.showArtistMeeting = () => window.showArtistTourTab(6);
  window.showArtistTourTab = (index) => {
    const client = getClient(state.selectedClientId) || state.clients[0];
    if (!client) return;
    state.selectedClientId = client.id;
    const key = `${state.teamUser?.email || state.teamUser?.owner || "session"}:${client.id}`;
    render(client, els.detail);
    cache.get(key).tab = index;
    render(client, els.detail);
  };
})();
