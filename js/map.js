(function() {
  'use strict';
  const board = document.getElementById('map-board');
  const search = document.getElementById('map-search');
  const inspector = document.getElementById('map-inspector');
  const collapsed = new Set();
  const esc = GHOST.esc;
  let selected = null;
  let destination = null;
  let route = [];
  let entities = new Map();
  let neighbors = new Map();
  const groups = [
    ['network', 'Network & firewalls', 'network', 0, '#36dca2'],
    ['external', 'External hosts', 'external', 0, '#ff7193'],
    ['workstation', 'Workstations', 'workstation', 1, '#00d4ff'],
    ['dc', 'Active Directory', 'ops', 1, '#e2ad55'],
    ['server', 'Servers', 'server', 2, '#ac99ff'],
    ['domain', 'DNS domains', 'external', 3, '#7df9ff'],
    ['ip', 'IP addresses', 'network', 3, '#7df9ff'],
    ['url', 'URLs', 'link', 3, '#7df9ff'],
    ['other', 'Other indicators', 'iocs', 3, '#7df9ff']
  ];
  let nodes = new Map();
  let links = [];

  GHOST.hostPosition = function(state, x = 0, y = 0) {
    const items = [...state.devices, ...state.notes, ...state.shots];
    while (items.some(item => x < item.x + (item.w || 196) + 16 && x + 208 > item.x &&
      y < item.y + (item.h || 108) + 16 && y + 90 > item.y)) {
      y += 100;
    }
    return { x, y };
  };

  GHOST.hostRole = function(name, type) {
    const label = name.split('.')[0];
    if (/(^|[-_])DC[-_]?\d*($|[-_])|^AAD-CONNECT/i.test(label)) return 'dc';
    if (type) return type;
    if (/^(FW|VPN|FIREWALL|GW)([-_]|\d|$)/i.test(label)) return 'network';
    if (/(SRV|SERVER)/i.test(label)) return 'server';
    return 'workstation';
  };

  function drawLinks() {
    if (!board.offsetWidth) return;
    const rect = board.getBoundingClientRect();
    const positions = new Map();
    nodes.forEach((button, id) => {
      const r = button.getBoundingClientRect();
      if (r.width) positions.set(id, { left: r.left - rect.left, right: r.right - rect.left,
        y: r.top - rect.top + r.height / 2 });
    });
    const svg = board.querySelector('svg.map-links');
    if (!svg) return;
    svg.replaceChildren();
    const arrow = document.createElementNS(svg.namespaceURI, 'defs');
    arrow.innerHTML = '<marker id="map-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" /></marker>';
    svg.append(arrow);
    links.forEach(link => {
      const a = positions.get(link.a);
      const b = positions.get(link.b);
      if (!a || !b) return;
      const same = a.left === b.left;
      const x = a.left <= b.left ? a.right : a.left;
      const end = a.left < b.left ? b.left : b.right;
      const bend = same ? x + 28 : (x + end) / 2;
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', 'M' + x + ',' + a.y + ' C' + bend + ',' + a.y + ' ' + bend + ',' + b.y + ' ' + end + ',' + b.y);
      if (link.indicator) path.classList.add('observation');
      else path.setAttribute('marker-end', 'url(#map-arrow)');
      svg.append(path);
      link.path = path;
    });
    trace(selected);
  }

  function trace(id) {
    board.classList.toggle('tracing', !!id);
    const nearby = new Set([id]);
    links.forEach(link => {
      const active = link.a === id || link.b === id;
      if (active) { nearby.add(link.a); nearby.add(link.b); }
      if (link.path) link.path.classList.toggle('lit', active);
    });
    nodes.forEach((button, key) => button.classList.toggle('dim', !!id && !nearby.has(key)));
  }

  // Host edges carry direction. Indicator sightings can be followed from either endpoint.
  function findRoute(start, end) {
    if (!end) return [];
    const queue = [start];
    const previous = new Map([[start, null]]);
    for (const id of queue) {
      if (id === end) break;
      for (const link of neighbors.get(id) || []) {
        if (!link.indicator && link.a !== id) continue;
        const next = link.a === id ? link.b : link.a;
        if (previous.has(next)) continue;
        previous.set(next, {id, link});
        queue.push(next);
      }
    }
    const path = [];
    if (!previous.has(end)) return path;
    for (let step = previous.get(end); step; step = previous.get(step.id)) path.unshift(step.link);
    return path;
  }

  function selectNode(id) {
    selected = id;

    destination = null;
    const item = entities.get(id);
    if (item) {
      if (item.name) GHOST.workspaceState.selDev = id;
      else GHOST.workspaceState.selIoc = id;
      search.value = '';
    }
    GHOST.renderMap();
    if (item) {
      inspector.scrollTop = 0;
      nodes.get(id)?.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
  }

  GHOST.clearMapSelection = () => selectNode(null);
  GHOST.selectedMapHost = () => entities.get(selected)?.name ? selected : '';

  function renderRoute() {
    const chain = document.createElement('ol');
    chain.className = 'map-chain';
    chain.setAttribute('aria-label', 'Connection path');
    let id = selected;
    for (let index = 0; index <= route.length; index++) {
      const item = entities.get(id);
      const row = document.createElement('li');
      const previous = route[index - 1];
      const next = route[index];
      const indicatorIds = [previous, next].filter(link => link?.indicator)
        .map(link => link.a === id ? link.b : link.a);
      const sightings = (item.events || []).filter(event =>
        indicatorIds.some(iocId => event.iocs?.includes(iocId)));
      const label = item.name ? GHOST.hostRole(item.name, item.type) : item.type;
      const relation = previous?.indicator ? 'Indicator link' : 'Host connection';
      if (previous) {
        row.className = previous.indicator ? 'via-indicator' : 'via-host';
        const caption = document.createElement('small');
        caption.textContent = relation;
        row.append(caption);
      }
      const button = document.createElement('button');
      button.innerHTML = GHOST.icon(item.name ? GHOST.DEVICE_META[label]?.icon || 'devices' : 'iocs', 20) +
        '<span><b>' + esc(item.name || item.value) + '</b><small>' + esc(GHOST.DEVICE_META[label]?.label || label) + ' · ' +
        esc(item.scope || item.status) + '</small></span>' + GHOST.icon('chevronRight', 15);
      button.onclick = () => selectNode(item.id);
      row.append(button);
      sightings.forEach(event => {
        const observation = document.createElement('p');
        observation.textContent = event.ts + ' · ' + event.action;
        row.append(observation);
      });
      chain.append(row);
      if (next) id = next.a === id ? next.b : next.a;
    }
    board.replaceChildren(chain);
    board.parentElement.scrollTo(0, 0);
  }

  function renderInspector(state) {
    const item = entities.get(selected);
    inspector.hidden = !item;
    if (!item) {
      inspector.replaceChildren();
      return;
    }
    const host = !!item.name;
    const adjacent = neighbors.get(selected);
    const role = host ? GHOST.hostRole(item.name, item.type) : item.type;
    const title = item.name || item.value;
    const events = [];
    for (const device of host ? [item] : state.devices) {
      for (const event of device.events || []) {
        if (host || (event.iocs || []).includes(selected)) events.push({event, device});
      }
    }
    events.sort((a, b) => (b.event.ts || '').localeCompare(a.event.ts || ''));
    inspector.innerHTML =
      '<div class="map-inspector-heading"><span>' + esc(GHOST.DEVICE_META[role]?.label || role) +
      '</span><button id="map-clear" class="icon-btn" aria-label="Clear selection" title="Clear selection (Esc)">' + GHOST.icon('x', 16) + '</button></div>' +
      '<h3>' + esc(title) + '</h3><div class="map-actions">' +
      (host ? '<button class="btn btn-sm btn-primary" id="map-add-event">Log event</button>' : '') +
      '<button class="btn btn-sm btn-ghost" id="map-open">Open ' + (host ? 'device' : 'indicator') + '</button></div>' +
      (item.vtReport ? '<p>VirusTotal · ' + esc(item.vtReport) + '</p>' : '') +
      '<label class="field-label" for="map-end">Trace to</label><select class="select select-sm" id="map-end"></select>' +
      '<div id="map-route" aria-live="polite"></div>' +
      '<h4>Connections · ' + adjacent.length + '</h4><div id="map-connections"></div>' +
      '<h4>Recent events · ' + events.length + '</h4>' +
      events.slice(0, 6).map(({event, device}) =>
        '<article><time>' + esc(event.ts) + '</time><small>' + esc(host ? event.source : device.name) +
        ' · ' + esc(event.severity) + '</small><p>' + esc(event.action) + '</p></article>').join('');
    inspector.querySelector('#map-clear').onclick = GHOST.clearMapSelection;
    inspector.querySelector('#map-open').onclick = () => {
      if (host) state.selDev = item.id;
      else state.selIoc = item.id;
      GHOST.switchView(host ? 'dev' : 'ioc');
    };
    if (host) inspector.querySelector('#map-add-event').onclick = () => GHOST.showQuickEventModal(selected);
    const picker = inspector.querySelector('#map-end');
    picker.add(new Option('Choose a destination', ''));
    entities.forEach((node, id) => {
      if (id !== selected) picker.add(new Option(node.name || node.value, id));
    });
    picker.value = destination || '';
    picker.onchange = () => {
      destination = picker.value || null;
      GHOST.renderMap();
      inspector.querySelector('#map-end').focus();
    };

    function appendStep(container, id, label) {
      const node = entities.get(id);
      const button = document.createElement('button');
      button.innerHTML = '<small>' + label + '</small>' + esc(node.name || node.value);
      button.onclick = () => selectNode(id);
      container.append(button);
    }

    const result = inspector.querySelector('#map-route');
    if (destination && !route.length) result.textContent = 'No path in this direction.';
    if (route.length) {
      const reset = document.createElement('button');
      reset.textContent = 'Return to grouped map';
      reset.onclick = () => selectNode(selected);
      result.append(reset);
    }
    adjacent.forEach(link => {
      const outgoing = link.a === selected;
      const label = link.indicator ? (host ? 'IOC' : 'Host') : (outgoing ? 'To' : 'From');
      appendStep(inspector.querySelector('#map-connections'), outgoing ? link.b : link.a, label);
    });
  }

  GHOST.resetMap = function() {
    selected = destination = null;
    collapsed.clear();
    search.value = '';
    board.parentElement.scrollTop = 0;
  };

  GHOST.renderMap = function() {
    const state = GHOST.workspaceState;
    if (!state || GHOST.activeView !== 'map') return;
    const query = search.value.trim().toLowerCase();
    const sections = groups.slice();
    const buckets = new Map(groups.map(([key]) => [key, []]));
    nodes = new Map();
    links = state.edges.map(edge => ({ a: edge.a, b: edge.b }));
    const counts = new Map();
    state.devices.forEach(device => {
      const role = GHOST.hostRole(device.name, device.type);
      const ids = new Set((device.events || []).flatMap(event => event.iocs || []));
      state.canvasLinks.forEach(link => {
        if (link.aType === 'dev' && link.aId === device.id && link.bType === 'ioc') ids.add(link.bId);
        if (link.bType === 'dev' && link.bId === device.id && link.aType === 'ioc') ids.add(link.aId);
      });
      ids.forEach(id => {
        links.push({ a: device.id, b: id, indicator: true });
        counts.set(id, (counts.get(id) || 0) + 1);
      });
      if (device.adDomain) {
        const domain = device.adDomain.toLowerCase();
        const key = 'ad:' + domain;
        if (!buckets.has(key)) {
          sections.push([key, domain, 'ops', 1, '#e2ad55']);
          buckets.set(key, []);
        }
        buckets.get(key).push(device);
      } else {
        (buckets.get(role) || buckets.get('workstation')).push(device);
      }
    });
    state.iocs.forEach(ioc => (buckets.get(ioc.type) || buckets.get('other')).push(ioc));
    entities = new Map([...state.devices, ...state.iocs].map(item => [item.id, item]));
    neighbors = new Map();
    entities.forEach((item, id) => neighbors.set(id, []));
    links = links.filter(link => entities.has(link.a) && entities.has(link.b));
    links.forEach(link => {
      neighbors.get(link.a).push(link);
      neighbors.get(link.b).push(link);
    });
    if (!entities.has(selected)) selected = destination = null;
    if (!entities.has(destination)) destination = null;
    route = findRoute(selected, destination);
    renderInspector(state);
    board.classList.remove('tracing');
    if (route.length) renderRoute();
    else renderGroups(sections, buckets, query, counts);
    renderFooter(state);
  };

  function renderGroups(sections, buckets, query, counts) {
    board.innerHTML = '<svg class="map-links" aria-hidden="true"></svg>';
    const columns = Array.from({length: 4}, () => document.createElement('div'));
    sections.forEach(([key, title, icon, column, color]) => {
      const items = buckets.get(key).filter(item => {
        return (item.name || item.value || '').toLowerCase().includes(query) || title.toLowerCase().includes(query);
      });
      if (!items.length) return;
      const group = document.createElement('section');
      group.className = 'map-group';
      group.style.setProperty('--tone', color);
      const toggle = document.createElement('button');
      if (items.some(item => item.id === selected)) collapsed.delete(key);
      const open = !!query || !collapsed.has(key);
      toggle.setAttribute('aria-expanded', open);
      toggle.disabled = !!query;
      toggle.innerHTML = GHOST.icon(icon, 16) + GHOST.esc(title) + '<span>' + items.length + '</span>' + GHOST.icon(open ? 'minus' : 'plus', 13);
      toggle.onclick = () => {
        if (open && items.some(item => item.id === selected)) selected = null;
        if (open) collapsed.add(key);
        else collapsed.delete(key);
        GHOST.renderMap();
      };
      group.append(toggle);
      if (open) items.forEach(item => {
        const button = document.createElement('button');
        const isHost = !!item.name;
        const title = item.name || item.value;
        const count = isHost ? (item.events || []).length : counts.get(item.id) || 0;
        const label = isHost ? (item.adDomain ? GHOST.hostRole(title, item.type) + ' · ' : '') + item.scope : item.type.toUpperCase();
        button.className = 'map-node';
        button.title = title;
        button.innerHTML = '<b>' + GHOST.esc(title) + '</b><small><i></i>' + GHOST.esc(label) +
          ' · ' + count + (isHost ? ' event' : ' host') + (count === 1 ? '' : 's') + '</small>';
        const scope = GHOST.SCOPE_OPTS.find(opt => opt.id === item.scope);
        button.querySelector('i').style.background = scope ? scope.color : GHOST.iocStatusColor(item.status);
        button.setAttribute('aria-pressed', item.id === selected);
        button.onmouseenter = button.onfocus = () => trace(selected || item.id);
        button.onmouseleave = button.onblur = () => trace(selected);
        button.onclick = () => selectNode(selected === item.id ? null : item.id);
        nodes.set(item.id, button);
        group.append(button);
      });
      columns[column].append(group);
    });
    board.append(...columns.filter(col => col.childElementCount));
    if (!board.querySelector('section')) {
      board.innerHTML = '<p>' + (query ? 'No matching hosts or indicators' : 'Add a host or paste event text with Ctrl+V.') + '</p>';
    }
    drawLinks();
  }

  function renderFooter(state) {
    const footer = document.getElementById('map-footer');
    if (route.length) {
      footer.textContent = 'Shortest path · ' + route.length + (route.length === 1 ? ' link' : ' links');
      if (route.some(link => link.indicator)) footer.append(' · A shared indicator alone does not establish host-to-host activity.');
    } else {
      footer.textContent = state.devices.length + ' hosts   /   ' + state.iocs.length +
        ' indicators     •     Arrows connect hosts. Dashed lines show indicator links.';
    }
    const pending = state.shots.filter(shot => !shot.added);
    if (pending.length) {
      const review = document.createElement('button');
      review.className = 'btn btn-ghost btn-sm';
      review.textContent = 'Review screenshots (' + pending.length + ')';
      review.onclick = () => GHOST.reviewShot(pending[0]);
      footer.prepend(review);
    }
  }

  new ResizeObserver(drawLinks).observe(board);
  search.oninput = () => {
    selected = destination = null;
    GHOST.renderMap();
  };
  document.getElementById('map-host').onclick = () => GHOST.showDevModal();
  document.getElementById('map-ioc').onclick = () => GHOST.showIOCModal();
  document.getElementById('map-shot').onclick = () => document.getElementById('cv-shot-file').click();
  board.parentElement.ondragover = event => event.preventDefault();
  board.parentElement.ondrop = event => {
    event.preventDefault();
    if (event.dataTransfer.files.length) GHOST.pinCanvasImages(event.dataTransfer.files);
  };
})();
