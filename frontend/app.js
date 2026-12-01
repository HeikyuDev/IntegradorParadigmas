const API = '/api';
const FIELDS = ['hardness', 'solids', 'sulfate', 'organic_carbon'];

const state = { models: [], history: [] };

const $ = (sel) => document.querySelector(sel);

// ---------- Navigation ----------
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${btn.dataset.view}`));
  });
});

// ---------- API ----------
async function fetchModels() {
  const res = await fetch(`${API}/models`);
  if (!res.ok) throw new Error('No se pudieron cargar los modelos');
  const data = await res.json();
  return data.models;
}

async function predict(payload) {
  const res = await fetch(`${API}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error al evaluar la muestra');
  return data;
}

function setApiStatus(online) {
  $('#api-status').className = `status-dot ${online ? 'online' : 'offline'}`;
  $('#api-status-text').textContent = online ? 'Motor Prolog conectado' : 'Motor Prolog sin conexión';
}

// ---------- Prediction view ----------
function renderModelSelect() {
  const select = $('#model-select');
  select.innerHTML = state.models
    .map((m) => `<option value="${m.id}">${m.name} — ${m.accuracy.toFixed(2)}%</option>`)
    .join('');
  updateModelHint();
  $('#filter-model').innerHTML = '<option value="all">Todos</option>' + state.models
    .map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`)
    .join('');
}

function updateModelHint() {
  const model = state.models.find((m) => m.id === $('#model-select').value);
  $('#model-hint').textContent = model
    ? `Accuracy ${model.accuracy.toFixed(2)}% · ${model.rules.length} reglas de potabilidad`
    : '';
}

function readForm(form) {
  const payload = { model: $('#model-select').value };
  let valid = true;
  FIELDS.forEach((name) => {
    const input = form.elements[name];
    const value = input.value.trim() === '' ? NaN : Number(input.value);
    const ok = Number.isFinite(value) && value >= 0;
    input.classList.toggle('invalid', !ok);
    valid = valid && ok;
    payload[name] = value;
  });
  return valid ? payload : null;
}

function renderResult(data) {
  const ok = data.potable;
  const icon = ok
    ? '<path d="M20 6 9 17l-5-5"/>'
    : '<path d="M18 6 6 18M6 6l12 12"/>';
  $('#result-card').innerHTML = `
    <h2>Resultado</h2>
    <div class="result-body">
    <div class="verdict ${ok ? 'ok' : 'bad'}">
      <svg viewBox="0 0 24 24">${icon}</svg>
      <div>
        <strong>${ok ? 'POTABLE' : 'NO POTABLE'}</strong>
        <span>${ok ? 'Apta para consumo' : 'Riesgo sanitario'}</span>
      </div>
    </div>
    <dl class="meta">
      <div>
        <dt>Regla aplicada</dt>
        <dd class="rule-code">${ok ? `Regla ${data.rule.number}: ${escapeHtml(data.rule.description)}` : 'Ninguna regla de potabilidad se cumple'}</dd>
      </div>
      <div>
        <dt>Modelo</dt>
        <dd>${escapeHtml(data.model.name)}</dd>
      </div>
      <div>
        <dt>Accuracy del modelo</dt>
        <dd>${data.model.accuracy.toFixed(2)}%
          <div class="accuracy-bar"><i style="width:${data.model.accuracy}%"></i></div>
        </dd>
      </div>
    </dl>
    </div>`;
  $('#result-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- History drawer ----------
function visibleHistory() {
  const result = $('#filter-result').value;
  const model = $('#filter-model').value;
  const [key, dir] = $('#sort-by').value.split('-');
  const sign = dir === 'asc' ? 1 : -1;
  const valueOf = (h) => (key === 'time' ? h.timestamp : h.input[key]);

  return state.history
    .filter((h) => result === 'all' || h.result.result === result)
    .filter((h) => model === 'all' || h.result.model.id === model)
    .sort((a, b) => sign * (valueOf(a) - valueOf(b)));
}

function renderHistory() {
  const total = state.history.length;
  const rows = visibleHistory();
  $('#history-count').textContent = total;
  $('#history-summary').textContent = rows.length === total
    ? `${total} ${total === 1 ? 'medición' : 'mediciones'}`
    : `${rows.length} de ${total} mediciones`;

  const body = $('#history-body');
  if (rows.length === 0) {
    const message = total === 0 ? 'Todavía no hay mediciones.' : 'Ninguna medición coincide con los filtros.';
    body.innerHTML = `<tr class="empty-row"><td colspan="8">${message}</td></tr>`;
    return;
  }
  body.innerHTML = rows
    .map((h) => `
      <tr>
        <td>${h.time}</td>
        <td>${h.input.hardness}</td>
        <td>${h.input.solids}</td>
        <td>${h.input.sulfate}</td>
        <td>${h.input.organic_carbon}</td>
        <td>${escapeHtml(h.result.model.name)}</td>
        <td>${h.result.potable ? `#${h.result.rule.number}` : '—'}</td>
        <td><span class="badge ${h.result.potable ? 'ok' : 'bad'}">${h.result.potable ? 'Potable' : 'No potable'}</span></td>
      </tr>`)
    .join('');
}

function toggleHistory(open) {
  $('#history-drawer').classList.toggle('open', open);
  $('#history-drawer').setAttribute('aria-hidden', String(!open));
  $('#open-history').setAttribute('aria-expanded', String(open));
  $('#history-overlay').hidden = !open;
  if (open) renderHistory();
}

$('#open-history').addEventListener('click', () => toggleHistory(true));
$('#close-history').addEventListener('click', () => toggleHistory(false));
$('#history-overlay').addEventListener('click', () => toggleHistory(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') toggleHistory(false);
});
['#filter-result', '#filter-model', '#sort-by'].forEach((sel) => $(sel).addEventListener('change', renderHistory));

$('#model-select').addEventListener('change', updateModelHint);

$('#prediction-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = $('#form-error');
  const payload = readForm(form);
  if (!payload) {
    error.textContent = 'Completá los cuatro parámetros con números mayores o iguales a 0.';
    return;
  }
  error.textContent = '';
  const button = $('#submit-btn');
  button.disabled = true;
  button.textContent = 'Evaluando…';
  try {
    const result = await predict(payload);
    renderResult(result);
    const now = new Date();
    state.history.unshift({ timestamp: now.getTime(), time: now.toLocaleTimeString(), input: payload, result });
    renderHistory();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Evaluar muestra';
  }
});

$('#clear-history').addEventListener('click', () => {
  state.history = [];
  renderHistory();
});

// ---------- Comparison view ----------
function modelCard(m) {
  const params = Object.entries(m.params)
    .map(([k, v]) => `<dt>${escapeHtml(k.replaceAll('_', ' '))}</dt><dd>${escapeHtml(String(v))}</dd>`)
    .join('');
  return `
    <article class="card model-card">
      <h3>${escapeHtml(m.name)}</h3>
      <p class="acc">${m.accuracy.toFixed(2)}%</p>
      <div class="accuracy-bar"><i style="width:${m.accuracy}%"></i></div>
      <dl class="params">${params}</dl>
      <strong>Reglas de potabilidad (${m.rules.length})</strong>
      <ul>${m.rules.map((r) => `<li>${escapeHtml(r.description)}</li>`).join('')}</ul>
    </article>`;
}

function renderComparison() {
  const container = $('#comparison-content');
  const notice = state.models.length < 2
    ? `<div class="notice">
         <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
         <span>Hay ${state.models.length} modelo registrado en la base de conocimiento. Agregá un segundo árbol de decisión para habilitar la comparación.</span>
       </div>`
    : '';
  container.innerHTML = `${notice}<div class="models-grid" style="margin-top:24px">${state.models.map(modelCard).join('')}</div>`;
}

// ---------- Utils ----------
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

// ---------- Init ----------
(async function init() {
  try {
    state.models = await fetchModels();
    setApiStatus(true);
    renderModelSelect();
    renderComparison();
  } catch {
    setApiStatus(false);
    $('#form-error').textContent = 'No se pudo conectar con el servidor Prolog. ¿Está corriendo en el puerto 8080?';
  }
})();
