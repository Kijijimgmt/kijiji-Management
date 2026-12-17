/* Kijiji Today: projection of authorized portal records, never a second task store. */
(() => {
  "use strict";
  const normalize = input => String(input || "").trim().toLowerCase();
  const blocked = item => Boolean(String(item.blocker || "").trim()) || normalize(item.status || item.stage) === "blocked";
  const validDate = value => {
    const key = String(value || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return "";
    const date = new Date(key + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : "";
  };
  const dateKey = value => validDate(value) || "9999-12-31";
  function selectAttention({ actions, decisions, opportunities, end, today, filter }) {
    const taskRows = items => items.map(item => ({ kind: "action", item }));
    const inRange = item => validDate(item.dueDate) && item.dueDate.slice(0,10) >= today && item.dueDate.slice(0,10) <= end;
    if (filter === "decision") return taskRows(decisions);
    if (filter === "blocked") return [
      ...taskRows(actions.filter(blocked)), ...opportunities.filter(blocked).map(item => ({ kind: "opportunity", item }))
    ];
    return taskRows(actions.filter(inRange));
  }
  function nextEvent(events, todayKey, now) {
    return events.filter(item => {
      if (!item.id || !String(item.name || item.title || "").trim() || normalize(item.status) !== "confirmed") return false;
      if (!validDate(item.date) || item.date.slice(0,10) < todayKey) return false;
      if (item.source !== "google") return true;
      const timestamp = Date.parse(item.lastSuccessAt);
      const start = Date.parse(item.start), end = Date.parse(item.end);
      return item.syncStatus === "connected" && Number.isFinite(timestamp) && now >= timestamp && now - timestamp <= 15 * 60000
        && Number.isFinite(start) && Number.isFinite(end) && end > start && (item.allDay ? item.end > todayKey : start >= now && end > now);
    }).sort((a,b) => dateKey(a.date).localeCompare(dateKey(b.date))
      || Number(!a.start || !!a.allDay) - Number(!b.start || !!b.allDay)
      || ((Date.parse(a.start) || 0) - (Date.parse(b.start) || 0))
      || String(a.name || a.title).localeCompare(String(b.name || b.title)))[0];
  }
  const platforms = [["Pocket Casts","pca.st"],["Amazon Music","music.amazon.com"],["Castbox","castbox.fm"],["iHeartRadio","www.iheart.com"]];
  function podcastLinks(client) {
    if (normalize(client.name) !== "bobby outside") return [];
    const lines = String(client.notes || "").split(/\r?\n/);
    const index = lines.findIndex(line => line.trim() === "Bobby Outside Podcast • Listening links");
    if (index === -1) return [];
    return platforms.flatMap(([label,hostname]) => {
      const line = lines.slice(index+1,index+5).find(s=>s.startsWith(label+": "));
      if (!line) return [];
      try {
        const url = new URL(line.slice(label.length+2).trim());
        return url.protocol === "https:" && url.hostname === hostname && !url.username && !url.password && !url.port
          ? [{label, url:url.href}] : [];
      } catch { return []; }
    });
  }
  if (typeof module === "object" && module.exports) {
    module.exports = { nextEvent, selectAttention, podcastLinks, validDate };
    return;
  }

  const view = document.querySelector("[data-kijiji-today]");
  if (!view) return;
  const queue = view.querySelector("[data-today-queue]");
  const spotlight = view.querySelector("[data-today-spotlight]");
  const roster = view.querySelector("[data-today-roster]");
  const scheduleStatus = view.querySelector("[data-today-sync]");
  const filters = { due:"Due this week", decision:"Waiting on a decision", blocked:"Blocked" };
  let filter = "due";

  function render() {
    if (!state.teamUser || !state.authSession || state.isLoading || state.portalError) {
      queue.textContent = state.portalError ? "Tasks could not load." : "";
      spotlight.textContent = state.portalError ? "Weekly Brief could not load." : "";
      roster.textContent = "";
      scheduleStatus.textContent = "";
      view.querySelectorAll("[data-today-count]").forEach(el=>{el.textContent="—";});
      return;
    }
    const owner = view.querySelector("[data-home-owner]")?.value || "";
    const owns = item => !owner || (owner === "me" ? ownerMatches(item.owner,state.teamUser.owner) : owner === "unassigned" ? !item.owner || normalize(item.owner)==="unassigned" : ownerMatches(item.owner,owner));
    const approvalVisible = item => isAdminUser() || !item.approvalOwner || ownerMatches(item.approvalOwner, state.teamUser.owner);
    const visibleTask = item => isCurrentRecord(item) && !isComplete(item) && !["canceled","cancelled"].includes(normalize(item.status)) && (normalize(item.status)!=="needs approval" || approvalVisible(item));
    const approvalScope = item => owns({...item, owner:item.approvalOwner || item.owner});
    const actions = state.actions.filter(visibleTask).filter(item => normalize(item.status)==="needs approval" ? approvalScope(item) : owns(item));
    const decisions = getDecisions().filter(approvalScope);
    const opportunities = state.opportunities.filter(isCurrentRecord).filter(item => !isComplete(item) && !["canceled","cancelled"].includes(normalize(item.status || item.stage))).filter(owns);
    const date = new Date();
    const today = toLocalISODate(date);
    const end = toLocalISODate(addDays(date, (7 - date.getDay()) % 7));
    const options = {actions, decisions, opportunities, today, end};
    for (const [key] of Object.entries(filters)) {
      const control = view.querySelector('[data-today-filter="' + key + '"]');
      const count = selectAttention({...options,filter:key}).length;
      control.setAttribute("aria-pressed", String(filter===key));
      control.querySelector("[data-today-count]").textContent = String(count);
    }
    const rows = selectAttention({...options, filter}).sort((a,b)=>dateKey(a.item.dueDate).localeCompare(dateKey(b.item.dueDate)));
    queue.innerHTML = rows.length ? rows.map(({kind,item})=>executiveRow(kind,item,
      [item.blocker && filter==="blocked" ? item.blocker : "", getClientName(item)].filter(Boolean).join(" · ")
    )).join("") : '<p class="kt-empty">No matching items.</p>';
    view.querySelector("[data-today-queue-title]").textContent = filters[filter];

    const event = nextEvent([
      ...state.events.filter(isCurrentRecord).filter(isLiveEvent),
      ...(window.googleCalendar?.events?.() || []).filter(isCurrentRecord).filter(isLiveEvent)
    ],today,date.getTime());
    scheduleStatus.textContent = window.googleCalendar?.summary?.() || "";
    const weekStart = toLocalISODate(addDays(date, -((date.getDay() + 6) % 7)));
    const due = selectAttention({...options,filter:"due"}).length;
    const waiting = selectAttention({...options,filter:"decision"}).length;
    const blockedCount = selectAttention({...options,filter:"blocked"}).length;
    const briefEvent = event && event.date.slice(0,10) <= end ? event : null;
    let commitment = '<p>No confirmed commitment left this week. <a href="#calendar">Open calendar</a></p>';
    if (briefEvent) {
      const when = briefEvent.source==="google" ? window.googleCalendar.when(briefEvent) : formatDate(briefEvent.date);
      const link = briefEvent.source==="google"
        ? '<button type="button" class="text-action" data-google-event-id="' + escapeHtml(briefEvent.id) + '">View event</button>'
        : '<button type="button" class="text-action" data-today-event="' + escapeHtml(briefEvent.id) + '">View event</button>';
      commitment = '<p><strong>Next confirmed:</strong> ' + escapeHtml(briefEvent.name || briefEvent.title) +
        ' · ' + escapeHtml(when || "Time not set") + (briefEvent.owner ? ' · ' + escapeHtml(briefEvent.owner) : '') + '</p>' + link;
    }
    spotlight.innerHTML = '<div class="kt-stage-art" aria-hidden="true"></div><div class="kt-stage-body"><p class="eyebrow">Week of ' +
      escapeHtml(formatDate(weekStart)) + '</p><h3>Weekly Brief</h3><p>' +
      escapeHtml(owner === "me" ? "My work" : owner ? owner === "unassigned" ? "Unassigned work" : owner + "’s work" : "Team work") +
      ' · current priorities</p><div class="kt-stage-facts"><div><small>Due this week</small><strong>' + due +
      '</strong></div><div><small>Waiting on a decision</small><strong>' + waiting +
      '</strong></div><div><small>Blocked</small><strong>' + blockedCount + '</strong></div></div>' + commitment + '</div>';

    roster.innerHTML = state.clients.filter(isActiveClient).map(client => {
      const next = state.actions.filter(visibleTask).filter(item => item.clientIds?.includes(client.id))
        .sort((a,b) => dateKey(a.dueDate).localeCompare(dateKey(b.dueDate)) || String(a.title || a.name).localeCompare(String(b.title || b.name)))[0];
      const name = String(client.name || "");
      const avatar = window.artistRosterPortrait?.(client) || '<span class="home-avatar">' + escapeHtml(name.split(/\s+/).slice(0,2).map(s=>s[0]).join("")) + '</span>';
      const links = podcastLinks(client).map(({label,url})=>'<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>').join("");
      return '<article class="kt-roster-card"><div class="kt-profile">' + avatar + '<div><h4>' + escapeHtml(name) + '</h4>' +
        (next && visibleTask(next) ? '<p>' + escapeHtml(next.title || next.name) + '</p>' : '') +
        '</div></div>' + (links ? '<div class="kt-listen" aria-label="Podcast listening links">' + links + '</div>' : '') +
        '<button type="button" class="kt-action" data-health-client-id="' + escapeHtml(client.id) + '">Open profile</button></article>';
    }).join("") || '<p class="kt-empty">No active roster records to show.</p>';
  }

  view.addEventListener("click", event => {
    const target = event.target.closest("[data-today-filter],[data-today-event],[data-health-client-id],[data-action-id],[data-opportunity-id]");
    if (!target || !state.teamUser || !state.authSession) return;
    if (target.dataset.todayFilter && Object.hasOwn(filters,target.dataset.todayFilter)) {
      filter = target.dataset.todayFilter;
      render();
    } else if (target.dataset.todayEvent) {
      const entry = state.events.find(item=>item.id===target.dataset.todayEvent && isCurrentRecord(item) && isLiveEvent(item));
      if (entry) openEventForm(entry);
    } else if (target.dataset.healthClientId) {
      const client = state.clients.find(item => item.id === target.dataset.healthClientId && isActiveClient(item));
      if (!client) return;
      state.selectedClientId = client.id;
      document.body.classList.add("client-workspace-open");
      location.hash = "clients";
      renderRows();
      renderDetail();
    } else if (target.dataset.actionId) {
      const task = state.actions.find(item => item.id === target.dataset.actionId && isCurrentRecord(item));
      if (task) openActionForm(task);
    } else if (target.dataset.opportunityId) {
      const lead = state.opportunities.find(item => item.id === target.dataset.opportunityId && isCurrentRecord(item));
      if (lead) openOpportunityForm(lead);
    }
  });
  view.querySelector("[data-home-owner]")?.addEventListener("change",render);
  // Existing renderer refreshes this hidden marker on record changes and calendar sync.
  // Observe only that marker, not any element Today writes to.
  const refreshMarker = view.querySelector("[data-home-open]");
  if (refreshMarker) new MutationObserver(()=>render()).observe(refreshMarker,{childList:true,characterData:true,subtree:true});
  const dashboard = document.querySelector("[data-dashboard-content]");
  if (dashboard) new MutationObserver(()=>render()).observe(dashboard,{attributes:true,attributeFilter:["hidden"]});
  render();
})();
