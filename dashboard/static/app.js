let map;
let markersLayer;

function initMap() {
  map = L.map('map', {
    center: [20, 0],
    zoom: 2,
    minZoom: 1,
    maxZoom: 10,
    zoomControl: true,
  });

  // Dark cyber map tiles
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; CartoDB',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
}

function updateStats() {
  fetch('/api/stats')
    .then(res => res.json())
    .then(data => {
      document.getElementById('totalAttempts').textContent = data.total_attempts.toLocaleString();
      document.getElementById('uniqueIps').textContent = data.unique_ips.toLocaleString();
      document.getElementById('successLogins').textContent = data.successful_logins.toLocaleString();

      renderList('topUsernames', data.top_usernames);
      renderList('topPasswords', data.top_passwords);
      renderList('topCommands', data.top_commands);

      renderTable(data.recent_events);
      renderMap(data.recent_events);
    })
    .catch(err => console.error('Error fetching stats:', err));
}

function renderList(elemId, items) {
  const ul = document.getElementById(elemId);
  ul.innerHTML = '';
  if (!items || items.length === 0) {
    ul.innerHTML = '<li class="text-muted" style="padding: 0.5rem;">No data recorded yet</li>';
    return;
  }
  items.forEach(([name, count]) => {
    const li = document.createElement('li');
    li.className = 'intel-item';
    li.innerHTML = `<span>${escapeHtml(name)}</span><span class="intel-count">${count}</span>`;
    ul.appendChild(li);
  });
}

function renderTable(events) {
  const tbody = document.getElementById('eventsBody');
  if (!events || events.length === 0) return;

  tbody.innerHTML = '';
  events.slice(0, 30).forEach(ev => {
    const tr = document.createElement('tr');
    let badgeClass = 'badge-fail';
    if (ev.event === 'LOGIN_SUCCESS') badgeClass = 'badge-success';
    if (ev.event === 'CMD_INPUT') badgeClass = 'badge-cmd';

    let payload = '';
    if (ev.username) payload = `user: <b>${escapeHtml(ev.username)}</b> pass: <b>${escapeHtml(ev.password || '***')}</b>`;
    if (ev.command) payload = `<span class="text-cyan">$ ${escapeHtml(ev.command)}</span>`;

    const country = ev.geo ? `${ev.geo.country} (${ev.geo.city})` : 'Unknown';

    tr.innerHTML = `
      <td class="text-muted">${ev.timestamp.replace('T', ' ').substring(0, 19)}</td>
      <td><span class="badge-event ${badgeClass}">${ev.event}</span></td>
      <td><code>${ev.src_ip}</code></td>
      <td>${country}</td>
      <td>${payload}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderMap(events) {
  markersLayer.clearLayers();
  if (!events) return;

  const seenCoords = new Set();

  events.slice(0, 40).forEach(ev => {
    if (!ev.geo || !ev.geo.lat || !ev.geo.lon) return;
    const key = `${ev.geo.lat},${ev.geo.lon}`;
    if (seenCoords.has(key)) return;
    seenCoords.add(key);

    const isSuccess = ev.event === 'LOGIN_SUCCESS';
    const color = isSuccess ? '#10b981' : '#ff0055';

    const circle = L.circleMarker([ev.geo.lat, ev.geo.lon], {
      radius: 7,
      color: color,
      fillColor: color,
      fillOpacity: 0.7,
      weight: 2
    });

    circle.bindPopup(`
      <div style="font-family: monospace; font-size: 12px;">
        <strong style="color: #ff0055;">⚠️ INTRUSION ATTEMPT</strong><br>
        <b>IP:</b> ${ev.src_ip}<br>
        <b>Location:</b> ${ev.geo.city}, ${ev.geo.country}<br>
        <b>Type:</b> ${ev.event}
      </div>
    `);

    markersLayer.addLayer(circle);
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

document.getElementById('simulateBtn').addEventListener('click', () => {
  const btn = document.getElementById('simulateBtn');
  btn.textContent = '⚡ SIMULATING...';
  fetch('/api/simulate-attack', { method: 'POST' })
    .then(res => res.json())
    .then(() => {
      setTimeout(() => {
        btn.textContent = '⚡ SIMULATE INTRUSION';
        updateStats();
      }, 500);
    })
    .catch(() => {
      btn.textContent = '⚡ SIMULATE INTRUSION';
    });
});

document.addEventListener('DOMContentLoaded', () => {
  initMap();
  updateStats();
  setInterval(updateStats, 3000);
});
