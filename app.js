/* Simulador web de ExgAPP: pantallas de Tareas y cierre de tarea. */
(function () {
  'use strict';

  const DATA = window.EXG_DATA;
  const STORE_KEY = 'exgapp-sim-v2';
  const $ = (id) => document.getElementById(id);

  // Tareas ficticias: una por cada tipo de tarea, agrupadas por contrato y código de OT.
  // El mismo código de OT puede existir en más de un contrato con otras acciones.
  const CONTRATOS = DATA.contratos.map((c) => (c.codigo ? c.codigo + ' ' : '') + c.nombre);
  const GRUPOS = DATA.tareas.map((g) => {
    const prefijo = DATA.contratos[g.contrato].codigo;
    return {
      cod: g.cod,
      contrato: g.contrato,
      tareas: g.textos.map((x) => ({
        ...x,
        cod: g.cod,
        contrato: CONTRATOS[g.contrato],
        id: (prefijo ? prefijo + '|' : '') + g.cod + '|' + x.texto,
        titulo: x.texto === g.cod ? g.cod : g.cod + ' ' + x.texto,
      })),
    };
  });
  const TAREAS = GRUPOS.flatMap((g) => g.tareas);
  const ATU = window.EXG_ATURGENCIA;
  const RECHAZOS = DATA.rechazos.map((r) => ({ value: r.codigo, code: r.codigo, label: r.texto, cat: r.categoria }));
  const LISTS = {
    artefactos: () => DATA.artefactos.map((a) => ({ value: a, label: a })),
    ubicaciones: () => DATA.ubicaciones.map((u) => ({ value: u, label: u })),
    rechazos: () => RECHAZOS,
    // Pestañas FUGA y F1022 (solo ATURGENCIA)
    fclases: () => simple(ATU.fuga.clases),
    ftipos: () => simple(tiposDeClase(sel.fclases)),
    flocalizaciones: () => simple(opcionesFuga('flocalizaciones')),
    fcomponentes: () => simple(opcionesFuga('fcomponentes')),
    facciones: () => simple(opcionesFuga('facciones')),
    motivos: () => simple(ATU.f1022.motivos),
    acciones: () => {
      const t = current();
      const src = state().realizado ? t.realizado : t.noRealizado;
      return src.map((a) => ({ value: a.codigo + '|' + a.texto, code: a.codigo, label: a.texto }));
    },
  };

  function simple(arr) { return arr.map((x) => ({ value: x, label: x })); }
  function tiposDeClase(clase) { return ATU.fuga.tiposPorClase[clase] || ATU.fuga.tipos; }
  // Cada desplegable de FUGA depende del anterior: Clase > Tipo > Localización > Componente > Acción.
  function opcionesFuga(k) {
    const F = ATU.fuga;
    if (k === 'fclases') return F.clases;
    if (k === 'ftipos') return tiposDeClase(sel.fclases);
    if (k === 'flocalizaciones') return F.localizacionesPorTipo[sel.ftipos] || F.localizaciones;
    if (k === 'fcomponentes') {
      const loc = F.gabinetes.includes(sel.flocalizaciones) ? 'GABINETE' : sel.flocalizaciones;
      return F.componentesPorLocalizacion[loc] || [];
    }
    return F.accionesPorComponente[sel.fcomponentes] || F.acciones;
  }
  // Al cambiar un desplegable, los siguientes toman la primera opción de su nueva lista, como en la app.
  function cascadaFuga(desde) {
    const orden = FUGA_CAMPOS.map(([k]) => k);
    orden.slice(orden.indexOf(desde) + 1).forEach((k) => {
      sel[k] = opcionesFuga(k)[0] || '';
    });
  }
  const esAturgencia = (t) => t.contrato === 'ATURGENCIA';
  const FUGA_CAMPOS = [['fclases', 'clase', 'sp-fclase'], ['ftipos', 'tipo', 'sp-ftipo'], ['flocalizaciones', 'localizacion', 'sp-floc'], ['fcomponentes', 'componente', 'sp-fcomp'], ['facciones', 'accion', 'sp-faccion']];

  const conCodigo = (codigo, texto) => (codigo ? codigo + ' - ' : '') + texto;

  // ---------- Estado persistente ----------
  let db = {};
  try { db = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { db = {}; }
  const persist = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) {} };

  let currentId = null;
  let activeTab = 'acciones';
  const sel = { artefactos: '', ubicaciones: '', rechazos: '', acciones: '', fclases: '', ftipos: '', flocalizaciones: '', fcomponentes: '', facciones: '', motivos: '' };

  const blank = () => ({ v1022: false, realizado: false, obs: '', acciones: [], rechazos: [], artefactos: [], fugas: [], f1022: [], enviada: false, guardada: false });
  const state = (id = currentId) => {
    const s = (db[id] = db[id] || blank());
    if (!s.fugas) s.fugas = [];
    if (!s.f1022) s.f1022 = [];
    return s;
  };
  const current = () => TAREAS.find((t) => t.id === currentId);

  // ---------- Utilidades UI ----------
  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2200);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function dialog(title, html, { ok = 'ACEPTAR', cancel = null } = {}) {
    return new Promise((resolve) => {
      $('dlg-title').textContent = title;
      $('dlg-body').innerHTML = html;
      $('dlg-ok').textContent = ok;
      $('dlg-cancel').hidden = !cancel;
      if (cancel) $('dlg-cancel').textContent = cancel;
      $('dlg').hidden = false;
      const done = (v) => { $('dlg').hidden = true; $('dlg-ok').onclick = $('dlg-cancel').onclick = null; resolve(v); };
      $('dlg-ok').onclick = () => done(true);
      $('dlg-cancel').onclick = () => done(false);
    });
  }

  function openMenu(items) {
    const box = $('menu-items');
    box.innerHTML = '';
    items.forEach(([label, fn]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = (e) => { e.stopPropagation(); $('menu').hidden = true; fn(); };
      box.appendChild(b);
    });
    $('menu').hidden = false;
  }
  $('menu').onclick = () => ($('menu').hidden = true);

  document.querySelectorAll('[data-toast]').forEach((b) => (b.onclick = () => toast(b.dataset.toast)));

  // ---------- Reloj ----------
  function tick() {
    const d = new Date();
    $('clock').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  tick(); setInterval(tick, 30000);

  // ---------- Lista de tareas ----------
  const PIN = '<svg viewBox="0 0 24 24"><path fill="#4a90d9" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24"><path fill="#8fb6e6" d="M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z"/></svg>';

  function renderList() {
    const f = $('filter').value;
    const contrato = $('filter-contrato').value;
    const q = $('search').hidden ? '' : $('search').value.trim().toUpperCase();
    const list = $('task-list');
    list.innerHTML = '';
    const visible = (t) => {
      const s = db[t.id];
      const env = !!(s && s.enviada);
      if (f === 'pendientes' && env) return false;
      if (f === 'enviadas' && !env) return false;
      return !q || t.titulo.toUpperCase().includes(q);
    };
    const estado = (t) => {
      const s = db[t.id];
      if (s && s.enviada) return ['ENVIADA', 'enviada'];
      return [s && s.guardada ? 'GUARDADA' : 'PENDIENTE', ''];
    };
    const frag = document.createDocumentFragment();
    let count = 0;
    GRUPOS.forEach((g) => {
      if (contrato !== '' && g.contrato !== +contrato) return;
      const tareas = g.tareas.filter(visible);
      if (!tareas.length) return;
      count += tareas.length;
      const card = document.createElement('div');
      const todasEnviadas = g.tareas.every((t) => db[t.id] && db[t.id].enviada);
      card.className = 'card grupo' + (todasEnviadas ? ' enviada' : '');
      card.innerHTML = `<span class="bar"></span><div class="body">
        <div class="cod">${esc(g.cod)}<span class="n">${esc(CONTRATOS[g.contrato])}</span></div></div>`;
      const body = card.querySelector('.body');
      tareas.forEach((t) => {
        const [lbl, cls] = estado(t);
        const b = document.createElement('button');
        b.className = 'sub ' + cls;
        b.innerHTML = `<span class="t">${esc(t.texto)}</span>
          <span class="meta"><span class="estado">${lbl}</span><span class="icons">${PIN}${STAR}</span></span>`;
        b.onclick = () => openTask(t.id);
        body.appendChild(b);
      });
      frag.appendChild(card);
    });
    if (!count) { list.innerHTML = '<div class="empty">No hay tareas para mostrar</div>'; return; }
    list.appendChild(frag);
  }

  $('filter').onchange = renderList;
  CONTRATOS.forEach((c, i) => $('filter-contrato').add(new Option(c, i)));
  $('filter-contrato').onchange = () => { renderList(); $('task-list').scrollTop = 0; };
  $('search').oninput = renderList;
  $('btn-search').onclick = () => {
    const s = $('search');
    s.hidden = !s.hidden;
    $('list-title').hidden = !s.hidden;
    if (!s.hidden) s.focus(); else { s.value = ''; }
    renderList();
  };
  $('btn-list-menu').onclick = () => openMenu([
    ['Reiniciar todas las tareas', async () => {
      if (await dialog('Reiniciar', 'Se borrarán todas las acciones, rechazos y artefactos cargados en el simulador.', { ok: 'REINICIAR', cancel: 'CANCELAR' })) {
        db = {}; persist(); renderList(); toast('Simulador reiniciado');
      }
    }],
    ['Acerca del simulador', () => dialog('Simulador ExgAPP', `${CONTRATOS.length} contratos, ${TAREAS.length} tipos de tarea y ${RECHAZOS.length} códigos de rechazo. Los datos quedan guardados solo en este navegador.`)],
  ]);

  // ---------- Detalle ----------
  function openTask(id) {
    currentId = id;
    const t = current();
    const s = state();
    $('detail-title').textContent = t.titulo;
    $('detail-title').title = t.titulo;
    $('detail-contrato').textContent = t.contrato;
    $('sw-1022').checked = s.v1022;
    $('sw-realizado').checked = s.realizado;
    $('f-obs').value = s.obs;
    ['f-precinto', 'f-calorias', 'f-cantidad', 'f-numero', 'f-estado', 'f-precinto1022', 'f-obs1022'].forEach((f) => ($(f).value = ''));
    Object.keys(sel).forEach((k) => (sel[k] = ''));
    document.querySelectorAll('[data-aturgencia]').forEach((b) => (b.hidden = !esAturgencia(t)));
    $('scr-list').hidden = true;
    $('scr-detail').hidden = false;
    showTab('acciones');
    renderDetail();
  }

  function closeTask() {
    $('scr-detail').hidden = true;
    $('scr-list').hidden = false;
    currentId = null;
    renderList();
  }

  function showTab(name) {
    activeTab = name;
    document.querySelectorAll('.tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === name);
      if (b.dataset.tab === name) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    document.querySelectorAll('.tabpane').forEach((p) => (p.hidden = p.id !== 'tab-' + name));
  }
  document.querySelectorAll('.tab').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

  function setSpinner(id, text) { $(id).querySelector('span').textContent = text || ''; }

  function defaultAccion() {
    const l = LISTS.acciones();
    return l.length ? l[0].value : '';
  }

  function renderDetail() {
    const s = state();
    if (!sel.acciones || !LISTS.acciones().some((a) => a.value === sel.acciones)) sel.acciones = defaultAccion();
    const ac = LISTS.acciones().find((a) => a.value === sel.acciones);
    setSpinner('sp-accion', ac ? conCodigo(ac.code, ac.label) : '(sin acciones para esta tarea)');
    setSpinner('sp-artefacto', sel.artefactos);
    setSpinner('sp-ubicacion', sel.ubicaciones);
    const r = RECHAZOS.find((x) => x.value === sel.rechazos);
    setSpinner('sp-rechazo', r ? r.code + ' - ' + r.label : '');
    FUGA_CAMPOS.forEach(([k, , id]) => setSpinner(id, sel[k]));
    setSpinner('sp-motivo', sel.motivos);

    const del = (kind, i) => `<button class="del" data-del="${kind}" data-i="${i}" aria-label="Quitar">✕</button>`;

    $('list-acciones').innerHTML = s.acciones.length
      ? '<h3>ACCIONES AGREGADAS</h3>' + s.acciones.map((a, i) =>
          `<div class="item ${a.realizado ? 'r' : 'nr'}"><div class="grow">${esc(conCodigo(a.codigo, a.accion))}<small>${a.realizado ? 'Realizado' : 'No realizado'}</small></div>${del('acciones', i)}</div>`).join('')
      : '';
    $('list-rechazos').innerHTML = s.rechazos.length
      ? '<h3>RECHAZOS AGREGADOS</h3>' + s.rechazos.map((c, i) => {
          const r = RECHAZOS.find((x) => x.value === c);
          return `<div class="item nr"><div class="grow"><b>${esc(c)}</b> - ${esc(r ? r.label : '')}</div>${del('rechazos', i)}</div>`;
        }).join('')
      : '';
    $('list-artefactos').innerHTML = s.artefactos.length
      ? '<h3>ARTEFACTOS AGREGADOS</h3>' + s.artefactos.map((a, i) =>
          `<div class="item"><div class="grow">${esc(a.artefacto)} — ${esc(a.ubicacion)}<small>Precinto: ${esc(a.precinto || '-')} · Calorías: ${esc(a.calorias || '-')} · Cantidad: ${esc(a.cantidad || '-')}</small></div>${del('artefactos', i)}</div>`).join('')
      : '';

    $('list-fugas').innerHTML = s.fugas.length
      ? '<h3>FUGAS AGREGADAS</h3>' + s.fugas.map((f, i) =>
          `<div class="item"><div class="grow">${esc(f.clase)} — ${esc(f.accion)}<small>Tipo: ${esc(f.tipo)} · Localización: ${esc(f.localizacion)} · Componente: ${esc(f.componente)}</small></div>${del('fugas', i)}</div>`).join('')
      : '';
    $('list-f1022').innerHTML = s.f1022.length
      ? '<h3>F1022 AGREGADOS</h3>' + s.f1022.map((f, i) =>
          `<div class="item"><div class="grow">${esc(f.motivo)}<small>Número: ${esc(f.numero || '-')} · Estado: ${esc(f.estado || '-')} · Precinto: ${esc(f.precinto || '-')}${f.obs ? '<br>' + esc(f.obs) : ''}</small></div>${del('f1022', i)}</div>`).join('')
      : '';

    document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      state()[b.dataset.del].splice(+b.dataset.i, 1);
      touch(); renderDetail();
    }));
  }

  function touch() { const s = state(); s.guardada = false; persist(); }

  // ---------- Explicación e instructivo de la tarea ----------
  const EXPL = window.EXG_EXPLICACIONES || { tareas: {} };
  function explicacion(t) {
    const c = DATA.contratos[CONTRATOS.indexOf(t.contrato)];
    return EXPL.tareas[(c.codigo || c.nombre) + '|' + t.cod];
  }
  $('btn-info').onclick = () => {
    const t = current();
    const e = explicacion(t) || {};
    const url = /^https:\/\//.test(e.instructivo || '') ? e.instructivo : '';
    const html = `<p class="info-texto">${esc(e.texto || 'Todavía no hay una explicación cargada para esta tarea.')}</p>`
      + (url
        ? `<a class="btn-instructivo" href="${esc(url)}" target="_blank" rel="noopener">VER INSTRUCTIVO</a>`
        : '<p class="info-pendiente">Instructivo: todavía no cargado.</p>')
      + (EXPL.borrador ? '<p class="info-nota">Explicación en borrador, a validar.</p>' : '');
    dialog(t.titulo, html, { ok: 'CERRAR' });
  };

  $('btn-back').onclick = closeTask;
  $('sw-1022').onchange = (e) => { state().v1022 = e.target.checked; touch(); };
  $('sw-realizado').onchange = (e) => {
    state().realizado = e.target.checked;
    sel.acciones = defaultAccion();
    touch(); renderDetail();
  };
  $('f-obs').oninput = (e) => { state().obs = e.target.value; touch(); };

  // ---------- Selector "Select Item" ----------
  let pickerKind = null;
  function openPicker(kind) {
    pickerKind = kind;
    $('picker-q').value = '';
    renderPicker();
    $('picker').hidden = false;
    $('picker-list').scrollTop = 0;
  }
  function renderPicker() {
    const q = $('picker-q').value.trim().toUpperCase();
    const items = LISTS[pickerKind]().filter((it) => !q || [it.label, it.code, it.cat].join(' ').toUpperCase().includes(q));
    const ul = $('picker-list');
    ul.innerHTML = '';
    if (!q && pickerKind !== 'acciones' && !FUGA_CAMPOS.some(([k]) => k === pickerKind)) {
      const li = document.createElement('li'); li.innerHTML = '&nbsp;';
      li.onclick = () => pick('');
      ul.appendChild(li);
    }
    let cat;
    items.forEach((it) => {
      if (it.cat && it.cat !== cat) {
        cat = it.cat;
        const h = document.createElement('li');
        h.className = 'cat'; h.textContent = cat;
        ul.appendChild(h);
      }
      const li = document.createElement('li');
      if (it.value === sel[pickerKind]) li.className = 'sel';
      li.innerHTML = (it.code ? `<span class="code">${esc(it.code)}</span>` : '') + `<span>${esc(it.label)}</span>`;
      li.onclick = () => pick(it.value);
      ul.appendChild(li);
    });
    if (!items.length) ul.insertAdjacentHTML('beforeend', '<li style="color:#888;cursor:default">Sin resultados</li>');
  }
  function pick(v) {
    sel[pickerKind] = v;
    $('picker').hidden = true;
    // En RECHAZOS el código se agrega apenas se elige del desplegable.
    if (pickerKind === 'rechazos' && v) {
      const s = state();
      if (!s.rechazos.includes(v)) { s.rechazos.push(v); touch(); toast('Rechazo agregado'); }
      else toast('El rechazo ya fue agregado');
    }
    if (v && FUGA_CAMPOS.some(([k]) => k === pickerKind)) cascadaFuga(pickerKind);
    renderDetail();
  }
  $('picker-q').oninput = renderPicker;
  $('picker-close').onclick = () => ($('picker').hidden = true);
  $('picker').onclick = (e) => { if (e.target.id === 'picker') $('picker').hidden = true; };
  document.querySelectorAll('.spinner').forEach((b) => (b.onclick = () => openPicker(b.dataset.list)));

  // ---------- AGREGAR ----------
  $('add-accion').onclick = () => {
    const s = state();
    if (!sel.acciones) return toast('Seleccione una acción');
    const { code, label } = LISTS.acciones().find((a) => a.value === sel.acciones);
    if (s.acciones.some((a) => a.accion === label && (a.codigo || '') === code)) return toast('La acción ya fue agregada');
    s.acciones.push({ codigo: code, accion: label, realizado: s.realizado });
    touch(); renderDetail(); toast('Acción agregada');
  };

  $('add-artefacto').onclick = () => {
    if (!sel.artefactos) return toast('Seleccione un artefacto');
    if (!sel.ubicaciones) return toast('Seleccione una ubicación');
    const cant = $('f-cantidad').value.trim();
    if (!cant) return toast('Ingrese la cantidad');
    state().artefactos.push({
      artefacto: sel.artefactos, ubicacion: sel.ubicaciones,
      precinto: $('f-precinto').value.trim(), calorias: $('f-calorias').value.trim(), cantidad: cant,
    });
    sel.artefactos = sel.ubicaciones = '';
    ['f-precinto', 'f-calorias', 'f-cantidad'].forEach((f) => ($(f).value = ''));
    touch(); renderDetail(); toast('Artefacto agregado');
  };

  $('add-fuga').onclick = () => {
    const falta = FUGA_CAMPOS.find(([k]) => !sel[k]);
    if (falta) return toast('Seleccione ' + { clase: 'la clase', tipo: 'el tipo', localizacion: 'la localización', componente: 'el componente', accion: 'la acción' }[falta[1]]);
    const f = {};
    FUGA_CAMPOS.forEach(([k, campo]) => (f[campo] = sel[k]));
    state().fugas.push(f);
    touch(); renderDetail(); toast('Fuga agregada');
  };

  $('add-f1022').onclick = () => {
    if (!sel.motivos) return toast('Seleccione un motivo');
    state().f1022.push({
      motivo: sel.motivos, numero: $('f-numero').value.trim(), estado: $('f-estado').value.trim(),
      precinto: $('f-precinto1022').value.trim(), obs: $('f-obs1022').value.trim(),
    });
    sel.motivos = '';
    ['f-numero', 'f-estado', 'f-precinto1022', 'f-obs1022'].forEach((id) => ($(id).value = ''));
    touch(); renderDetail(); toast('F1022 agregado');
  };

  // ---------- Guardar / Enviar ----------
  $('btn-save').onclick = () => { const s = state(); s.guardada = true; persist(); toast('Tarea guardada'); };

  function resumen(s) {
    const li = (arr) => arr.length ? '<ul>' + arr.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '<p style="margin:4px 0;color:#888">—</p>';
    return `<b>Contrato:</b> ${esc(current().contrato)}<br>
      <b>Resultado:</b> ${s.acciones.some((a) => a.realizado) ? 'REALIZADA' : 'NO REALIZADA'}<br>
      <b>Validar 1022 virtual:</b> ${s.v1022 ? 'Sí' : 'No'}<br>
      <b>Acciones</b>${li(s.acciones.map((a) => esc(conCodigo(a.codigo, a.accion))))}
      <b>Rechazos</b>${li(s.rechazos.map((c) => { const r = RECHAZOS.find((x) => x.value === c); return esc(c + ' - ' + (r ? r.label : '')); }))}
      <b>Artefactos</b>${li(s.artefactos.map((a) => esc(`${a.artefacto} (${a.ubicacion}) x${a.cantidad}`)))}
      ${esAturgencia(current()) ? `<b>Fuga</b>${li(s.fugas.map((f) => esc(`${f.clase} / ${f.tipo} / ${f.localizacion} / ${f.componente} / ${f.accion}`)))}
      <b>F1022</b>${li(s.f1022.map((f) => esc(f.motivo + (f.numero ? ' · N° ' + f.numero : '') + (f.estado ? ' · ' + f.estado : '') + (f.precinto ? ' · Precinto ' + f.precinto : ''))))}` : ''}
      ${s.obs ? '<b>Observaciones:</b> ' + esc(s.obs) : ''}`;
  }

  $('btn-send').onclick = async () => {
    const s = state();
    if (s.enviada) return dialog('Tarea enviada', 'Esta tarea ya fue enviada.<br><br>' + resumen(s));
    if (!s.acciones.length) {
      showTab('acciones');
      return dialog('Falta información', 'Debe agregar al menos una acción antes de enviar la tarea.');
    }
    if (await dialog('¿Enviar tarea?', resumen(s), { ok: 'ENVIAR', cancel: 'CANCELAR' })) {
      s.enviada = true; s.guardada = true; persist();
      toast('Tarea enviada');
      closeTask();
    }
  };

  $('btn-detail-menu').onclick = () => openMenu([
    ['Ver resumen', () => dialog(current().titulo, resumen(state()))],
    ['Reiniciar esta tarea', async () => {
      if (await dialog('Reiniciar tarea', 'Se borrará todo lo cargado en esta tarea.', { ok: 'REINICIAR', cancel: 'CANCELAR' })) {
        db[currentId] = blank(); persist(); openTask(currentId); toast('Tarea reiniciada');
      }
    }],
  ]);

  renderList();
})();
