(function () {
  if (!document.body.classList.contains('admin-body')) return;

  const typeLabels = {
    lista_cerrada: 'Lista definida',
    familia_libre: 'Familia abierta',
    individual_acompanante: 'Persona + 1'
  };

  const style = document.createElement('style');
  style.textContent = `
    .mode-grid.admin-three-modes{grid-template-columns:repeat(3,minmax(0,1fr))}
    .type-badge.individual_acompanante{background:#e7e6f2;color:#585274}
    .invite-delete-button{border:1px solid rgba(151,82,72,.4)!important;background:#fff7f6!important;color:#953e38!important}
    .invite-delete-button:hover{background:#fbe9e6!important}
    .dashboard-mini-grid.admin-three-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
    .companion-form-note{margin:8px 0 2px;color:#766e66;font-size:13px;line-height:1.45}
    .create-list-picker{margin:18px 0;background:var(--admin-surface);border:1px solid var(--admin-line);border-radius:18px;padding:16px 20px;box-shadow:var(--admin-shadow)}
    .create-list-picker summary{cursor:pointer;font-weight:750;color:var(--admin-gold-dark);font-size:16px}
    .create-list-picker summary::marker{color:var(--admin-olive)}
    .create-list-picker .form-help{font-size:12px}
    .create-list-picker-controls{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:13px 0 9px}
    .create-list-picker-search{flex:1 1 230px;min-width:0!important;height:42px!important}
    .create-list-picker-controls .mini-button{width:auto!important;margin:0!important;padding:8px 11px!important;min-width:0!important}
    .create-list-picker-people{display:grid;grid-template-columns:repeat(auto-fit,minmax(225px,1fr));gap:6px;max-height:230px;overflow-y:auto;padding:4px}
    .create-list-picker-person{display:flex!important;align-items:flex-start!important;gap:10px;min-width:0;margin:0!important;border:1px solid var(--admin-line);padding:10px;border-radius:10px;background:var(--admin-surface-2);cursor:pointer}
    .create-list-picker-person.is-linked{opacity:.67;cursor:not-allowed}
    .create-list-picker-person input[type="checkbox"]{appearance:auto!important;flex:0 0 18px!important;width:18px!important;height:18px!important;margin:1px 0 0!important;padding:0!important;border:0!important;box-shadow:none!important;accent-color:var(--admin-olive)}
    .create-list-picker-person span{display:grid;min-width:0;gap:3px}
    .create-list-picker-person strong{font-size:13px;overflow-wrap:anywhere;color:var(--admin-text)}
    .create-list-picker-person small{font-size:11px;line-height:1.35;color:var(--admin-muted)}
    .create-list-picker-status{font-size:12px;color:var(--admin-muted);line-height:1.5;margin:8px 0 0!important}
    .create-list-picker-status.is-warning{color:#925344;font-weight:700}
    @media(max-width:610px){.create-list-picker{padding:13px}.create-list-picker-people{grid-template-columns:1fr}.create-list-picker-controls .mini-button{flex:1 1 110px}}
    @media(max-width:980px){.mode-grid.admin-three-modes{grid-template-columns:1fr}.dashboard-mini-grid.admin-three-stats{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);

  function formatNames(names) {
    const clean = (names || []).filter(Boolean);
    if (!clean.length) return '';
    if (clean.length === 1) return clean[0];
    if (clean.length === 2) return clean[0] + ' y ' + clean[1];
    return clean.slice(0, -1).join(', ') + ' y ' + clean[clean.length - 1];
  }


  // Navegación y clasificación persistente de las invitaciones.
  let activeInvitationSide = null;
  window.activeInvitationSide = null;

  function linkedInvitationSides(invite) {
    return new Set(weddingListRows
      .filter(row => row.invitacion_id === invite.id)
      .map(row => row.lado));
  }

  async function assignInvitationSide(invite, lado) {
    if (!['novio', 'novia'].includes(lado)) return;
    const linkedSides = linkedInvitationSides(invite);
    if (linkedSides.size && (linkedSides.size > 1 || !linkedSides.has(lado))) {
      alert('Esta invitación está vinculada a la lista del otro lado. Revisa primero su vinculación en «Lista de novios».');
      return;
    }
    const result = await client.from('invitaciones_personalizadas')
      .update({ lado, updated_at: new Date().toISOString() })
      .eq('id', invite.id);
    if (result.error) {
      console.error(result.error);
      alert('No se pudo guardar la clasificación de esta invitación.');
      return;
    }
    invite.lado = lado;
    renderInvites();
  }

  function renderUnassignedInvites(rows) {
    const container = document.getElementById('unassignedInvitesList');
    if (!container) return;
    container.replaceChildren();
    rows.forEach(invite => {
      const row = document.createElement('div');
      row.className = 'unassigned-invite-row';
      const info = document.createElement('div');
      const heading = document.createElement('strong');
      heading.textContent = invite.titulo_portada || invite.familia || formatNames(invite.invitados || []) || 'Invitación';
      const type = document.createElement('small');
      type.textContent = typeLabels[invite.tipo] || invite.tipo;
      info.append(heading, type);
      const actions = document.createElement('div');
      actions.className = 'unassigned-invite-actions';
      for (const [lado, label] of [['novio', 'Asignar al novio'], ['novia', 'Asignar a la novia']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mini-button compact-button';
        button.textContent = label;
        button.addEventListener('click', () => assignInvitationSide(invite, lado));
        actions.appendChild(button);
      }
      row.append(info, actions);
      container.appendChild(row);
    });
  }

  function refreshInvitationSideView() {
    const chooser = document.getElementById('invitationSideChooser');
    const details = document.getElementById('invitationSideDetails');
    const unassignedPanel = document.getElementById('unassignedInvites');
    if (!chooser || !details || !unassignedPanel) return;
    chooser.classList.toggle('hidden', !!activeInvitationSide);
    details.classList.toggle('hidden', !activeInvitationSide);
    const groomCount = allInvites.filter(i => i.lado === 'novio').length;
    const brideCount = allInvites.filter(i => i.lado === 'novia').length;
    document.getElementById('groomInvitationCount').textContent = groomCount + (groomCount === 1 ? ' invitación' : ' invitaciones');
    document.getElementById('brideInvitationCount').textContent = brideCount + (brideCount === 1 ? ' invitación' : ' invitaciones');
    if (activeInvitationSide) {
      document.getElementById('invitationSideHeading').textContent = activeInvitationSide === 'novio' ? 'Invitaciones del novio' : 'Invitaciones de la novia';
      const sameSide = allInvites.filter(invite => invite.lado === activeInvitationSide);
      const available = sameSide.filter(invite => !invite.plazo_inicio_at).length;
      const protectedCount = sameSide.length - available;
      document.getElementById('bulkDeadlineTitle').textContent = activeInvitationSide === 'novio'
        ? 'Fecha límite para todas las invitaciones del novio'
        : 'Fecha límite para todas las invitaciones de la novia';
      document.getElementById('bulkDeadlineDescription').textContent =
        'Elige una fecha común para ' + (activeInvitationSide === 'novio' ? 'el novio' : 'la novia') +
        '. Se aplicará a todas las invitaciones sin plazo iniciado, incluyendo las desactivadas.';
      document.getElementById('bulkDeadlineEligible').textContent =
        available + (available === 1 ? ' disponible' : ' disponibles') +
        (protectedCount ? ' · ' + protectedCount + ' protegidas' : '');
      document.getElementById('applyBulkDeadlineBtn').disabled = available === 0;
      unassignedPanel.classList.add('hidden');
    } else {
      const pending = allInvites.filter(i => i.lado !== 'novio' && i.lado !== 'novia');
      unassignedPanel.classList.toggle('hidden', pending.length === 0);
      document.getElementById('unassignedInvitesSummary').textContent = 'Pendientes de clasificar (' + pending.length + ')';
      renderUnassignedInvites(pending);
    }
  }

  function selectInvitationSide(side) {
    activeInvitationSide = side;
    window.activeInvitationSide = side;
    activeFilter = 'all';
    document.getElementById('bulkDeadlineInput').value = '';
    document.getElementById('bulkDeadlineStatus').textContent = '';
    document.querySelectorAll('#linksSection .filter-chip').forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
    renderInvites();
    const main = document.querySelector('.dashboard-main');
    if (main) main.scrollTop = 0;
  }


  async function applyBulkDeadline() {
    const side = activeInvitationSide;
    if (side !== 'novio' && side !== 'novia') return;
    const button = document.getElementById('applyBulkDeadlineBtn');
    const status = document.getElementById('bulkDeadlineStatus');
    const input = document.getElementById('bulkDeadlineInput');
    const iso = chileDeadlineToIso(input.value);
    if (!iso || Date.parse(iso) <= Date.now() + 60000) {
      status.textContent = 'Selecciona una fecha y hora futura válida en horario de Chile.';
      return;
    }

    const sideText = side === 'novio' ? 'novio' : 'novia';
    button.disabled = true;
    status.textContent = 'Verificando invitaciones...';
    try {
      // El resumen se consulta de nuevo para evitar presentar cifras antiguas.
      const lookup = await client.from('invitaciones_personalizadas')
        .select('id, plazo_inicio_at').eq('lado', side);
      if (lookup.error) throw lookup.error;
      const rows = lookup.data || [];
      const eligible = rows.filter(invite => !invite.plazo_inicio_at).length;
      const locked = rows.length - eligible;
      if (eligible === 0) {
        status.textContent = rows.length
          ? 'Todas las invitaciones de este lado ya tienen el conteo iniciado. No se modificaron.'
          : 'No hay invitaciones de este lado para actualizar.';
        return;
      }

      const accepted = confirm(
        '¿Establecer el ' + formatDeadlineCL(iso) + ' como fecha límite para ' +
        eligible + (eligible === 1 ? ' invitación del ' : ' invitaciones del ') + sideText + '?\n\n' +
        'Se reemplazarán también las fechas individuales ya configuradas que aún no hayan iniciado el conteo.' +
        (locked ? '\n' + locked + ' invitación(es) con conteo iniciado conservarán su fecha.' : '') +
        '\n\nNo se enviarán mensajes ni se iniciarán nuevos conteos.'
      );
      if (!accepted) {
        status.textContent = 'Operación cancelada. No se modificaron fechas.';
        return;
      }

      status.textContent = 'Guardando fecha límite para ' + sideText + '...';
      // Un único UPDATE transaccional evita modificaciones parciales y
      // protege las invitaciones que iniciaron el conteo durante la operación.
      const result = await client.rpc('establecer_fecha_limite_lado', {
        p_lado: side, p_fecha_limite: iso
      });
      if (result.error) throw result.error;
      const changed = Number(result.data?.actualizadas);
      const preserved = Number(result.data?.protegidas);
      if (!Number.isInteger(changed) || changed < 0) {
        throw new Error('Supabase no confirmó cuántas invitaciones fueron actualizadas.');
      }
      await loadAdminData();
      if (side === activeInvitationSide) {
        document.getElementById('bulkDeadlineStatus').textContent =
          'Fecha guardada para ' + changed + (changed === 1 ? ' invitación' : ' invitaciones') +
          ' del ' + sideText + '.' +
          (preserved ? ' Se conservaron ' + preserved + ' plazo(s) ya iniciados.' : '');
      }
    } catch (error) {
      console.error('Error al establecer la fecha límite masiva', error);
      status.textContent = 'No se pudo aplicar la fecha. No se confirmó ningún cambio. Revisa las invitaciones y vuelve a intentarlo.';
    } finally {
      const sameSideAvailable = allInvites.some(invite =>
        invite.lado === activeInvitationSide && !invite.plazo_inicio_at);
      button.disabled = !sameSideAvailable;
    }
  }

  function setupInvitationSideNavigation() {
    document.querySelectorAll('[data-invite-side]').forEach(button => {
      button.addEventListener('click', () => selectInvitationSide(button.dataset.inviteSide));
    });
    document.getElementById('backToInvitationSides').addEventListener('click', () => selectInvitationSide(null));
    window.addEventListener('admin:invitations-opened', () => selectInvitationSide(null));
    document.getElementById('applyBulkDeadlineBtn').addEventListener('click', applyBulkDeadline);
  }

  function setupCreateMode() {
    const grid = document.querySelector('#createSection .mode-grid');
    const openForm = document.getElementById('openInviteForm');
    if (!grid || !openForm || document.getElementById('companionInviteForm')) return;

    grid.classList.add('admin-three-modes');
    const modeButton = document.createElement('button');
    modeButton.className = 'mode-card';
    modeButton.type = 'button';
    modeButton.dataset.mode = 'individual_acompanante';
    modeButton.innerHTML = '<strong>Persona + acompañante</strong><span>Una persona nominada puede confirmar sola o agregar un único acompañante.</span>';
    grid.appendChild(modeButton);

    const form = document.createElement('article');
    form.className = 'form-card invite-mode-form';
    form.id = 'companionInviteForm';
    form.innerHTML = `
      <h3>Invitación individual con un acompañante</h3>
      <label for="companionPrincipalName">Persona invitada</label>
      <input id="companionPrincipalName" type="text" placeholder="Camila González Soto" />
      <label for="companionCoverTitle">Texto de portada</label>
      <input id="companionCoverTitle" type="text" placeholder="Invitación para Camila González Soto" />
      <p class="companion-form-note">La persona principal queda fija. Si asiste, podrá registrar como máximo un acompañante.</p>
      <button class="green-button" id="createCompanionBtn" type="button">Crear link persona + acompañante</button>
    `;
    openForm.insertAdjacentElement('afterend', form);

    const principal = document.getElementById('companionPrincipalName');
    const cover = document.getElementById('companionCoverTitle');
    principal.addEventListener('input', function () {
      if (!cover.dataset.edited) cover.value = this.value.trim() ? 'Invitación para ' + this.value.trim() : '';
    });
    cover.addEventListener('input', function () { this.dataset.edited = '1'; });

    function chooseMode(mode) {
      document.querySelectorAll('.mode-card').forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
      document.getElementById('closedInviteForm')?.classList.toggle('active', mode === 'lista_cerrada');
      document.getElementById('openInviteForm')?.classList.toggle('active', mode === 'familia_libre');
      form.classList.toggle('active', mode === 'individual_acompanante');
    }

    modeButton.addEventListener('click', function () { chooseMode('individual_acompanante'); });
    grid.querySelectorAll('[data-mode="lista_cerrada"],[data-mode="familia_libre"]').forEach(btn => {
      btn.addEventListener('click', function () { form.classList.remove('active'); });
    });

    document.getElementById('createCompanionBtn').addEventListener('click', async function () {
      const name = principal.value.trim();
      const title = cover.value.trim();
      const plazo_fecha_limite_at = readInviteDeadline();
      if (!plazo_fecha_limite_at) return;
      const lado = document.getElementById('inviteSideSelect').value;
      if (!lado) {
        inviteCreateStatus.textContent = 'Selecciona si la invitación es del novio o de la novia.';
        return;
      }
      if (!name || !title) {
        inviteCreateStatus.textContent = 'Completa el nombre de la persona y el texto de portada.';
        return;
      }
      inviteCreateStatus.textContent = 'Creando invitación...';
      const result = await client.from('invitaciones_personalizadas').insert([{
        tipo: 'individual_acompanante', titulo_portada: title, invitados: [name], familia: null, lado, plazo_fecha_limite_at
      }]).select('*').single();
      if (result.error) {
        console.error(result.error);
        inviteCreateStatus.textContent = 'No se pudo crear el link.';
        return;
      }
      principal.value = '';
      cover.value = '';
      delete cover.dataset.edited;
      inviteCreateStatus.textContent = 'Invitación persona + acompañante creada correctamente.';
      showGenerated(result.data);
      await loadAdminData();
    });
  }


  // Crear invitaciones vinculadas directamente a la lista del novio o la novia.
  // La RPC crea el link y asocia a todos los seleccionados en una sola transacción.
  const createListSelectedIds = new Set();
  let createListBusy = false;

  function selectedCreateRows() {
    const side = document.getElementById('inviteSideSelect')?.value;
    return weddingListRows
      .filter(row => row.lado === side && !row.invitacion_id && createListSelectedIds.has(row.id))
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es-CL'));
  }

  function syncCreateListFields() {
    const people = selectedCreateRows();
    const namesField = document.getElementById('closedNames');
    const principal = document.getElementById('companionPrincipalName');
    const closedTitle = document.getElementById('closedCoverTitle');
    const companionTitle = document.getElementById('companionCoverTitle');

    if (people.length) {
      namesField.value = people.map(row => row.nombre).join('\n');
      namesField.readOnly = true;
      namesField.dataset.fromWeddingList = '1';
      if (!closedTitle.value.trim() || closedTitle.dataset.fromWeddingList) {
        closedTitle.value = people.length === 1
          ? 'Invitación para ' + people[0].nombre
          : 'Invitación para ' + people[0].nombre + ' y ' + (people.length - 1) + ' personas más';
        closedTitle.dataset.fromWeddingList = '1';
      }
      principal.value = people.length === 1 ? people[0].nombre : '';
      principal.readOnly = true;
      principal.dataset.fromWeddingList = '1';
      if (people.length === 1 && (!companionTitle.value.trim() || companionTitle.dataset.fromWeddingList)) {
        companionTitle.value = 'Invitación para ' + people[0].nombre;
        companionTitle.dataset.fromWeddingList = '1';
      }
    } else {
      if (namesField.dataset.fromWeddingList) namesField.value = '';
      if (principal.dataset.fromWeddingList) principal.value = '';
      if (closedTitle.dataset.fromWeddingList) closedTitle.value = '';
      if (companionTitle.dataset.fromWeddingList) companionTitle.value = '';
      delete namesField.dataset.fromWeddingList;
      delete principal.dataset.fromWeddingList;
      delete closedTitle.dataset.fromWeddingList;
      delete companionTitle.dataset.fromWeddingList;
      namesField.readOnly = false;
      principal.readOnly = false;
    }
  }

  function renderCreateListPicker() {
    const panel = document.getElementById('createListPicker');
    if (!panel) return;
    const side = document.getElementById('inviteSideSelect').value;
    const peopleBox = document.getElementById('createListPeople');
    const summary = document.getElementById('createListSummary');
    const status = document.getElementById('createListPickerStatus');
    const search = document.getElementById('createListSearch').value.trim().toLocaleLowerCase('es-CL');
    const mode = document.querySelector('#createSection .mode-card.active')?.dataset.mode || 'lista_cerrada';

    const sideRows = weddingListRows.filter(row => row.lado === side)
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es-CL', { sensitivity: 'base' }));
    const available = sideRows.filter(row => !row.invitacion_id);
    const availableIds = new Set(available.map(row => row.id));
    for (const id of createListSelectedIds) {
      if (!availableIds.has(id)) createListSelectedIds.delete(id);
    }
    const filtered = sideRows.filter(row => String(row.nombre).toLocaleLowerCase('es-CL').includes(search));
    const picked = selectedCreateRows();

    summary.textContent = side === 'novio' || side === 'novia'
      ? 'Seleccionar personas de la lista ' + (side === 'novio' ? 'del novio' : 'de la novia') +
        ' · ' + available.length + ' disponibles'
      : 'Seleccionar personas de la lista del novio o novia';
    peopleBox.replaceChildren();
    for (const person of filtered) {
      const label = document.createElement('label');
      label.className = 'create-list-picker-person' + (person.invitacion_id ? ' is-linked' : '');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = person.id;
      check.disabled = !!person.invitacion_id || createListBusy;
      check.checked = createListSelectedIds.has(person.id);
      check.setAttribute('aria-label', 'Seleccionar ' + person.nombre);
      check.addEventListener('change', () => {
        if (check.checked) {
          if (createListSelectedIds.size >= 100) {
            check.checked = false;
            inviteCreateStatus.textContent = 'Máximo 100 personas por invitación.';
            return;
          }
          createListSelectedIds.add(person.id);
        } else createListSelectedIds.delete(person.id);
        renderCreateListPicker();
      });
      const info = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = person.nombre;
      const detail = document.createElement('small');
      const linkedInvite = person.invitacion_id ? weddingInviteFor(person) : null;
      detail.textContent = person.invitacion_id
        ? 'Ya tiene link · ' + (linkedInvite ? (typeLabels[linkedInvite.tipo] || 'Invitación') : 'invitación existente')
        : (person.whatsapp ? 'WhatsApp registrado' : 'WhatsApp pendiente') + ' · Sin link';
      info.append(name, detail);
      label.append(check, info);
      peopleBox.appendChild(label);
    }
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'form-help';
      empty.textContent = side
        ? 'No hay nombres que coincidan. Puedes agregarlos desde «Lista de novios».'
        : 'Selecciona primero si la invitación es del novio o la novia.';
      peopleBox.appendChild(empty);
    }
    document.getElementById('createListSelectAll').disabled = !available.some(row => !search || row.nombre.toLocaleLowerCase('es-CL').includes(search)) || createListBusy;
    document.getElementById('createListClear').disabled = !picked.length || createListBusy;
    const modeLimit = mode === 'individual_acompanante' && picked.length > 1;
    status.classList.toggle('is-warning', modeLimit);
    status.textContent = picked.length
      ? picked.length + (picked.length === 1 ? ' persona seleccionada. ' : ' personas seleccionadas. ') +
        (modeLimit
          ? 'Para «Persona + acompañante» deja una sola persona marcada.'
          : 'Al crear el enlace, se guardará automáticamente en cada ficha seleccionada.')
      : 'Marca personas para vincularlas automáticamente al crear el enlace. Los que ya tienen link no se pueden seleccionar.';
    syncCreateListFields();
  }

  function setupCreateFromWeddingList() {
    const section = document.getElementById('createSection');
    const modeGrid = section?.querySelector('.mode-grid');
    if (!modeGrid || document.getElementById('createListPicker')) return;

    const panel = document.createElement('details');
    panel.id = 'createListPicker';
    panel.className = 'create-list-picker';
    panel.open = true;
    panel.innerHTML = [
      '<summary id="createListSummary">Seleccionar personas de la lista del novio o novia</summary>',
      '<p class="form-help">Elige las personas que recibirán este enlace. Después selecciona «Lista definida», «Familia abierta» o «Persona + acompañante». Las personas con invitación ya vinculada se muestran deshabilitadas.</p>',
      '<div class="create-list-picker-controls">',
      '<input class="create-list-picker-search" id="createListSearch" type="search" placeholder="Buscar por nombre..." aria-label="Buscar personas en la lista" />',
      '<button class="mini-button compact-button" id="createListSelectAll" type="button">Seleccionar disponibles</button>',
      '<button class="mini-button compact-button" id="createListClear" type="button">Quitar selección</button>',
      '</div>',
      '<div class="create-list-picker-people" id="createListPeople" aria-label="Personas de la lista"></div>',
      '<p class="create-list-picker-status" id="createListPickerStatus" role="status" aria-live="polite"></p>'
    ].join('');
    modeGrid.parentNode.insertBefore(panel, modeGrid);

    document.getElementById('createListSearch').addEventListener('input', renderCreateListPicker);
    document.getElementById('createListSelectAll').addEventListener('click', () => {
      const side = document.getElementById('inviteSideSelect').value;
      const filter = document.getElementById('createListSearch').value.trim().toLocaleLowerCase('es-CL');
      const matches = weddingListRows.filter(row => row.lado === side && !row.invitacion_id &&
        String(row.nombre).toLocaleLowerCase('es-CL').includes(filter));
      const allSelected = matches.length && matches.every(row => createListSelectedIds.has(row.id));
      for (const row of matches) {
        if (allSelected) createListSelectedIds.delete(row.id);
        else if (createListSelectedIds.size < 100) createListSelectedIds.add(row.id);
      }
      renderCreateListPicker();
    });
    document.getElementById('createListClear').addEventListener('click', () => {
      createListSelectedIds.clear();
      renderCreateListPicker();
    });
    document.getElementById('inviteSideSelect').addEventListener('change', () => {
      createListSelectedIds.clear();
      document.getElementById('createListSearch').value = '';
      renderCreateListPicker();
    });
    modeGrid.addEventListener('click', renderCreateListPicker);
    document.getElementById('closedCoverTitle').addEventListener('input', function () {
      delete this.dataset.fromWeddingList;
    });
    document.getElementById('companionCoverTitle').addEventListener('input', function () {
      delete this.dataset.fromWeddingList;
    });

    // Se interceptan solamente las creaciones desde una selección de la lista.
    // Sin selección, los tres formularios existentes conservan su comportamiento.
    section.addEventListener('click', async event => {
      const button = event.target.closest('#createClosedBtn,#createOpenBtn,#createCompanionBtn');
      if (!button) return;
      if (createListBusy) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const lado = document.getElementById('inviteSideSelect').value;
      const mode = button.id === 'createClosedBtn' ? 'lista_cerrada'
        : button.id === 'createOpenBtn' ? 'familia_libre' : 'individual_acompanante';
      if (!createListSelectedIds.size) {
        // Evita crear un enlace sin guardarlo en una persona existente de la lista.
        const typed = mode === 'lista_cerrada'
          ? document.getElementById('closedNames').value.split(/\n+/).map(x => x.trim()).filter(Boolean)
          : mode === 'individual_acompanante'
            ? [document.getElementById('companionPrincipalName').value.trim()] : [];
        const existing = weddingListRows.find(row => row.lado === lado &&
          typed.some(name => normalizeWeddingName(name) === normalizeWeddingName(row.nombre)));
        if (!existing) return;
        event.preventDefault();
        event.stopPropagation();
        inviteCreateStatus.textContent = existing.invitacion_id
          ? '«' + existing.nombre + '» ya tiene una invitación. Revísala en la lista antes de crear otra.'
          : '«' + existing.nombre + '» está en la lista. Selecciónalo arriba para guardar el link automáticamente en su ficha.';
        panel.open = true;
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const people = selectedCreateRows();
      if (!lado || people.length !== createListSelectedIds.size) {
        inviteCreateStatus.textContent = 'La selección cambió. Actualiza la lista y vuelve a elegir.';
        renderCreateListPicker();
        return;
      }
      if (mode === 'individual_acompanante' && people.length !== 1) {
        inviteCreateStatus.textContent = 'Selecciona una sola persona para la invitación con acompañante.';
        return;
      }
      const titleInput = document.getElementById(mode === 'lista_cerrada' ? 'closedCoverTitle'
        : mode === 'familia_libre' ? 'openCoverTitle' : 'companionCoverTitle');
      const title = titleInput.value.trim();
      const family = document.getElementById('openFamilyName').value.trim();
      if (title.length < 3 || (mode === 'familia_libre' && family.length < 2)) {
        inviteCreateStatus.textContent = mode === 'familia_libre'
          ? 'Completa el nombre de la familia o grupo y el texto de portada.'
          : 'Completa el texto de portada.';
        return;
      }
      const deadline = readInviteDeadline();
      if (!deadline) return;
      createListBusy = true;
      button.disabled = true;
      renderCreateListPicker();
      inviteCreateStatus.textContent = 'Creando enlace y vinculando ' + people.length + ' persona(s)...';
      try {
        const result = await client.rpc('crear_invitacion_desde_lista_tipada', {
          p_lado: lado,
          p_ids: people.map(row => row.id),
          p_tipo: mode,
          p_titulo: title,
          p_fecha_limite: deadline,
          p_familia: mode === 'familia_libre' ? family : null
        });
        if (result.error || !result.data) throw result.error || new Error('No se recibió ID de la invitación');
        const created = await client.from('invitaciones_personalizadas')
          .select('*').eq('id', result.data).single();
        // El vínculo ya se guardó en la base de datos, incluso si falla esta lectura.
        createListSelectedIds.clear();
        if (mode === 'lista_cerrada') {
          document.getElementById('closedNames').value = '';
          document.getElementById('closedCoverTitle').value = '';
        } else if (mode === 'individual_acompanante') {
          document.getElementById('companionPrincipalName').value = '';
          document.getElementById('companionCoverTitle').value = '';
        } else {
          document.getElementById('openFamilyName').value = '';
          document.getElementById('openCoverTitle').value = '';
          delete document.getElementById('openCoverTitle').dataset.edited;
        }
        await loadAdminData();
        if (!created.error && created.data) showGenerated(created.data);
        inviteCreateStatus.textContent = created.error
          ? 'La invitación y sus vínculos se guardaron, pero no se pudo recuperar el enlace. Está disponible en «Invitaciones».'
          : 'Invitación creada y link asignado automáticamente a ' + people.length +
            (people.length === 1 ? ' persona de la lista.' : ' personas de la lista.');
      } catch (error) {
        console.error('No se pudo crear la invitación vinculada:', error);
        inviteCreateStatus.textContent =
          'No se pudo confirmar la creación vinculada. Revisa que las personas sigan disponibles y vuelve a intentarlo.';
      } finally {
        createListBusy = false;
        button.disabled = false;
        renderCreateListPicker();
      }
    }, true);
    renderCreateListPicker();
  }

  function setupCompactInvitationComposer() {
    const section=document.getElementById('createSection'),side=document.getElementById('inviteSideSelect'),deadline=document.getElementById('createInviteDeadline'),grid=section?.querySelector('.mode-grid'),picker=document.getElementById('createListPicker');
    if(!section||!side||!deadline||!grid||!picker||document.getElementById('compactInvitationComposer'))return;
    const owner=side.closest('.invite-owner-selection'),date=deadline.closest('.invite-owner-selection');
    const shell=document.createElement('div');shell.id='compactInvitationComposer';owner.before(shell);
    const heading=(n,title,description)=>{const el=document.createElement('div');el.className='composer-heading';const badge=document.createElement('span'),info=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p');badge.textContent=n;h.textContent=title;p.textContent=description;info.append(h,p);el.append(badge,info);return el;};
    const config=document.createElement('div');config.className='composer-config';config.append(owner,date);
    shell.append(heading('1','Configuración','Elige el grupo, el plazo y la modalidad.'),config,grid);
    const source=document.createElement('div');source.className='composer-source';
    const select=document.createElement('button'),manual=document.createElement('button');
    for(const [button,label] of [[select,'Desde la lista de novios'],[manual,'Ingresar manualmente']]){button.type='button';button.textContent=label;source.append(button);}
    shell.append(heading('2','Invitados','Selecciona personas existentes o escribe nombres nuevos.'),source,picker);
    const forms=['closedInviteForm','openInviteForm','companionInviteForm'].map(id=>document.getElementById(id)).filter(Boolean);
    shell.append(heading('3','Personalizar y crear','Revisa los datos antes de generar el enlace.'),...forms);
    const status=document.getElementById('inviteCreateStatus'),generated=document.getElementById('generatedInviteBox');
    if(status)shell.append(status);if(generated)shell.append(generated);
    const linkedToggle=document.createElement('label');linkedToggle.className='composer-linked-toggle';const check=document.createElement('input');check.type='checkbox';linkedToggle.append(check,document.createTextNode(' Mostrar personas que ya tienen enlace'));
    picker.querySelector('.create-list-picker-controls')?.after(linkedToggle);
    check.addEventListener('change',()=>picker.classList.toggle('composer-show-linked',check.checked));
    function chooseSource(fromList){
      if(createListBusy)return;
      select.classList.toggle('active',fromList);manual.classList.toggle('active',!fromList);
      select.setAttribute('aria-pressed',String(fromList));manual.setAttribute('aria-pressed',String(!fromList));
      picker.hidden=!fromList;picker.open=fromList;
      if(!fromList){createListSelectedIds.clear();renderCreateListPicker();}
    }
    select.onclick=()=>chooseSource(true);manual.onclick=()=>chooseSource(false);chooseSource(true);
    const style=document.createElement('style');style.textContent=`
      #compactInvitationComposer{background:#fffcf7;border:1px solid #e7ddcc;border-radius:20px;padding:24px;box-shadow:0 5px 20px #55452b09}
      #compactInvitationComposer .composer-heading{display:flex;gap:12px;align-items:center;margin:20px 0 12px;padding-top:16px;border-top:1px solid #eee4d5}
      #compactInvitationComposer .composer-heading:first-child{margin-top:0;padding-top:0;border:0}
      .composer-heading>span{display:grid;place-items:center;flex:none;width:34px;height:34px;background:#e8eddf;color:#506044;border-radius:50%;font-weight:bold}
      #compactInvitationComposer .composer-heading h3{margin:0;color:#795b2f;font-size:20px}
      #compactInvitationComposer .composer-heading p{margin:4px 0 0;font-size:13px;color:#756c60}
      .composer-config{display:grid;grid-template-columns:1fr 1fr;gap:16px}
      #compactInvitationComposer .invite-owner-selection,#compactInvitationComposer .form-card{box-shadow:none;border:0;background:transparent;padding:0;margin:0}
      #compactInvitationComposer .invite-owner-selection select{max-width:none;width:100%}
      #compactInvitationComposer .mode-grid{margin:12px 0 0;gap:10px}
      #compactInvitationComposer .mode-card{padding:12px 14px;min-height:0;border-radius:12px;box-shadow:none}
      #compactInvitationComposer .mode-card.active{background:#edf1e7;border-color:#82916f}
      #compactInvitationComposer .mode-card strong{font-size:15px}
      #compactInvitationComposer .mode-card span{font-size:12px}
      .composer-source{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
      .composer-source button{border:1px solid #d9ccb6;background:#fffdf8;color:#795b2f;border-radius:9px;padding:9px 14px;cursor:pointer;font:inherit}
      .composer-source button.active{background:#687858;color:#fff;border-color:#687858}
      #compactInvitationComposer .create-list-picker{margin:0;padding:12px;border-radius:12px;box-shadow:none;background:#f8f5ee}
      #compactInvitationComposer .create-list-picker[hidden]{display:none!important}
      #compactInvitationComposer .create-list-picker:not(.composer-show-linked) .is-linked{display:none!important}
      .composer-linked-toggle{display:flex!important;align-items:center;gap:6px;font-size:12px;margin:8px 0;color:#756c60}
      .composer-linked-toggle input{width:auto!important;margin:0!important}
      #compactInvitationComposer .create-list-picker-people{max-height:220px;overflow:auto}
      #compactInvitationComposer .invite-mode-form h3{display:none}
      #compactInvitationComposer textarea{min-height:80px;max-height:180px}
      #compactInvitationComposer .green-button{border-radius:10px}
      @media(max-width:700px){#compactInvitationComposer{padding:14px}.composer-config{grid-template-columns:1fr;gap:10px}#compactInvitationComposer .mode-grid{grid-template-columns:1fr}#compactInvitationComposer .composer-heading h3{font-size:18px}}
    `;document.head.append(style);
  }

  function setupDashboardStat() {
    const grid = document.querySelector('.dashboard-mini-grid');
    if (!grid || document.getElementById('companionLinksCount')) return;
    grid.classList.add('admin-three-stats');
    const box = document.createElement('div');
    box.innerHTML = '<span>Persona + 1</span><strong id="companionLinksCount">0</strong>';
    grid.appendChild(box);
  }

  function setupFilter() {
    const row = document.querySelector('#linksSection .filter-row');
    if (!row || row.querySelector('[data-filter="individual_acompanante"]')) return;
    const btn = document.createElement('button');
    btn.className = 'filter-chip';
    btn.dataset.filter = 'individual_acompanante';
    btn.textContent = 'Persona + 1';
    const pending = row.querySelector('[data-filter="pending"]');
    row.insertBefore(btn, pending || null);
    btn.addEventListener('click', function () {
      activeFilter = 'individual_acompanante';
      document.querySelectorAll('.filter-chip').forEach(b => b.classList.toggle('active', b === btn));
      renderInvites();
    });
  }

  // Eliminar sólo si sigue desactivada en la base de datos. Las claves foráneas
  // de invitados y lista_novios usan ON DELETE SET NULL y conservan sus registros.
  async function deleteInactiveInvitation(invite, button) {
    if (invite.activa) return;
    const title = invite.titulo_portada || invite.familia || formatNames(invite.invitados || []) || 'esta invitación';
    const confirmed = confirm(
      '¿Eliminar definitivamente "' + title + '"?\n\n' +
      'El enlace dejará de funcionar y no se podrá recuperar. ' +
      'Las listas y respuestas de asistentes se conservarán, pero quedarán desvinculadas.'
    );
    if (!confirmed) return;

    button.disabled = true;
    button.textContent = 'Eliminando...';
    try {
      const result = await client.from('invitaciones_personalizadas')
        .delete()
        .eq('id', invite.id)
        .eq('activa', false)
        .select('id');
      if (result.error) throw result.error;
      if (!result.data || result.data.length !== 1) {
        alert('No se eliminó la invitación. Es posible que se haya reactivado; actualiza los datos e inténtalo nuevamente.');
        await loadAdminData();
        return;
      }
      await loadAdminData();
    } catch (error) {
      console.error('No se pudo eliminar la invitación:', error);
      alert('No se pudo eliminar la invitación. Comprueba la conexión e inténtalo nuevamente.');
    } finally {
      button.disabled = false;
      button.textContent = 'Eliminar';
    }
  }


  // A single editor for all invitation modes. The database saves the response,
  // invitation state and wedding list in one transaction.
  function openAttendanceEditor(invite, overrideRow, overrideState) {
    const previous = allGuests.filter(g => g.invitacion_id === invite.id);
    const linked = weddingListRows.filter(r => r.invitacion_id === invite.id);
    const key = name => String(name || '').trim().toLowerCase();
    const stateOf = g => g?.asistencia === 'Sí asistiré' ? 'si' : g?.asistencia === 'No podré asistir' ? 'no' : 'por_confirmar';
    const match = name => previous.find(g => key(g.nombre) === key(name));
    const listMatch = name => linked.find(g => key(g.nombre) === key(name));
    const stateFor = name => overrideRow && key(overrideRow.nombre) === key(name)
      ? overrideState : match(name) ? stateOf(match(name)) : listMatch(name)?.asistencia_estado || 'por_confirmar';
    const contactFor = name => match(name)?.contacto_integrante || match(name)?.telefono || listMatch(name)?.whatsapp || '';
    const dialog = document.createElement('dialog');
    dialog.className = 'admin-attendance-dialog';
    dialog.style.cssText = 'width:min(620px,92vw);max-height:85vh;overflow:auto;border:1px solid #ddd;border-radius:18px;padding:22px;background:white;color:#332e29;box-shadow:0 18px 60px #0003';
    const form = document.createElement('form'); form.style.cssText = 'display:grid;gap:14px';
    const title = document.createElement('h2'); title.textContent = 'Editar asistencia';
    const subtitle = document.createElement('p'); subtitle.textContent = invitationDisplayTitle(invite);
    const note = document.createElement('p'); note.className = 'small-muted';
    note.textContent = 'Registra la respuesta recibida por teléfono o en persona. Se actualizarán todos los recuentos. Puedes corregirla incluso después del plazo.';
    form.append(title,subtitle,note);
    const fields = document.createElement('div'); fields.style.cssText = 'display:grid;gap:12px'; form.append(fields);
    const makeInput = (labelText,value,type='text') => {
      const label=document.createElement('label'); label.style.cssText='display:grid;gap:5px';
      label.append(document.createTextNode(labelText));
      const input=document.createElement('input'); input.type=type; input.value=value||''; label.append(input);
      return {label,input};
    };
    const makeSelect = value => {
      const select=document.createElement('select');
      [['por_confirmar','Por confirmar'],['si','Sí asistiré'],['no','No asistiré']].forEach(([v,t])=>{
        const option=document.createElement('option');option.value=v;option.textContent=t;select.append(option);
      }); select.value=value||'por_confirmar'; return select;
    };
    const memberRows=[];
    function member(name, state, contact, free=false, parent=fields) {
      const block=document.createElement('div'); block.style.cssText='display:grid;gap:7px;padding:10px;border:1px solid #dedbd6;border-radius:10px';
      let nameInput;
      if (free) { const n=makeInput('Nombre y apellido',name);nameInput=n.input;block.append(n.label); }
      else {const strong=document.createElement('strong');strong.textContent=name;block.append(strong);}
      const choice=free ? null : makeSelect(state);
      if(choice) block.append(choice);
      const phone=makeInput('WhatsApp o teléfono (opcional)',contact,'tel');block.append(phone.label);
      const item={name,nameInput,choice,phone:phone.input,block};memberRows.push(item);
      if(free){const remove=document.createElement('button');remove.type='button';remove.className='mini-button';remove.textContent='Quitar persona';remove.onclick=()=>{memberRows.splice(memberRows.indexOf(item),1);block.remove();};block.append(remove);}
      parent.append(block);return item;
    }
    let familyChoice, companionName, companionPhone, principal;
    if(invite.tipo==='lista_cerrada'){
      (invite.invitados||[]).forEach(name=>member(name,stateFor(name),contactFor(name)));
    }else if(invite.tipo==='familia_libre'){
      const yes=previous.filter(g=>stateOf(g)==='si');
      const state=overrideRow ? overrideState : yes.length ? 'si' : previous.some(g=>stateOf(g)==='no') ? 'no' : linked.find(r=>r.asistencia_estado!=='por_confirmar')?.asistencia_estado || 'por_confirmar';
      familyChoice=makeSelect(state);fields.append(familyChoice);
      const people=document.createElement('div');people.style.cssText='display:grid;gap:8px';
      yes.forEach(g=>member(g.nombre,'si',g.contacto_integrante||g.telefono,true,people));
      if(!yes.length) member('','si','',true,people);
      const add=document.createElement('button');add.type='button';add.className='mini-button';add.textContent='+ Agregar asistente';add.onclick=()=>member('','si','',true,people);
      fields.append(people,add);
      const sync=()=>{people.hidden=familyChoice.value!=='si';people.style.display=people.hidden?'none':'grid';add.hidden=people.hidden;};familyChoice.onchange=sync;sync();
    }else if(invite.tipo==='individual_acompanante'){
      const name=(invite.invitados||[])[0];
      principal=member(name,stateFor(name),contactFor(name));
      const companion=previous.find(g=>key(g.nombre)!==key(name)&&stateOf(g)==='si');
      const n=makeInput('Acompañante (opcional)',companion?.nombre||'');
      const p=makeInput('Contacto del acompañante (opcional)',companion?.contacto_integrante||companion?.telefono||'','tel');
      companionName=n.input;companionPhone=p.input;
      const box=document.createElement('div');box.style.cssText='display:grid;gap:8px';box.append(n.label,p.label);fields.append(box);
      const sync=()=>{box.style.display=principal.choice.value==='si'?'grid':'none';};principal.choice.onchange=sync;sync();
    }else{return;}
    const msg=makeInput('Mensaje (opcional)',previous.find(g=>g.mensaje)?.mensaje||'');form.append(msg.label);
    const status=document.createElement('p');status.setAttribute('role','status');status.className='small-muted';form.append(status);
    const actions=document.createElement('div');actions.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
    const cancel=document.createElement('button');cancel.type='button';cancel.className='mini-button';cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();
    const save=document.createElement('button');save.type='submit';save.className='green-button';save.textContent='Guardar asistencia';
    actions.append(cancel,save);form.append(actions);dialog.append(form);document.body.append(dialog);
    let saving=false;dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    form.onsubmit=async event=>{
      event.preventDefault();if(saving)return;
      let people=[];
      const itemFor=(r)=>({nombre:r.nameInput?r.nameInput.value.trim():r.name,estado:r.choice?r.choice.value:'si',contacto:r.phone.value.trim()});
      if(invite.tipo==='familia_libre'){
        if(familyChoice.value==='no') people=[{nombre:invite.familia,estado:'no',contacto:previous.find(g=>stateOf(g)==='no')?.contacto_integrante||''}];
        if(familyChoice.value==='si'){
          people=memberRows.map(itemFor).filter(r=>r.nombre);
          if(!people.length){status.textContent='Agrega al menos un asistente con nombre.';return;}
        }
      }else{
        people=memberRows.map(itemFor).filter(r=>r.estado!=='por_confirmar');
        if(principal?.choice.value==='si'&&companionName.value.trim())people.push({nombre:companionName.value.trim(),estado:'si',contacto:companionPhone.value.trim()});
      }
      if(new Set(people.map(r=>key(r.nombre))).size!==people.length){status.textContent='No se puede repetir un nombre.';return;}
      if(!people.length&&previous.some(g=>!g._manualListId)&&!confirm('¿Dejar toda esta invitación por confirmar?'))return;
      saving=true;save.disabled=true;cancel.disabled=true;status.textContent='Guardando...';
      try{
        const result=await client.rpc('admin_guardar_asistencia',{p_invitacion_id:invite.id,p_personas:people,p_mensaje:msg.input.value.trim(),p_version:invite.updated_at});
        if(result.error) throw result.error;
        dialog.close();await loadAdminData();
      }catch(error){console.error(error);status.textContent=error.message||'No se pudo guardar. Intenta nuevamente.';saving=false;save.disabled=false;cancel.disabled=false;}
    };
    dialog.showModal();
  }

  function mergeManualAttendance() {
    // The wedding list is authoritative for entries without a recorded RSVP.
    // Once an RSVP exists for the same invitation/person, only the RSVP counts.
    const actual=allGuests.filter(g=>!g._manualListId);
    const combined=actual.slice();
    for(const row of weddingListRows){
      if(!['si','no'].includes(row.asistencia_estado))continue;
      const inv=weddingInviteFor(row);
      const nameKey=normalizeWeddingName(row.nombre);
      const recorded=inv
        ? actual.some(g=>g.invitacion_id===inv.id&&(inv.tipo==='familia_libre'||normalizeWeddingName(g.nombre)===nameKey))
        : actual.some(g=>!g.invitacion_id&&normalizeWeddingName(g.nombre)===nameKey);
      if(recorded || inv?.respondida_at)continue;
      if(combined.some(g=>g._manualListId && (inv ? g.invitacion_id===inv.id && (inv.tipo==='familia_libre'||normalizeWeddingName(g.nombre)===nameKey) : !g.invitacion_id && normalizeWeddingName(g.nombre)===nameKey)))continue;
      combined.push({id:row.id,_manualListId:row.id,nombre:row.nombre,asistencia:row.asistencia_estado==='si'?'Sí asistiré':'No podré asistir',cantidad:1,confirmante:inv?invitationDisplayTitle(inv):row.nombre,grupo_id:inv?.id||('manual:'+row.id),invitacion_id:inv?.id||null,telefono:row.whatsapp||'',mensaje:'Confirmación manual',created_at:row.updated_at});
    }
    allGuests=combined;
  }


  // Confirmation deletion is atomic and authorized by the database.
  function confirmationGroupKey(g) {
    return g.invitacion_id ? 'invite:'+g.invitacion_id : g._manualListId ? 'manual:'+g._manualListId : 'group:'+(g.grupo_id||g.id);
  }
  function deleteAttendanceButton(label, handler) {
    const b=document.createElement('button');b.type='button';b.className='mini-button compact-button invite-delete-button';b.textContent=label;
    b.addEventListener('click',()=>handler(b));return b;
  }
  async function removeAttendance(guest, wholeGroup, button) {
    const invite=allInvites.find(i=>i.id===guest.invitacion_id);
    if(guest.invitacion_id&&!invite){alert('Actualiza los datos antes de eliminar.');return;}
    let scope=guest._manualListId?'manual':'guest', target=guest._manualListId||guest.id;
    if(wholeGroup && invite){scope='invite';target=invite.id;}
    else if(wholeGroup&&!guest._manualListId){scope='group';target=guest.grupo_id;}
    const principal=invite?.tipo==='individual_acompanante' && normalizeWeddingName(guest.nombre)===normalizeWeddingName(invite.invitados?.[0]);
    const description=wholeGroup?'esta confirmación completa':('la confirmación de '+guest.nombre);
    const extra=principal&&!wholeGroup?' También se quitará el acompañante, si existe.':'';
    if(!confirm('¿Eliminar '+description+'?'+extra+' Se actualizarán los recuentos. La invitación y la lista de novios se conservarán.'))return;
    button.disabled=true;
    try{
      const result=await client.rpc('admin_eliminar_confirmacion',{p_scope:scope,p_target:String(target),p_invitacion_id:invite?.id||null,p_version:invite?.updated_at||null});
      if(result.error)throw result.error;
      await loadAdminData();
    }catch(error){console.error(error);alert(error.message||'No se pudo eliminar la confirmación.');button.disabled=false;}
  }

  function buildAttendanceDirectory(guests, invites, weddingRows) {
    const norm=value=>String(value||'').trim().toLocaleLowerCase('es-CL');
    const validSide=side=>side==='novio'||side==='novia';
    const invById=new Map(invites.map(i=>[i.id,i]));
    const listById=new Map(weddingRows.map(r=>[r.id,r]));
    const out=[];
    const byName=(name,inviteId)=>weddingRows.filter(r=>norm(r.nombre)===norm(name)&&(!inviteId?!r.invitacion_id:r.invitacion_id===inviteId));
    for(const g of guests){
      const inv=invById.get(g.invitacion_id);
      const manual=listById.get(g._manualListId);
      const candidates=byName(g.nombre,g.invitacion_id);
      const sides=[...new Set(candidates.map(r=>r.lado).filter(validSide))];
      const side=validSide(inv?.lado)?inv.lado:validSide(manual?.lado)?manual.lado:sides.length===1?sides[0]:'sin_lado';
      const groupUnit=inv?.tipo==='familia_libre'&&g.asistencia==='No podré asistir'&&norm(g.nombre)===norm(inv.familia);
      out.push({...g,_side:side,_familyUnit:groupUnit});
    }
    const addPending=(name,inv,row,familyUnit=false)=>{
      if(!norm(name))return;
      const side=validSide(inv?.lado)?inv.lado:validSide(row?.lado)?row.lado:'sin_lado';
      const inviteId=inv?.id||null;
      const existing=out.some(g=>{
        if(inviteId){
          if(g.invitacion_id!==inviteId)return false;
          if(familyUnit)return true;
          return norm(g.nombre)===norm(name);
        }
        if(g.invitacion_id||norm(g.nombre)!==norm(name))return false;
        return g._side===side || (g._side==='sin_lado'&&byName(name,null).length===1);
      });
      if(existing)return;
      out.push({id:'pending:'+(row?.id||inviteId+':'+norm(name)),nombre:name,confirmante:inv?(inv.tipo==='familia_libre'?inv.familia:(inv.invitados||[]).join(' y ')||inv.titulo_portada):name,asistencia:'Por confirmar',contacto_integrante:row?.whatsapp||'',mensaje:inviteId?'':'Sin enlace de invitación',grupo_id:inviteId||('pending:'+row?.id),invitacion_id:inviteId,_side:side,_pending:true,_familyUnit:familyUnit,_weddingRow:row||null});
    };
    for(const inv of invites){
      if(inv.tipo==='familia_libre'){
        if(!out.some(g=>g.invitacion_id===inv.id))addPending(inv.familia||inv.titulo_portada,inv,null,true);
      }else{
        for(const name of (inv.invitados||[]))addPending(name,inv,byName(name,inv.id)[0]);
      }
    }
    for(const row of weddingRows){
      const inv=invById.get(row.invitacion_id);
      if(inv?.tipo==='familia_libre')continue; // one family unit until actual members are known
      addPending(row.nombre,inv,row);
    }
    return out;
  }
  const attendanceFilters={families:{},guests:{}};
  function attendanceSideTitle(side){return side==='novio'?'Invitados del novio':side==='novia'?'Invitados de la novia':'Sin lado asignado';}
  function attendanceState(g){return g.asistencia==='Sí asistiré'?'si':g.asistencia==='No podré asistir'?'no':'pending';}
  function attendanceCounts(rows){
    const result={si:0,no:0,pending:0,familyNo:0,familyPending:0};
    for(const g of rows){const state=attendanceState(g);if(g._familyUnit&&state==='no')result.familyNo++;else if(g._familyUnit&&state==='pending')result.familyPending++;else result[state]++;}
    return result;
  }
  function makeAttendanceSide(side,rows,kind,rerender){
    const section=document.createElement('section');section.className='attendance-side-panel';
    const h=document.createElement('h3');h.textContent=attendanceSideTitle(side);section.append(h);
    const counts=attendanceCounts(rows);
    const summary=document.createElement('div');summary.className='attendance-side-metrics';
    const current=kind==='guests'?'si':(attendanceFilters[kind][side]||'all');
    if(kind==='guests')section.classList.add('confirmed-attendance-panel');
    for(const [key,label,value] of [['si','Sí asisten',counts.si],['no','No asisten',counts.no],['pending','Sin respuesta',counts.pending]]){
      const button=document.createElement('button');button.type='button';button.className='attendance-side-metric'+(current===key?' selected':'');button.setAttribute('aria-pressed',String(current===key));
      const count=document.createElement('strong');count.textContent=value;
      const text=document.createElement('span');text.textContent=label;button.append(count,text);
      const extra=key==='no'?counts.familyNo:key==='pending'?counts.familyPending:0;
      if(extra){const note=document.createElement('small');note.textContent='+ '+extra+' familia(s)';button.append(note);}
      if(kind==='guests'){button.disabled=true;button.classList.add('metric-'+key);button.removeAttribute('aria-pressed');}else button.onclick=()=>{attendanceFilters[kind][side]=current===key?'all':key;rerender();};summary.append(button);
    }
    section.append(summary);
    const toolbar=document.createElement('div');toolbar.className='attendance-side-toolbar';
    const all=document.createElement('button');all.type='button';all.className='mini-button compact-button';all.textContent='Ver todos';all.setAttribute('aria-pressed',String(current==='all'));all.onclick=()=>{attendanceFilters[kind][side]='all';rerender();};
    const text=document.createElement('span');text.textContent='Personas identificadas; las familias sin número conocido se cuentan aparte.';if(kind==='guests'){const title=document.createElement('strong');title.textContent='✓ Asistencia confirmada';text.textContent=counts.si+' personas confirmadas · Las familias sin número conocido se cuentan aparte.';toolbar.append(title,text);}else toolbar.append(all,text);section.append(toolbar);
    return {section,visible:current==='all'?rows:rows.filter(g=>attendanceState(g)===current)};
  }


  async function removeGuestEverywhere(g,button){
    const inv=allInvites.find(i=>i.id===g.invitacion_id);
    if(g.invitacion_id&&!inv){alert('Actualiza los datos antes de quitar.');return;}
    const row=g._weddingRow||weddingListRows.find(r=>r.id===g._manualListId);
    let scope,target;
    if(g._familyUnit&&inv?.tipo==='familia_libre'){scope='invite_family';target=inv.id;}
    else if(row){scope='list';target=row.id;}
    else if(!g._pending){scope='guest';target=g.id;}
    else if(inv){scope='invite_member';target=inv.id;}
    else {alert('No se encontró el registro. Actualiza los datos.');return;}
    const normalized=normalizeWeddingName(g.nombre);
    const removesLink=inv&&(scope==='invite_family'||(inv.tipo==='individual_acompanante'&&normalized===normalizeWeddingName(inv.invitados?.[0]))||(inv.tipo==='lista_cerrada'&&(inv.invitados||[]).every(n=>normalizeWeddingName(n)===normalized)));
    const duplicate=scope==='list'&&inv?weddingListRows.some(r=>r.id!==target&&r.invitacion_id===inv.id&&normalizeWeddingName(r.nombre)===normalized):scope==='guest'&&inv?allGuests.some(r=>!r._manualListId&&r.id!==target&&r.invitacion_id===inv.id&&normalizeWeddingName(r.nombre)===normalized):false;
    const description=duplicate?'¿Quitar este registro duplicado de '+g.nombre+'? Se conservará el otro registro vinculado.':'¿Quitar definitivamente a '+g.nombre+' de todos lados? Se eliminará su registro de la lista de novios, asistencia y confirmaciones vinculadas. '+(removesLink?'También se eliminará su enlace de invitación y los integrantes dependientes, si existen.':'Los demás invitados y sus enlaces se conservarán.')+' Esta acción no se puede deshacer.';
    if(!confirm(description))return;
    button.disabled=true;
    try{
      const result=await client.rpc('admin_quitar_invitado',{p_scope:scope,p_target:target,p_nombre:g.nombre,p_invitacion_id:inv?.id||null,p_version:inv?.updated_at||null});
      if(result.error)throw result.error;
      await loadAdminData();
    }catch(error){console.error(error);alert(error.message||'No se pudo quitar el invitado.');button.disabled=false;}
  }

  function patchAttendanceDeletionRenderers() {
    const css=document.createElement('style');
    css.textContent=`
      .attendance-side-panel{margin:20px 0;padding:18px;border:1px solid var(--admin-line,#ddd);border-radius:16px;background:var(--admin-surface,#fff);min-width:0}
      .attendance-side-panel>h3{margin:0 0 12px;font-size:19px;color:var(--admin-gold-dark,#69543c)}
      .attendance-side-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px}
      .attendance-side-metric{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px;border:1px solid var(--admin-line,#ddd);border-radius:12px;background:transparent;color:inherit;text-align:left;cursor:pointer;min-width:0}
      .attendance-side-metric strong{font-size:25px;line-height:1}.attendance-side-metric span{font-size:12px;font-weight:650}.attendance-side-metric small{font-size:11px}
      .attendance-side-metric.selected{border-color:var(--admin-olive,#797b5a);box-shadow:inset 0 0 0 1px var(--admin-olive,#797b5a)}
      .attendance-side-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;font-size:12px;color:#70685e}
      .attendance-row-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.attendance-row-actions .mini-button{width:auto!important;margin:0!important;min-width:0!important}.attendance-row-actions button:disabled{opacity:.45;cursor:not-allowed}
      .attendance-side-panel .family-card{margin:10px 0}.attendance-side-panel .admin-table-wrap{overflow-x:auto}
      @media(max-width:480px){.attendance-side-panel{padding:10px}.attendance-side-metric{padding:9px 6px}.attendance-side-metric strong{font-size:20px}}
      #attendanceGuestSides .confirmed-attendance-panel{background:#fffcf7;border:1px solid #e8dece;padding:22px;border-radius:20px;box-shadow:0 5px 20px #55452b09}
      #attendanceGuestSides .confirmed-attendance-panel>h3{font-size:23px;border-bottom:1px solid #eee4d5;padding-bottom:14px;margin-bottom:16px}
      #attendanceGuestSides .attendance-side-metrics{gap:12px;margin-bottom:16px}
      #attendanceGuestSides .attendance-side-metric{padding:16px;border-radius:14px;cursor:default;opacity:1;box-shadow:none}
      #attendanceGuestSides .metric-si{background:#eaf1e3;color:#3c5739;border-color:#cbdac1}
      #attendanceGuestSides .metric-no{background:#faeeeb;color:#925448;border-color:#eed5ce}
      #attendanceGuestSides .metric-pending{background:#fbf2dc;color:#876823;border-color:#ead9af}
      #attendanceGuestSides .attendance-side-toolbar{justify-content:space-between;padding:8px 0;color:#70685e}
      #attendanceGuestSides .attendance-side-toolbar strong{color:#486042;font-size:14px}
      #attendanceGuestSides .admin-table td{padding:12px 10px;vertical-align:middle}
      #attendanceGuestSides .admin-table th{padding:12px 10px}
      #attendanceGuestSides .admin-table tbody tr:nth-child(even){background:#f8f5ee}
      #attendanceGuestSides .confirmed-status{display:inline-block;background:#eaf1e3;color:#3c5739;border-radius:20px;padding:5px 9px;font-size:12px;white-space:nowrap}
      #attendanceGuestSides .attendance-row-actions .mini-button{font-size:12px;padding:6px 9px;min-height:0;line-height:1.25}
      @media(max-width:600px){#attendanceGuestSides .confirmed-attendance-panel{padding:12px}#attendanceGuestSides .attendance-side-metrics{gap:6px}#attendanceGuestSides .attendance-side-metric{padding:10px 6px}#attendanceGuestSides .admin-table td{padding:9px}}
      #familyList .confirmation-directory{background:#fffcf7;border:1px solid #e8dece;border-radius:18px;padding:20px}
      #familyList .attendance-side-metric:nth-child(1){background:#eaf1e3;color:#3c5739}
      #familyList .attendance-side-metric:nth-child(2){background:#faeeeb;color:#925448}
      #familyList .attendance-side-metric:nth-child(3){background:#fbf2dc;color:#876823}
      #familyList .confirmation-table{width:100%;border-collapse:separate;border-spacing:0;table-layout:auto}
      #familyList .confirmation-table th,#familyList .confirmation-table td{padding:10px 12px;vertical-align:middle}
      #familyList .confirmation-family-row td{background:#f1ede3;border-top:1px solid #e5dac8}
      .confirmation-family-bar{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .confirmation-family-bar strong{color:#795b2f;font-size:15px}
      .confirmation-family-meta{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;align-items:center}
      .confirmation-state{display:inline-block;border-radius:20px;padding:4px 9px;font-size:12px;font-weight:600}
      .confirmation-state.state-si{background:#eaf1e3;color:#3c5739}
      .confirmation-state.state-no{background:#faeeeb;color:#925448}
      .confirmation-state.state-pending{background:#fbf2dc;color:#876823}
      .confirmation-menu{position:relative;width:max-content;max-width:100%}
      .confirmation-menu summary{cursor:pointer;list-style:none;border:1px solid #d6c5a5;border-radius:8px;padding:7px 10px;background:#fffdf8;color:#795b2f;font-size:12px;white-space:nowrap}
      .confirmation-menu summary::-webkit-details-marker{display:none}
      .confirmation-menu summary::after{content:' ▾'}
      .confirmation-menu-items{position:absolute;right:0;top:calc(100% + 4px);z-index:20;min-width:210px;display:grid;gap:5px;background:#fffdf8;border:1px solid #ded2be;border-radius:10px;padding:7px;box-shadow:0 8px 22px #40341f22}
      .confirmation-menu-items button{width:100%!important;margin:0!important;text-align:left;font-size:12px;padding:8px}
      #familyList .confirmation-person-row td:first-child{padding-left:22px}
      @media(max-width:680px){#familyList .confirmation-directory{padding:10px}#familyList .confirmation-table,#familyList .confirmation-table tbody{display:block}#familyList .confirmation-table thead{display:none}#familyList .confirmation-family-row,#familyList .confirmation-family-row td{display:block;width:100%}#familyList .confirmation-person-row{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #eee4d5;padding:8px 0}#familyList .confirmation-person-row td{display:block;padding:5px 8px!important;min-width:0;overflow-wrap:anywhere}#familyList .confirmation-person-row td:first-child{font-weight:600}#familyList .confirmation-family-bar{align-items:flex-start}}
    `;document.head.append(css);
    const td=(tr,label,value)=>{
      const cell=document.createElement('td');cell.dataset.label=label;
      cell.append(value instanceof Node?value:document.createTextNode(String(value||'-')));tr.append(cell);
    };
    const directory=()=>buildAttendanceDirectory(allGuests,allInvites,weddingListRows);
    function editPending(g){
      const inv=allInvites.find(i=>i.id===g.invitacion_id);
      if(inv){openAttendanceEditor(inv);return;}
      const row=g._weddingRow;
      if(row){
        const choice=document.createElement('dialog');choice.style.cssText='padding:20px;border:1px solid #ddd;border-radius:14px;max-width:90vw';
        const title=document.createElement('h3');title.textContent='Confirmar asistencia de '+row.nombre;choice.append(title);
        for(const [value,label] of [['si','Sí asistiré'],['no','No asistiré']]){
          const b=document.createElement('button');b.type='button';b.className='mini-button';b.textContent=label;
          b.onclick=async()=>{const result=await client.from('lista_novios').update({asistencia_estado:value,updated_at:new Date().toISOString()}).eq('id',row.id).is('invitacion_id',null).select('id').single();if(result.error){alert('No se pudo guardar. Actualiza los datos.');return;}choice.close();await loadAdminData();};choice.append(b);
        }
        const cancel=document.createElement('button');cancel.type='button';cancel.className='mini-button';cancel.textContent='Cancelar';cancel.onclick=()=>choice.close();choice.append(cancel);
        choice.addEventListener('close',()=>choice.remove(),{once:true});document.body.append(choice);choice.showModal();
      }
    }
    function rowAction(g){
      const actions=document.createElement('div');actions.className='attendance-row-actions';
      if(g._pending){
        if(g.invitacion_id||g._weddingRow){const b=document.createElement('button');b.type='button';b.className='mini-button compact-button';b.textContent='Confirmar';b.onclick=()=>editPending(g);actions.append(b);}
      }
      const clear=deleteAttendanceButton('Eliminar',b=>removeAttendance(g,false,b));
      clear.title='Eliminar únicamente la confirmación, conservando al invitado';
      if(g._pending){clear.disabled=true;clear.title='Todavía no existe una confirmación que eliminar';}
      actions.append(clear);
      const remove=deleteAttendanceButton('Quitar de todos lados',b=>removeGuestEverywhere(g,b));
      remove.title='Quitar permanentemente al invitado y sus registros vinculados';
      actions.append(remove);return actions;
    }
    function groupKey(g){return g.invitacion_id?'invite:'+g.invitacion_id:g._pending?'pending:'+g.id:confirmationGroupKey(g);}
    function confirmationMenu(buttons){
      const details=document.createElement('details');details.className='confirmation-menu';
      const trigger=document.createElement('summary');trigger.textContent='Acciones';details.append(trigger);
      const menu=document.createElement('div');menu.className='confirmation-menu-items';
      for(const button of buttons){button.addEventListener('click',()=>{details.open=false;});menu.append(button);}
      details.append(menu);
      details.addEventListener('toggle',()=>{if(details.open)document.querySelectorAll('.confirmation-menu[open]').forEach(other=>{if(other!==details)other.open=false;});});
      details.addEventListener('keydown',event=>{if(event.key==='Escape'){details.open=false;trigger.focus();}});
      return details;
    }
    function renderSideGroups(container,side,rows){
      const {section,visible}=makeAttendanceSide(side,rows,'families',renderFamilies);
      section.classList.add('confirmation-directory');
      const groups=new Map();
      for(const guest of rows){const key=groupKey(guest);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(guest);}
      const visibleSet=new Set(visible);
      const table=document.createElement('table');table.className='mini-table confirmation-table';
      const head=document.createElement('thead'),heading=document.createElement('tr');
      for(const label of ['Persona','Estado','Contacto','Acciones']){const th=document.createElement('th');th.scope='col';th.textContent=label;heading.append(th);}head.append(heading);table.append(head);
      const body=document.createElement('tbody');
      for(const guests of groups.values()){
        const shown=guests.filter(g=>visibleSet.has(g));if(!shown.length)continue;
        const first=guests[0],counts=attendanceCounts(guests);
        const group=document.createElement('tr');group.className='confirmation-family-row';
        const cell=document.createElement('td');cell.colSpan=4;
        const bar=document.createElement('div');bar.className='confirmation-family-bar';
        const info=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('div');meta.className='confirmation-family-meta';
        name.textContent=normalizeRow(first).familia;info.append(name,meta);
        for(const [key,label,value] of [['si','confirmados',counts.si],['no','no asisten',counts.no],['pending','pendientes',counts.pending]]){
          const chip=document.createElement('span');chip.className='confirmation-state state-'+key;chip.textContent=value+' '+label;meta.append(chip);
        }
        if(counts.familyNo||counts.familyPending){const note=document.createElement('small');note.textContent=[counts.familyNo?'Familia no asiste':'',counts.familyPending?'Familia sin respuesta':''].filter(Boolean).join(' · ');meta.append(note);}
        bar.append(info);
        const response=guests.find(g=>!g._pending),buttons=[];
        if(response)buttons.push(deleteAttendanceButton('Eliminar confirmación familiar',b=>removeAttendance(response,true,b)));
        else if(guests.length>1&&first.invitacion_id){const button=document.createElement('button');button.type='button';button.className='mini-button';button.textContent='Confirmar invitación';button.onclick=()=>editPending(first);buttons.push(button);}
        if(buttons.length)bar.append(confirmationMenu(buttons));
        cell.append(bar);group.append(cell);body.append(group);
        for(const g of shown){const r=normalizeRow(g),row=document.createElement('tr');row.className='confirmation-person-row';
          td(row,'Persona',r.asistente+(g._familyUnit?' (familia)':''));
          const state=attendanceState(g),status=document.createElement('span');status.className='confirmation-state state-'+state;status.textContent=state==='si'?'✓ Sí asistiré':state==='no'?'× No asistiré':'· Por confirmar';td(row,'Estado',status);
          td(row,'Contacto',r.contacto||'Sin contacto');td(row,'Acciones',confirmationMenu(Array.from(rowAction(g).children)));body.append(row);
        }
      }
      table.append(body);
      if(visible.length)section.append(table);else{const p=document.createElement('p');p.className='empty-text';p.textContent='No hay registros en esta categoría.';section.append(p);}
      container.append(section);
    }
    renderFamilies=function(){
      const container=document.getElementById('familyList');container.replaceChildren();
      const data=directory();
      for(const side of ['novio','novia','sin_lado']){const rows=data.filter(g=>g._side===side);if(side==='sin_lado'&&!rows.length)continue;renderSideGroups(container,side,rows);}
    };
    const original=document.getElementById('guestTable')?.closest('.admin-table-wrap');
    const guestContainer=document.createElement('div');guestContainer.id='attendanceGuestSides';
    if(original){original.hidden=true;original.after(guestContainer);}
    renderGuests=function(){
      guestContainer.replaceChildren();const data=directory();
      for(const side of ['novio','novia','sin_lado']){
        const rows=data.filter(g=>g._side===side);if(side==='sin_lado'&&!rows.length)continue;
        const {section,visible}=makeAttendanceSide(side,rows,'guests',renderGuests);
        const wrap=document.createElement('div');wrap.className='admin-table-wrap';const table=document.createElement('table');table.className='admin-table';
        const head=document.createElement('thead'),tr=document.createElement('tr');
        for(const label of ['Familia','Asistente','Estado','Contacto','Mensaje','WhatsApp','Acciones']){const th=document.createElement('th');th.textContent=label;tr.append(th);}head.append(tr);table.append(head);
        const body=document.createElement('tbody');
        for(const g of [...visible].sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||''),'es'))){const r=normalizeRow(g),tr=document.createElement('tr');
          td(tr,'Familia',r.familia);td(tr,'Asistente',r.asistente+(g._familyUnit?' (familia)':''));const status=document.createElement('span');status.className='confirmed-status';status.textContent='✓ Confirmado';td(tr,'Estado',status);td(tr,'Contacto',r.contacto||'Sin contacto');td(tr,'Mensaje',r.mensaje||'-');
          td(tr,'WhatsApp',makeWhatsapp(r.contacto,r.asistente)||'-');td(tr,'Acciones',rowAction(g));body.append(tr);}
        if(!visible.length){const row=document.createElement('tr'),cell=document.createElement('td');cell.colSpan=7;cell.textContent='Aún no hay asistentes confirmados en este grupo.';row.append(cell);body.append(row);}
        table.append(body);wrap.append(table);section.append(wrap);guestContainer.append(section);
      }
    };
  }

  function patchRenderers() {
    renderInvites = function () {
      const container = document.getElementById('personalInvitesList');
      container.innerHTML = '';
      refreshInvitationSideView();
      if (!activeInvitationSide) return;
      let rows = allInvites.filter(i => i.lado === activeInvitationSide);
      if (['lista_cerrada','familia_libre','individual_acompanante'].includes(activeFilter)) rows = rows.filter(i => i.tipo === activeFilter);
      if (activeFilter === 'pending') rows = rows.filter(i => !i.respondida_at);
      if (activeFilter === 'answered') rows = rows.filter(i => !!i.respondida_at);
      if (!rows.length) { container.innerHTML = "<p class='empty-text'>No hay invitaciones en esta categoría.</p>"; return; }

      rows.forEach(invite => {
        const card = document.createElement('article');
        card.className = 'personal-invite-card' + (invite.activa ? '' : ' is-inactive');
        const top = document.createElement('div'); top.className = 'invite-card-top';
        const info = document.createElement('div');
        const h3 = document.createElement('h3'); h3.textContent = invite.titulo_portada || invite.familia || formatNames(invite.invitados || []); info.appendChild(h3);
        const badge = document.createElement('span'); badge.className = 'type-badge ' + invite.tipo; badge.textContent = typeLabels[invite.tipo] || invite.tipo; info.appendChild(badge);
        top.appendChild(info);
        const state = document.createElement('span'); state.className = 'response-badge ' + (invite.respondida_at ? 'answered' : 'pending'); state.textContent = invite.respondida_at ? 'Respondida' : allGuests.some(g=>g.invitacion_id===invite.id) ? 'Respuesta parcial' : 'Sin respuesta'; top.appendChild(state);
        card.appendChild(top);

        const detail = document.createElement('p'); detail.className = 'small-muted';
        if (invite.tipo === 'familia_libre') detail.textContent = 'Familia: ' + (invite.familia || '');
        else if (invite.tipo === 'individual_acompanante') detail.textContent = 'Invitado: ' + ((invite.invitados || [])[0] || '') + ' · permite 1 acompañante';
        else detail.textContent = 'Invitados: ' + formatNames(invite.invitados || []);
        card.appendChild(detail);

        const meta = document.createElement('p'); meta.className = 'invite-meta'; meta.textContent = (invite.aperturas || 0) + ' apertura(s) · ' + (invite.activa ? 'Activa' : 'Desactivada'); card.appendChild(meta);
        const input = document.createElement('input'); input.readOnly = true; input.value = invitationUrl(invite.token); card.appendChild(input);
        const actions = document.createElement('div'); actions.className = 'invite-card-actions';
        addDeadlineSettings(card, invite);
        const attendanceEdit=document.createElement('button');attendanceEdit.type='button';attendanceEdit.className='mini-button compact-button';attendanceEdit.textContent='Editar asistencia';attendanceEdit.onclick=()=>openAttendanceEditor(invite);actions.appendChild(attendanceEdit);
        const copy = document.createElement('button'); copy.className='mini-button compact-button'; copy.textContent='Copiar link'; copy.onclick=()=>shareInvitation('copy',input.value,h3.textContent,null,copy); actions.appendChild(copy);
        const whatsapp = document.createElement('button'); whatsapp.className='mini-button compact-button'; whatsapp.textContent='WhatsApp'; whatsapp.onclick=()=>shareInvitation('whatsapp',input.value,h3.textContent); actions.appendChild(whatsapp);
        const share = document.createElement('button'); share.className='mini-button compact-button'; share.textContent='Compartir'; share.onclick=()=>shareInvitation('native',input.value,h3.textContent); actions.appendChild(share);
        const email = document.createElement('button'); email.className='mini-button compact-button'; email.textContent='Correo'; email.onclick=()=>shareInvitation('email',input.value,h3.textContent); actions.appendChild(email);
        const edit = document.createElement('button'); edit.className='mini-button compact-button'; edit.textContent='Editar portada'; edit.onclick=async()=>{ const value=prompt('Texto de portada:',invite.titulo_portada||''); if(value===null||!value.trim()) return; await client.from('invitaciones_personalizadas').update({titulo_portada:value.trim(),updated_at:new Date().toISOString()}).eq('id',invite.id); await loadAdminData(); }; actions.appendChild(edit);
        const toggle = document.createElement('button'); toggle.className='mini-button compact-button'; toggle.textContent=invite.activa?'Desactivar':'Reactivar'; toggle.onclick=async()=>{
          toggle.disabled = true;
          const result = await client.from('invitaciones_personalizadas')
            .update({activa:!invite.activa,updated_at:new Date().toISOString()})
            .eq('id',invite.id);
          if (result.error) { console.error(result.error); alert('No se pudo actualizar el estado de la invitación.'); toggle.disabled = false; return; }
          await loadAdminData();
        }; actions.appendChild(toggle);
        if (!invite.activa) {
          const remove = document.createElement('button');
          remove.className = 'mini-button compact-button invite-delete-button';
          remove.type = 'button';
          remove.textContent = 'Eliminar';
          remove.title = 'Eliminar definitivamente esta invitación desactivada';
          remove.addEventListener('click', () => deleteInactiveInvitation(invite, remove));
          actions.appendChild(remove);
        }
        const changeSide = document.createElement('button');
        changeSide.className = 'mini-button compact-button';
        changeSide.type = 'button';
        changeSide.textContent = invite.lado === 'novio' ? 'Mover a la novia' : 'Mover al novio';
        changeSide.addEventListener('click', () => assignInvitationSide(invite, invite.lado === 'novio' ? 'novia' : 'novio'));
        actions.appendChild(changeSide);
        card.appendChild(actions); container.appendChild(card);
      });
    };

    renderDashboard = function (visits) {
      const normalized = allGuests.map(normalizeRow);
      const yes = normalized.filter(r => r.estado === 'Sí asistiré').length;
      const no = normalized.filter(r => r.estado === 'No podré asistir').length;
      const families = new Set(normalized.map(r => r.grupo));
      const answered = allInvites.filter(i => i.respondida_at).length;
      const total = allInvites.length;
      const rate = total ? Math.round(answered / total * 100) : 0;
      document.getElementById('visitasCount').textContent = visits || 0;
      document.getElementById('linksCount').textContent = total;
      document.getElementById('respondidasCount').textContent = answered;
      document.getElementById('asistentesCount').textContent = yes;
      document.getElementById('noAsistenCount').textContent = no;
      document.getElementById('familiasCount').textContent = families.size;
      document.getElementById('responseRateLabel').textContent = rate + '%';
      document.getElementById('responseRateBar').style.width = rate + '%';
      document.getElementById('closedLinksCount').textContent = allInvites.filter(i => i.tipo === 'lista_cerrada').length;
      document.getElementById('openLinksCount').textContent = allInvites.filter(i => i.tipo === 'familia_libre').length;
      const companion = document.getElementById('companionLinksCount');
      if (companion) companion.textContent = allInvites.filter(i => i.tipo === 'individual_acompanante').length;

      const recent = document.getElementById('recentInvites'); recent.innerHTML = '';
      allInvites.slice(0,5).forEach(i => {
        const row = document.createElement('div'); row.className = 'recent-item';
        const left = document.createElement('div');
        const title = document.createElement('strong'); title.textContent = i.titulo_portada || i.familia || 'Invitación';
        const type = document.createElement('span'); type.textContent = typeLabels[i.tipo] || i.tipo;
        left.append(title,type);
        const state = document.createElement('b'); state.textContent = i.respondida_at ? 'Respondida' : 'Pendiente';
        row.append(left,state); recent.appendChild(row);
      });
      if (!allInvites.length) recent.innerHTML = "<p class='empty-text'>Sin invitaciones creadas.</p>";
    };
  }


  // Lista interna de invitados por novio/novia -----------------------------
  let weddingListRows = [];
  const weddingSelectedIds = { novio: new Set(), novia: new Set() };
  const weddingDeleteBusy = { novio: false, novia: false };
  let pendingShareConfirmation = null;

  style.textContent += `
    .wedding-list-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
    .wedding-list-summary .metric-card strong{margin-bottom:3px}
    .wedding-list-columns{display:grid;grid-template-columns:1fr;gap:18px;align-items:start}
    .wedding-list-card{min-width:0;background:var(--admin-surface);border:1px solid var(--admin-line);border-radius:20px;padding:20px;box-shadow:var(--admin-shadow)}
    .wedding-list-card h3{margin:0;color:var(--admin-gold-dark);font-size:20px}
    .wedding-list-card .wedding-list-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:0}
    .wedding-list-head-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}
    .wedding-list-toggle{border:1px solid rgba(143,105,40,.3);background:var(--admin-surface-2);color:var(--admin-gold-dark);border-radius:12px;padding:9px 14px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
    .wedding-list-toggle:hover{border-color:var(--admin-olive);background:#f1f3eb}
    .wedding-list-toggle:focus-visible{outline:3px solid rgba(111,122,88,.26);outline-offset:2px}
    .wedding-list-content{margin-top:18px}
    .wedding-list-content[hidden]{display:none!important}
    .wedding-list-subcount{margin:4px 0 0;color:var(--admin-muted);font-size:12px;line-height:1.5}
    .wedding-side-count{display:inline-grid;place-items:center;min-width:42px;height:34px;padding:0 10px;border-radius:999px;background:var(--admin-surface-2);border:1px solid var(--admin-line);font-weight:800;color:var(--admin-gold-dark)}
    .wedding-list-card textarea{min-height:105px}
    .wedding-list-scroll{width:100%;overflow-x:auto;overscroll-behavior-x:contain;padding-bottom:3px}
    .wedding-list-items{display:grid;gap:7px;margin-top:18px;min-width:1420px}
    .wedding-list-table-head,.wedding-person-row{display:grid;grid-template-columns:28px 36px minmax(230px,1fr) 145px 185px 185px 185px 310px;align-items:center;gap:10px}
    .wedding-list-table-head{padding:0 11px 7px;color:var(--admin-muted);font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.045em}
    .wedding-person-row{min-width:0;padding:10px 11px;border:1px solid rgba(143,105,40,.12);background:var(--admin-surface-2);border-radius:13px}
    .wedding-person-row.is-no{background:#fbefed;border-color:rgba(151,82,72,.2)}
    .wedding-person-row.is-yes{background:#f2f5ed;border-color:rgba(111,122,88,.24)}
    .wedding-person-number{color:var(--admin-muted);font-size:12px;text-align:center}
    .wedding-person-name{display:block!important;min-width:0!important;width:auto!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;overflow-wrap:normal!important;word-break:normal!important;font-weight:650}
    .wedding-person-phone{display:block;color:var(--admin-muted);font-size:12px;margin-top:3px;overflow-wrap:anywhere}
    .wedding-person-phone.is-saved{color:var(--admin-olive);font-weight:650}
    .wedding-phone-edit-link{display:block!important;width:max-content!important;margin:3px 0 5px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;color:var(--admin-gold-dark)!important;text-decoration:underline;text-underline-offset:2px;font-size:12px!important;cursor:pointer}
    .wedding-edit-overlay{position:fixed;inset:0;z-index:9999;background:rgba(32,29,25,.56);display:grid;place-items:center;padding:16px}
    .wedding-edit-dialog{width:min(100%,470px);max-height:calc(100dvh - 32px);overflow-y:auto;box-sizing:border-box;background:#fffaf4;border:1px solid rgba(143,105,40,.2);border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.28);padding:24px}
    .wedding-edit-dialog h3{margin:0 0 8px;color:var(--admin-gold-dark);font-size:21px}
    .wedding-edit-dialog p{font-size:13px;line-height:1.5;color:var(--admin-muted);margin:0 0 14px}
    .wedding-edit-dialog label{display:block;margin:12px 0 5px;color:var(--admin-gold-dark);font-weight:700;font-size:13px}
    .wedding-edit-dialog input,.wedding-edit-dialog textarea{width:100%;box-sizing:border-box}
    .wedding-edit-dialog textarea{min-height:165px;resize:vertical;line-height:1.5}
    .wedding-edit-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:17px}
    .wedding-edit-actions button{width:auto!important;margin:0!important;padding:10px 15px!important}
    .wedding-edit-status{margin-top:10px!important;color:#975043!important}
    .wedding-pick-list{max-height:240px;overflow:auto;border:1px solid rgba(143,105,40,.2);border-radius:12px;background:#fff;margin:8px 0;padding:5px 8px}
    .wedding-pick-row{display:flex!important;flex-direction:row!important;align-items:center!important;gap:9px;margin:0!important;padding:9px 6px;border-bottom:1px solid #f1ece3;cursor:pointer;color:var(--admin-text)!important}
    .wedding-pick-row:last-child{border-bottom:0}
    .wedding-pick-row input{width:17px!important;height:17px!important;flex:0 0 17px;accent-color:var(--admin-olive)}
    .wedding-pick-row span{font-size:13px}
    .wedding-list-create-group{display:inline-block!important;width:auto!important;margin:10px 0 0!important;background:var(--admin-gold-dark)!important}
    .wedding-list-bulk-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px;padding:12px;border:1px solid var(--admin-line);border-radius:13px;background:var(--admin-surface-2)}
    .wedding-select-all{display:inline-flex!important;align-items:center!important;gap:8px;margin:0!important;color:var(--admin-text)!important;font-size:13px;font-weight:700;cursor:pointer}
    .dashboard-main .wedding-select-all input[type="checkbox"],.dashboard-main .wedding-person-selection input[type="checkbox"]{appearance:auto!important;width:18px!important;height:18px!important;min-width:18px!important;max-width:18px!important;padding:0!important;margin:0!important;border:0!important;box-shadow:none!important;accent-color:var(--admin-olive);cursor:pointer}
    .wedding-selection-count{color:var(--admin-muted);font-size:12px;font-weight:600;margin-right:auto}
    .wedding-list-bulk-toolbar .mini-button{width:auto!important;min-width:0!important;margin:0!important;padding:8px 11px!important;font-size:12px!important}
    .wedding-list-bulk-toolbar button:disabled{opacity:.48!important;cursor:not-allowed!important}
    .wedding-person-selection{display:grid;place-items:center;min-width:0}
    .wedding-person-row.is-selected{outline:2px solid rgba(111,122,88,.38);outline-offset:0}
    .wedding-list-bulk-toolbar .wedding-delete-button{font-weight:750!important}
    .wedding-edit-dialog .wedding-field-row{margin:8px 0}
    @media(max-width:540px){.wedding-edit-dialog{padding:17px}.wedding-edit-actions button{flex:1 1 120px}}
    .wedding-link-state{display:inline-flex;align-items:center;width:max-content;max-width:100%;margin-top:5px;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.02em;background:#eee9df;color:#746650}
    .wedding-link-state.is-ready{background:#f7ecd2;color:#836319}
    .wedding-link-state.is-sent{background:#e3eee0;color:#53694c}
    .wedding-link-state.is-missing{background:#f2e2df;color:#84564e}
    .wedding-next-send{display:block;margin-top:5px;color:var(--admin-muted);font-size:11px;white-space:normal;line-height:1.35}
    .wedding-attendance-select{height:36px!important;padding:6px 9px!important;font-size:12px!important}
    .wedding-send-cell{display:grid;grid-template-columns:auto minmax(0,1fr);gap:7px;align-items:center;min-width:0}
    .wedding-send-check{display:flex!important;align-items:center;gap:5px;margin:0!important;cursor:pointer;white-space:nowrap;color:var(--admin-muted);font-size:11px}
    .dashboard-main .wedding-send-check input[type="checkbox"]{appearance:auto!important;width:17px!important;min-width:17px!important;max-width:17px!important;height:17px!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;accent-color:var(--admin-olive)}
    .dashboard-main .wedding-send-date{height:36px!important;min-width:118px!important;padding:6px 8px!important;font-size:11px!important}
    .wedding-person-actions{display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;min-width:0}
    .wedding-person-actions .mini-button{margin:0!important;width:auto!important;min-width:0!important;padding:7px 9px!important;font-size:12px!important;white-space:nowrap}
    .wedding-delete-button{border-color:rgba(151,82,72,.35)!important;color:#8b4d45!important;background:#fff7f6!important}
    .wedding-create-link{border-color:rgba(124,102,54,.35)!important;background:#fffaf0!important;color:#735d2b!important}
    .wedding-list-empty{padding:20px 8px;color:var(--admin-muted);text-align:center}
    .share-confirm-overlay{position:fixed;inset:0;z-index:9999;background:rgba(31,29,25,.46);display:grid;place-items:center;padding:18px}
    .share-confirm-card{width:min(430px,100%);background:#fff;border-radius:20px;padding:22px;box-shadow:0 24px 70px rgba(0,0,0,.24);border:1px solid rgba(143,105,40,.16)}
    .share-confirm-card h3{margin:0 0 8px;color:var(--admin-gold-dark);font-size:22px}
    .share-confirm-card p{margin:0 0 18px;color:var(--admin-muted);line-height:1.5}
    .share-confirm-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
    .generated-share-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    @media(max-width:700px){
      .wedding-list-summary{grid-template-columns:1fr 1fr}
      .wedding-list-summary .wedding-total-card{grid-column:1/-1}
      .wedding-list-card{padding:16px}
    }
  `;


  // Presentación únicamente para ventanas reducidas; desktop conserva la tabla completa.
  style.textContent += `
    .wedding-send-stage-label{display:none}
    @media(max-width:1100px){
      .wedding-list-summary{
        grid-template-columns:repeat(3,minmax(0,1fr));
        gap:10px;
        margin-bottom:14px;
      }
      .wedding-list-summary .metric-card{padding:14px;border-radius:16px}
      .wedding-list-summary .metric-card strong{font-size:30px}
      .wedding-list-columns{gap:12px}
      .wedding-list-card{
        padding:17px;
        border-radius:18px;
        box-shadow:0 4px 18px rgba(40,49,38,.045);
      }
      .wedding-list-card h3{font-family:inherit;font-size:19px;font-weight:760;letter-spacing:-.02em}
      .wedding-list-subcount{font-size:12px;line-height:1.55;margin-top:5px}
      .wedding-list-head-actions{gap:8px}
      .wedding-list-toggle{
        min-height:37px;
        padding:7px 11px;
        font:700 12px/1.25 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .wedding-side-count{min-width:38px;height:32px;font-size:13px}
      .wedding-list-content{margin-top:14px}
      .wedding-list-card textarea{min-height:95px}
      .wedding-list-scroll{width:100%;max-width:100%;overflow:visible;padding:0}
      .wedding-list-items{min-width:0;gap:10px;margin-top:12px}
      .wedding-list-table-head{display:none}
      .wedding-person-row{
        display:grid;
        position:relative;
        grid-template-columns:repeat(3,minmax(0,1fr));
        grid-template-areas:"identity identity attendance" "send1 send2 send3" "actions actions actions";
        align-items:start;
        gap:11px;
        min-width:0;
        width:100%;
        padding:14px 13px 13px 36px;
        background:#fffdf9;
        border:1px solid rgba(92,110,82,.13);
        border-radius:16px;
        box-shadow:0 3px 14px rgba(40,49,38,.045);
      }
      .wedding-person-selection{position:absolute;top:44px;left:11px}
      .wedding-person-number{
        position:absolute;
        top:18px;
        left:12px;
        font-size:11px;
        font-weight:750;
        color:#998b74;
      }
      .wedding-person-identity{grid-area:identity;min-width:0}
      .wedding-person-name{
        white-space:normal!important;
        overflow:visible!important;
        text-overflow:clip!important;
        overflow-wrap:anywhere!important;
        font-size:15px;
        line-height:1.35;
      }
      .wedding-person-phone{font-size:12px}
      .wedding-person-identity .wedding-next-send{font-size:11px}
      .dashboard-main .wedding-attendance-select{
        grid-area:attendance;
        width:100%;
        height:38px!important;
        padding:6px 9px!important;
        font-size:13px!important;
      }
      .wedding-send-cell{
        display:grid;
        grid-template-columns:minmax(0,1fr);
        align-items:stretch;
        min-width:0;
        gap:7px;
        padding:10px;
        border:1px solid rgba(143,105,40,.12);
        border-radius:12px;
        background:#faf7f1;
      }
      .wedding-send-cell.is-stage-1{grid-area:send1}
      .wedding-send-cell.is-stage-2{grid-area:send2}
      .wedding-send-cell.is-stage-3{grid-area:send3}
      .wedding-send-stage-label{
        display:block;
        min-width:0;
        color:#75644c;
        font:750 11px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .wedding-send-check{font-size:12px;min-height:22px}
      .dashboard-main .wedding-send-date{
        width:100%!important;
        min-width:0!important;
        max-width:100%!important;
        height:36px!important;
        padding:6px!important;
        font-size:12px!important;
      }
      .wedding-person-actions{
        grid-area:actions;
        justify-content:flex-start;
        align-items:center;
        padding-top:10px;
        border-top:1px solid rgba(143,105,40,.12);
      }
      .wedding-person-actions .mini-button{
        padding:8px 10px!important;
        border-radius:10px;
        font:650 12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif!important;
      }
      .wedding-list-create-group{max-width:100%}
      .wedding-edit-dialog,.share-confirm-card{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
      .wedding-edit-dialog h3,.share-confirm-card h3{font-family:inherit}
    }
    @media(max-width:760px){
      .wedding-list-summary{grid-template-columns:repeat(2,minmax(0,1fr))}
      .wedding-list-summary .wedding-total-card{grid-column:1/-1}
      .wedding-list-summary .metric-card{padding:13px}
      .wedding-list-summary .metric-card strong{font-size:28px}
      .wedding-list-card{padding:14px}
      .wedding-person-row{gap:8px}
      .wedding-person-actions{gap:7px}
      .wedding-person-actions .mini-button{white-space:normal}
      .wedding-edit-overlay,.share-confirm-overlay{padding:10px}
      .wedding-edit-dialog,.share-confirm-card{max-height:calc(100dvh - 20px);overflow-y:auto;padding:19px;border-radius:17px}
    }
    @media(max-width:610px){
      .wedding-list-head{gap:8px}
      .wedding-list-card h3{font-size:17px}
      .wedding-list-head-actions{flex:0 0 auto}
      .wedding-list-toggle{padding:7px 9px}
      .wedding-person-row{
        grid-template-columns:minmax(0,1fr);
        grid-template-areas:"identity" "attendance" "send1" "send2" "send3" "actions";
        padding:14px 13px 12px 34px;
      }
      .dashboard-main .wedding-attendance-select{margin:2px 0;max-width:100%}
      .wedding-send-cell{
        grid-template-columns:minmax(0,1fr) minmax(0,1fr);
        grid-template-rows:auto auto;
        align-items:center;
        gap:8px 10px;
        padding:10px 11px;
      }
      .wedding-send-stage-label{grid-column:1/-1}
      .wedding-send-check{min-width:0}
      .wedding-person-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      .wedding-person-actions .mini-button{width:100%!important;min-width:0!important}
      .wedding-list-create-group{width:100%!important;max-width:100%;margin-top:10px!important}
    }
    @media(max-width:390px){
      .wedding-side-count{min-width:32px;padding:0 7px}
      .wedding-list-toggle{font-size:11px}
      .wedding-person-row{padding-left:30px}
      .wedding-person-number{left:9px}
      .wedding-person-selection{left:7px}
      .wedding-send-cell{grid-template-columns:minmax(0,1fr)}
      .wedding-send-check,.wedding-send-date{grid-column:1}
    }
  `;

  function normalizeWeddingName(value) {
    return String(value || '').trim().toLocaleLowerCase('es-CL');
  }

  function weddingInviteFor(row) {
    return allInvites.find(invite => invite.id === row.invitacion_id) || null;
  }

  function invitationDisplayTitle(invite) {
    if (!invite) return 'Invitación';
    return invite.titulo_portada || invite.familia || formatNames(invite.invitados || []) || 'Invitación';
  }

  function shareStageInfo(row) {
    const stages = [
      { stage: 1, field: 'envio_1_enviado', label: 'Invitación inicial' },
      { stage: 2, field: 'envio_2_enviado', label: 'Recordatorio de confirmación' },
      { stage: 3, field: 'envio_3_enviado', label: 'Itinerario' }
    ];
    return stages.find(item => !row[item.field]) || null;
  }


  function normalizeWeddingWhatsApp(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    // Aceptamos +56 9 1234 5678, 56912345678, 9 1234 5678,
    // o un teléfono internacional completo con +.
    if (!/^[+()\d\s.-]+$/.test(raw)) return null;
    let digits = raw.replace(/[^\d]/g, '');
    if (raw.startsWith('00')) digits = digits.slice(2);
    if (!raw.startsWith('+') && !raw.startsWith('00') && /^9\d{8}$/.test(digits)) {
      digits = '56' + digits;
    }
    if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
    return digits;
  }

  function weddingWhatsAppText(row, url, title) {
    const stage = shareStageInfo(row)?.stage || 1;
    const salutation = 'Hola ' + (row.nombre || '') + ',';
    const intro = stage === 2
      ? 'te compartimos un recordatorio para confirmar tu asistencia a nuestra boda.'
      : stage === 3
        ? 'te compartimos nuevamente los detalles e itinerario de nuestra boda.'
        : 'queremos compartir contigo nuestra invitación de boda.';
    return salutation + '\n\n' + intro + '\n\n' +
      (title || 'Carolina & Esthefano') + '\n\n' + url;
  }

  function weddingDialog(titleText, explanation) {
    const overlay = document.createElement('div');
    overlay.className = 'wedding-edit-overlay';
    const dialog = document.createElement('div');
    dialog.className = 'wedding-edit-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', titleText);
    const title = document.createElement('h3');
    title.textContent = titleText;
    const help = document.createElement('p');
    help.textContent = explanation;
    const body = document.createElement('div');
    const status = document.createElement('p');
    status.className = 'wedding-edit-status';
    status.setAttribute('role', 'status');
    const actions = document.createElement('div');
    actions.className = 'wedding-edit-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'mini-button compact-button';
    cancel.textContent = 'Cancelar';
    const submit = document.createElement('button');
    submit.type = 'button'; submit.className = 'green-button';
    dialog.append(title, help, body, status, actions);
    actions.append(cancel, submit);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    return { overlay, dialog, body, status, cancel, submit };
  }

  function weddingField(labelText, type, value, placeholder) {
    const wrapper = document.createElement('div');
    const label = document.createElement('label');
    const field = document.createElement(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') field.type = type;
    field.value = value || '';
    if (placeholder) field.placeholder = placeholder;
    const id = 'wedding-field-' + crypto.randomUUID();
    field.id = id; label.htmlFor = id;
    label.textContent = labelText;
    wrapper.append(label, field);
    return { wrapper, field };
  }

  function editWeddingGuest(row) {
    const modal = weddingDialog('Editar invitado', 'Edita el nombre y el WhatsApp de esta persona. El número quedará guardado en la lista y se usará al compartir su invitación.');
    const name = weddingField('Nombre', 'text', row.nombre, 'Nombre y apellido');
    const phone = weddingField('WhatsApp (opcional)', 'tel', row.whatsapp ? '+' + row.whatsapp : '', '+56 9 1234 5678');
    phone.field.autocomplete = 'tel';
    modal.body.append(name.wrapper, phone.wrapper);
    modal.submit.textContent = 'Guardar cambios';
    function close() { modal.overlay.remove(); }
    modal.cancel.onclick = close;
    modal.submit.onclick = async () => {
      const cleanedName = name.field.value.trim();
      const cleanedPhone = normalizeWeddingWhatsApp(phone.field.value);
      if (!cleanedName) { modal.status.textContent = 'Debes escribir el nombre del invitado.'; return; }
      if (cleanedPhone === null) { modal.status.textContent = 'Escribe un número válido. Para Chile, por ejemplo: +56 9 1234 5678.'; return; }
      modal.submit.disabled = true; modal.cancel.disabled = true;
      modal.status.textContent = 'Guardando...';
      const saved = await editWeddingName(row, cleanedName, cleanedPhone);
      if (saved) close();
      else {
        modal.status.textContent = 'No fue posible guardar los cambios.';
        modal.submit.disabled = false; modal.cancel.disabled = false;
      }
    };
    name.field.focus();
  }

  function composeWeddingWhatsApp(row, url, title) {
    return new Promise(resolve => {
      const modal = weddingDialog('Preparar WhatsApp para ' + row.nombre,
        'Revisa el destinatario y personaliza el mensaje. La invitación se incluirá siempre al final. WhatsApp se abrirá con el texto preparado; deberás pulsar Enviar allí.');
      const phone = weddingField('Número del destinatario', 'tel',
        row.whatsapp ? '+' + row.whatsapp : '', '+56 9 1234 5678');
      const message = weddingField('Mensaje de WhatsApp', 'textarea',
        weddingWhatsAppText(row, url, title));
      phone.field.autocomplete = 'tel';
      modal.body.append(phone.wrapper, message.wrapper);
      modal.submit.textContent = 'Abrir WhatsApp';
      function close(result) { modal.overlay.remove(); resolve(result); }
      modal.cancel.onclick = () => close(null);
      modal.submit.onclick = async () => {
        const digits = normalizeWeddingWhatsApp(phone.field.value);
        if (!digits) {
          modal.status.textContent = 'Ingresa un WhatsApp válido con código de país. Ejemplo: +56 9 1234 5678.';
          phone.field.focus(); return;
        }
        let draft = message.field.value.trim();
        if (!draft) { modal.status.textContent = 'Escribe un mensaje para el invitado.'; message.field.focus(); return; }
        // El enlace debe estar en el mensaje incluso si se eliminó al editar.
        if (!draft.includes(url)) draft += '\n\n' + url;
        // Reservar una pestaña dentro del clic real evita el bloqueo de ventanas
        // cuando el usuario deba autorizar después el inicio del temporizador.
        const popup = window.open('', '_blank');
        if (popup) popup.opener = null;
        modal.submit.disabled = true; modal.cancel.disabled = true;
        if (digits !== (row.whatsapp || '')) {
          const result = await client.from('lista_novios')
            .update({ whatsapp: digits, updated_at: new Date().toISOString() })
            .eq('id', row.id).select('id');
          if (result.error || result.data?.length !== 1) {
            if (popup) popup.close();
            modal.status.textContent = 'No se pudo guardar el WhatsApp. No se abrió el envío.';
            modal.submit.disabled = false; modal.cancel.disabled = false;
            return;
          }
          row.whatsapp = digits;
          renderWeddingLists();
        }
        close({ phone: digits, message: draft, popup });
      };
      message.field.focus();
    });
  }

  function buildShareMessage(title, url) {
    return 'Hola, te compartimos nuestra invitación de boda.\n\n' + (title || 'Carolina & Esthefano') + '\n' + url;
  }

  async function markWeddingStageSent(row, stage) {
    const field = 'envio_' + stage + '_enviado';
    const patch = { updated_at: new Date().toISOString() };
    patch[field] = true;
    if (stage === 1) patch.invitacion_enviada = true;

    const result = await client.from('lista_novios').update(patch).eq('id', row.id);
    if (result.error) {
      console.error(result.error);
      alert('No se pudo actualizar el estado de envío.');
      return false;
    }

    row[field] = true;
    if (stage === 1) row.invitacion_enviada = true;
    renderWeddingLists();
    return true;
  }

  function closeShareConfirmation() {
    document.getElementById('shareConfirmOverlay')?.remove();
  }

  function showShareConfirmation(row, stage) {
    if (!row || !stage || document.getElementById('shareConfirmOverlay')) return;
    pendingShareConfirmation = null;

    const stageInfo = [
      null,
      'invitación inicial',
      'recordatorio de confirmación',
      'itinerario'
    ][stage] || 'link';

    const overlay = document.createElement('div');
    overlay.className = 'share-confirm-overlay';
    overlay.id = 'shareConfirmOverlay';

    const card = document.createElement('div');
    card.className = 'share-confirm-card';
    const title = document.createElement('h3');
    title.textContent = '¿Fue compartido el link?';
    const text = document.createElement('p');
    text.textContent = 'Confirma si se envió ' + stageInfo + ' a ' + (row.nombre || 'este invitado') + '. Solo al elegir Sí se marcará como enviado.';

    const actions = document.createElement('div');
    actions.className = 'share-confirm-actions';

    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'mini-button compact-button';
    no.textContent = 'No';
    no.addEventListener('click', closeShareConfirmation);

    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'green-button';
    yes.textContent = 'Sí, fue compartido';
    yes.addEventListener('click', async function () {
      yes.disabled = true;
      no.disabled = true;
      const ok = await markWeddingStageSent(row, stage);
      if (ok) closeShareConfirmation();
      else { yes.disabled = false; no.disabled = false; }
    });

    actions.append(no, yes);
    card.append(title, text, actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
  }

  function armShareConfirmation(row, stage) {
    if (!row || !stage) return;
    pendingShareConfirmation = {
      rowId: row.id,
      stage,
      readyAt: Date.now() + 650
    };
  }

  function maybeConfirmReturnedShare() {
    const pending = pendingShareConfirmation;
    if (!pending || Date.now() < pending.readyAt) return;
    const row = weddingListRows.find(item => item.id === pending.rowId);
    if (!row) {
      pendingShareConfirmation = null;
      return;
    }
    showShareConfirmation(row, pending.stage);
  }

  window.addEventListener('focus', function () {
    window.setTimeout(maybeConfirmReturnedShare, 250);
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) window.setTimeout(maybeConfirmReturnedShare, 250);
  });


  // Los plazos se almacenan en Supabase, nunca en el navegador.
  style.textContent += `
    .invite-deadline-box{margin:12px 0;padding:13px;border-radius:13px;background:#f7f3eb;border:1px solid rgba(143,105,40,.18)}
    .invite-deadline-box strong{display:block;font-size:13px;color:var(--admin-gold-dark)}
    .invite-deadline-box p{margin:5px 0 8px;font-size:12px;color:var(--admin-muted);line-height:1.5}
    .invite-deadline-settings{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
    .invite-deadline-settings label{font-size:12px;color:var(--admin-muted)}
    .invite-deadline-settings input{width:min(100%,290px)!important;min-width:210px!important;max-width:100%!important;height:39px!important}
    .invite-deadline-settings .mini-button{width:auto;margin:0}
    .deadline-modal-shade{position:fixed;inset:0;background:rgba(32,29,25,.58);z-index:9998;display:grid;place-items:center;padding:16px}
    .deadline-modal-card{width:min(100%,440px);background:#fffaf4;color:var(--admin-text);padding:24px;border-radius:20px;box-shadow:0 18px 55px rgba(0,0,0,.25)}
    .deadline-modal-card h3{color:var(--admin-gold-dark);margin:0 0 12px;font-size:21px}
    .deadline-modal-card p{font-size:14px;line-height:1.55}
    .deadline-modal-buttons{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
    .deadline-modal-buttons button{width:auto;margin:0!important;min-width:0!important;padding:10px 12px;font-size:13px}
    @media(max-width:600px){.deadline-modal-buttons button{flex:1 1 140px}}
  `;

  function formatDeadlineCL(value) {
    if (!value) return '';
    return new Intl.DateTimeFormat('es-CL', {
      timeZone: 'America/Santiago', dateStyle: 'full', timeStyle: 'short'
    }).format(new Date(value));
  }

  function findInviteByUrl(url) {
    try {
      const token = new URL(url).searchParams.get('inv');
      return allInvites.find(invite => invite.token === token) || null;
    } catch (_) { return null; }
  }


  // Conversión estricta del selector a America/Santiago, independiente de la zona
  // horaria configurada en el dispositivo del administrador.
  function chileDeadlineInputFromIso(value) {
    if (!value || !Number.isFinite(new Date(value).getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Santiago',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(value));
    const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return fields.year + '-' + fields.month + '-' + fields.day +
      'T' + fields.hour + ':' + fields.minute;
  }

  function chileDeadlineToIso(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text || '');
    if (!match) return null;
    const [, year, month, day, hour, minute] = match.map(Number);
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
    const wallUtc = Date.UTC(year, month - 1, day, hour, minute);
    // Chile continental utiliza UTC-3 o UTC-4. Verificar candidatos evita
    // convertir erróneamente horas inexistentes por cambios de horario.
    const candidates = [-3, -4].map(offset => new Date(wallUtc - offset * 3600000))
      .filter(date => chileDeadlineInputFromIso(date) === text);
    if (!candidates.length) return null;
    candidates.sort((a, b) => a.getTime() - b.getTime());
    return candidates[0].toISOString();
  }
  window.chileDeadlineToIso = chileDeadlineToIso;
  window.chileDeadlineInputFromIso = chileDeadlineInputFromIso;

  async function saveInviteDeadline(invite, textValue, button) {
    const deadline = chileDeadlineToIso(textValue);
    if (!deadline || Date.parse(deadline) <= Date.now() + 60000) {
      alert('Selecciona una fecha y hora futura en horario de Chile.');
      return;
    }
    if (invite.plazo_inicio_at) {
      alert('El plazo ya comenzó y su fecha límite no se puede modificar.');
      return;
    }
    button.disabled = true;
    const result = await client.from('invitaciones_personalizadas')
      .update({ plazo_fecha_limite_at: deadline, updated_at: new Date().toISOString() })
      .eq('id', invite.id).is('plazo_inicio_at', null).select('id');
    if (result.error || result.data?.length !== 1) {
      console.error(result.error);
      alert('No se pudo guardar la fecha límite. Actualiza los datos e inténtalo de nuevo.');
      button.disabled = false;
      await loadAdminData();
      return;
    }
    invite.plazo_fecha_limite_at = deadline;
    await loadAdminData();
  }

  function addDeadlineSettings(card, invite) {
    const panel = document.createElement('div');
    panel.className = 'invite-deadline-box';
    const heading = document.createElement('strong');
    heading.textContent = 'Fecha límite para responder';
    const info = document.createElement('p');
    const limit = invite.plazo_fin_at || invite.plazo_fecha_limite_at;
    if (invite.plazo_inicio_at) {
      const expired = new Date(limit).getTime() <= Date.now();
      info.textContent = (expired ? 'Plazo vencido. ' : 'Conteo iniciado. ') +
        'Hasta el ' + formatDeadlineCL(limit) + '.';
      panel.append(heading, info);
    } else {
      info.textContent = limit
        ? (Date.parse(limit) <= Date.now() ? 'Fecha vencida. Debes establecer otra. ' : 'Inicio de envío sin registrar. ') +
          'Fecha límite: ' + formatDeadlineCL(limit) + '.'
        : 'Sin fecha límite. Establécela antes de compartir la invitación.';
      panel.append(heading, info);
      const controls = document.createElement('div');
      controls.className = 'invite-deadline-settings';
      const label = document.createElement('label');
      label.textContent = 'Fecha y hora (Chile):';
      const input = document.createElement('input');
      input.type = 'datetime-local';
      input.step = '60';
      input.value = chileDeadlineInputFromIso(invite.plazo_fecha_limite_at || '');
      input.setAttribute('aria-label', 'Fecha y hora límite de ' +
        (invite.titulo_portada || invite.familia || 'invitación'));
      const save = document.createElement('button');
      save.type = 'button'; save.className = 'mini-button compact-button';
      save.textContent = 'Guardar fecha límite';
      save.onclick = () => saveInviteDeadline(invite, input.value, save);
      controls.append(label, input, save);
      panel.appendChild(controls);
    }
    card.appendChild(panel);
  }

  async function askStartDeadline(invite, method, reservedPopup = null) {
    if (!invite || !invite.activa) {
      alert('No es posible compartir: la invitación no está disponible.');
      return false;
    }
    const limit = invite.plazo_fin_at || invite.plazo_fecha_limite_at;
    if (!limit) {
      alert('Debes establecer primero la fecha y hora límite de esta invitación.');
      return null;
    }
    if (Date.parse(limit) <= Date.now()) {
      alert('La fecha límite ya terminó. No es posible compartir esta invitación con plazo vencido.');
      return null;
    }
    if (invite.plazo_inicio_at) return { allowed: true, popup: reservedPopup };
    return new Promise(resolve => {
      const shade = document.createElement('div');
      shade.className = 'deadline-modal-shade';
      const card = document.createElement('div');
      card.className = 'deadline-modal-card';
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      const title = document.createElement('h3');
      title.textContent = '¿Iniciar plazo de confirmación?';
      const info = document.createElement('p');
      info.textContent = 'La confirmación termina el ' + formatDeadlineCL(limit) +
        ' (hora de Chile). Puedes registrar ahora el inicio del envío o compartir sin registrarlo. La fecha límite y la cuenta regresiva no cambian en ninguno de los dos casos.';
      const actions = document.createElement('div');
      actions.className = 'deadline-modal-buttons';
      function button(text, green) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = green ? 'green-button' : 'mini-button compact-button';
        el.textContent = text; return el;
      }
      const start = button('Sí, iniciar ahora', true);
      const without = button('Compartir sin iniciar', false);
      const cancel = button('Cancelar', false);
      function close(value) {
        if (!value && reservedPopup && !reservedPopup.closed) reservedPopup.close();
        shade.remove();
        resolve(value);
      }
      function reserveWhatsAppTab() {
        if (method !== 'whatsapp') return null;
        if (reservedPopup && !reservedPopup.closed) return reservedPopup;
        const popup = window.open('', '_blank');
        if (popup) popup.opener = null;
        return popup;
      }
      without.onclick = () => close({ allowed: true, popup: reserveWhatsAppTab() });
      cancel.onclick = () => close(null);
      start.onclick = async () => {
        const popup = reserveWhatsAppTab();
        start.disabled = true; without.disabled = true; cancel.disabled = true;
        start.textContent = 'Iniciando...';
        const result = await client.rpc('iniciar_plazo_invitacion', { p_invitacion_id: invite.id });
        if (result.error || !result.data?.plazo_fin_at) {
          console.error(result.error);
          if (popup) popup.close();
          alert('No se pudo iniciar el plazo. No se compartió el enlace.');
          start.disabled = false; without.disabled = false; cancel.disabled = false;
          start.textContent = 'Sí, iniciar ahora';
          return;
        }
        invite.plazo_inicio_at = result.data.plazo_inicio_at;
        invite.plazo_fin_at = result.data.plazo_fin_at;
        invite.plazo_fecha_limite_at = result.data.plazo_fecha_limite_at || limit;
        renderInvites();
        close({ allowed: true, popup });
      };
      actions.append(start, without, cancel);
      card.append(title, info, actions);
      shade.appendChild(card);
      document.body.appendChild(shade);
      start.focus();
    });
  }

  async function shareInvitation(method, url, title, row, clickedButton) {
    if (!url) return;
    const invite = findInviteByUrl(url);
    const whatsappDraft = method === 'whatsapp' && row
      ? await composeWeddingWhatsApp(row, url, title) : null;
    if (method === 'whatsapp' && row && !whatsappDraft) return;
    const permission = await askStartDeadline(invite, method, whatsappDraft?.popup || null);
    if (!permission?.allowed) {
      if (whatsappDraft?.popup && !whatsappDraft.popup.closed) whatsappDraft.popup.close();
      return;
    }
    if (method === 'copy') { await copyText(url, clickedButton); return; }
    const message = whatsappDraft?.message || buildShareMessage(title, url);
    const nextStage = row ? shareStageInfo(row) : null;

    if (method === 'whatsapp') {
      const phonePath = whatsappDraft?.phone || '';
      const destination = 'https://wa.me/' + phonePath + '?text=' + encodeURIComponent(message);
      const opened = permission.popup || window.open(destination, '_blank', 'noopener,noreferrer');
      if (permission.popup) permission.popup.location.replace(destination);
      if (!opened) {
        await copyText(message);
        alert('El navegador bloqueó WhatsApp. Se copió el mensaje con el enlace para enviarlo manualmente.');
      } else if (row && nextStage) {
        armShareConfirmation(row, nextStage.stage);
      }
      return;
    }

    if (method === 'email') {
      if (row && nextStage) armShareConfirmation(row, nextStage.stage);
      window.location.href = 'mailto:?subject=' + encodeURIComponent('Invitación de boda Carolina & Esthefano') + '&body=' + encodeURIComponent(message);
      return;
    }

    if (method === 'native') {
      if (navigator.share) {
        try {
          await navigator.share({
            title: title || 'Invitación de boda',
            text: 'Te compartimos nuestra invitación de boda.',
            url
          });
          if (row && nextStage) showShareConfirmation(row, nextStage.stage);
        } catch (error) {
          if (error?.name !== 'AbortError') {
            console.error(error);
            await copyText(url);
            alert('No fue posible abrir el menú de compartir. El enlace quedó copiado.');
          }
        }
        return;
      }
      await copyText(url);
      alert('Tu dispositivo no ofrece el menú de compartir. El link quedó copiado.');
    }
  }

  function setupGeneratedShareControls() {
    const box = document.getElementById('generatedInviteBox');
    if (!box || box.querySelector('.generated-share-actions')) return;

    const actions = document.createElement('div');
    actions.className = 'generated-share-actions';

    [
      ['WhatsApp', 'whatsapp'],
      ['Compartir', 'native'],
      ['Correo', 'email']
    ].forEach(([label, method]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mini-button compact-button';
      button.textContent = label;
      button.addEventListener('click', function () {
        shareInvitation(method, generatedInviteUrl.value, generatedInviteTitle.textContent);
      });
      actions.appendChild(button);
    });

    box.appendChild(actions);
    window.shareGeneratedInvite = (method, button) =>
      shareInvitation(method, generatedInviteUrl.value, generatedInviteTitle.textContent, null, button);
  }

  function setupWeddingLists() {
    const nav = document.querySelector('.sidebar-nav');
    const main = document.querySelector('.dashboard-main');
    if (!nav || !main || document.getElementById('weddingListsSection')) return;

    const navButton = document.createElement('button');
    navButton.className = 'nav-item';
    navButton.type = 'button';
    navButton.dataset.section = 'weddingListsSection';
    navButton.textContent = 'Lista de novios';
    nav.appendChild(navButton);

    const section = document.createElement('section');
    section.className = 'dashboard-section';
    section.id = 'weddingListsSection';
    section.innerHTML = `
      <div class="section-intro">
        <div>
          <h2>Lista de invitados por novios</h2>
          <p>Los nombres, links y estados de envío quedan sincronizados en un solo lugar.</p>
        </div>
      </div>

      <div class="wedding-list-summary">
        <article class="metric-card">
          <span>Novio</span>
          <strong id="groomListTotal">0</strong>
          <small>Personas en la lista del novio</small>
        </article>
        <article class="metric-card">
          <span>Novia</span>
          <strong id="brideListTotal">0</strong>
          <small>Personas en la lista de la novia</small>
        </article>
        <article class="metric-card wedding-total-card">
          <span>Total general</span>
          <strong id="weddingListGrandTotal">0</strong>
          <small>Total combinado de ambas listas</small>
        </article>
      </div>

      <div class="wedding-list-columns">
        <article class="wedding-list-card">
          <div class="wedding-list-head">
            <div>
              <h3>Lista del novio</h3>
              <p class="wedding-list-subcount" id="groomListSummary">0 links · 0 por enviar · 0 enviadas</p>
            </div>
            <div class="wedding-list-head-actions">
              <span class="wedding-side-count" id="groomInlineCount">0</span>
              <button class="wedding-list-toggle" type="button" id="toggleGroomList" aria-controls="groomListContent" aria-expanded="false" aria-label="Abrir lista del novio">Abrir lista ▾</button>
            </div>
          </div>
          <div class="wedding-list-content" id="groomListContent" hidden>
            <label for="groomNamesInput">Agregar invitados</label>
            <textarea id="groomNamesInput" rows="4" placeholder="Un nombre por línea&#10;Ej.: Juan Pérez&#10;María Soto"></textarea>
            <p class="form-help">Puedes pegar varios nombres a la vez. Después podrás editar cada nombre y crear o vincular su link.</p>
            <button class="green-button" type="button" id="addGroomNamesBtn">Agregar a lista del novio</button>
            <button class="green-button wedding-list-create-group" type="button" id="createGroomFromListBtn">Crear invitación desde la lista del novio</button>
            <p class="form-help">Selecciona una o varias personas. Si eliges varias, compartirán el mismo link y una confirmación conjunta; conviene enviarlo a un responsable del grupo. Cada WhatsApp seguirá asociado a su persona.</p>
            <p class="status" id="groomListStatus" role="status" aria-live="polite"></p>
            <div class="wedding-list-bulk-toolbar">
              <label class="wedding-select-all" for="groomSelectAll"><input type="checkbox" id="groomSelectAll" /><span>Seleccionar todos</span></label>
              <span class="wedding-selection-count" id="groomSelectedCount" aria-live="polite">0 seleccionados</span>
              <button class="mini-button compact-button wedding-delete-button" type="button" id="groomDeleteSelected" disabled>Eliminar seleccionados</button>
              <button class="mini-button compact-button wedding-delete-button" type="button" id="groomDeleteAll">Eliminar todos</button>
            </div>
            <div class="wedding-list-scroll"><div class="wedding-list-items" id="groomListItems"></div></div>
          </div>
        </article>

        <article class="wedding-list-card">
          <div class="wedding-list-head">
            <div>
              <h3>Lista de la novia</h3>
              <p class="wedding-list-subcount" id="brideListSummary">0 links · 0 por enviar · 0 enviadas</p>
            </div>
            <div class="wedding-list-head-actions">
              <span class="wedding-side-count" id="brideInlineCount">0</span>
              <button class="wedding-list-toggle" type="button" id="toggleBrideList" aria-controls="brideListContent" aria-expanded="false" aria-label="Abrir lista de la novia">Abrir lista ▾</button>
            </div>
          </div>
          <div class="wedding-list-content" id="brideListContent" hidden>
            <label for="brideNamesInput">Agregar invitados</label>
            <textarea id="brideNamesInput" rows="4" placeholder="Un nombre por línea&#10;Ej.: Ana González&#10;Pedro Muñoz"></textarea>
            <p class="form-help">Puedes pegar varios nombres a la vez. Después podrás editar cada nombre y crear o vincular su link.</p>
            <button class="green-button" type="button" id="addBrideNamesBtn">Agregar a lista de la novia</button>
            <button class="green-button wedding-list-create-group" type="button" id="createBrideFromListBtn">Crear invitación desde la lista de la novia</button>
            <p class="form-help">Selecciona una o varias personas. Si eliges varias, compartirán el mismo link y una confirmación conjunta; conviene enviarlo a un responsable del grupo. Cada WhatsApp seguirá asociado a su persona.</p>
            <p class="status" id="brideListStatus" role="status" aria-live="polite"></p>
            <div class="wedding-list-bulk-toolbar">
              <label class="wedding-select-all" for="brideSelectAll"><input type="checkbox" id="brideSelectAll" /><span>Seleccionar todos</span></label>
              <span class="wedding-selection-count" id="brideSelectedCount" aria-live="polite">0 seleccionados</span>
              <button class="mini-button compact-button wedding-delete-button" type="button" id="brideDeleteSelected" disabled>Eliminar seleccionados</button>
              <button class="mini-button compact-button wedding-delete-button" type="button" id="brideDeleteAll">Eliminar todos</button>
            </div>
            <div class="wedding-list-scroll"><div class="wedding-list-items" id="brideListItems"></div></div>
          </div>
        </article>
      </div>
    `;
    main.appendChild(section);

    navButton.addEventListener('click', function () {
      setSection('weddingListsSection');
      document.getElementById('sectionTitle').textContent = 'Lista de novios';
      loadWeddingLists();
    });

    // Cada lista empieza cerrada y puede abrirse/cerrarse por separado.
    [
      ['toggleGroomList', 'groomListContent', 'del novio'],
      ['toggleBrideList', 'brideListContent', 'de la novia']
    ].forEach(([buttonId, contentId, description]) => {
      const button = document.getElementById(buttonId);
      const content = document.getElementById(contentId);
      button.addEventListener('click', () => {
        const expanded = content.hidden;
        content.hidden = !expanded;
        button.setAttribute('aria-expanded', String(expanded));
        button.setAttribute('aria-label', (expanded ? 'Cerrar lista ' : 'Abrir lista ') + description);
        button.textContent = expanded ? 'Cerrar lista ▴' : 'Abrir lista ▾';
      });
    });

    document.getElementById('addGroomNamesBtn').addEventListener('click', function () {
      addWeddingNames('novio');
    });
    document.getElementById('addBrideNamesBtn').addEventListener('click', function () {
      addWeddingNames('novia');
    });
    document.getElementById('createGroomFromListBtn').addEventListener('click', () => createInvitationFromList('novio'));
    document.getElementById('createBrideFromListBtn').addEventListener('click', () => createInvitationFromList('novia'));

    for (const [side, prefix] of [['novio', 'groom'], ['novia', 'bride']]) {
      document.getElementById(prefix + 'SelectAll').addEventListener('change', function () {
        const selected = weddingSelectedIds[side];
        selected.clear();
        if (this.checked) {
          weddingListRows.filter(row => row.lado === side).forEach(row => selected.add(row.id));
        }
        // Evita reconstruir la lista y perder la posición horizontal al seleccionar todos.
        document.querySelectorAll('#' + prefix + 'ListItems .wedding-person-selection input').forEach(check => {
          check.checked = this.checked;
          check.closest('.wedding-person-row').classList.toggle('is-selected', this.checked);
        });
        updateWeddingSelectionControls(side);
      });
      document.getElementById(prefix + 'DeleteSelected').addEventListener('click', () => {
        deleteWeddingRows(side, [...weddingSelectedIds[side]]);
      });
      document.getElementById(prefix + 'DeleteAll').addEventListener('click', () => {
        deleteWeddingRows(side, weddingListRows.filter(row => row.lado === side).map(row => row.id));
      });
    }
  }

  function updateWeddingSelectionControls(side) {
    const prefix = side === 'novio' ? 'groom' : 'bride';
    const rows = weddingListRows.filter(row => row.lado === side);
    const selectedCount = rows.filter(row => weddingSelectedIds[side].has(row.id)).length;
    const all = document.getElementById(prefix + 'SelectAll');
    if (!all) return;
    all.checked = rows.length > 0 && selectedCount === rows.length;
    all.indeterminate = selectedCount > 0 && selectedCount < rows.length;
    all.disabled = weddingDeleteBusy[side] || rows.length === 0;
    document.getElementById(prefix + 'SelectedCount').textContent =
      selectedCount + (selectedCount === 1 ? ' seleccionado' : ' seleccionados');
    document.getElementById(prefix + 'DeleteSelected').disabled = weddingDeleteBusy[side] || selectedCount === 0;
    document.getElementById(prefix + 'DeleteAll').disabled = weddingDeleteBusy[side] || rows.length === 0;
    document.querySelectorAll('#' + prefix + 'ListItems .wedding-person-selection input, #' +
      prefix + 'ListItems .wedding-delete-button').forEach(control => {
      control.disabled = weddingDeleteBusy[side];
    });
  }

  function sideElements(side) {
    const groom = side === 'novio';
    return {
      input: document.getElementById(groom ? 'groomNamesInput' : 'brideNamesInput'),
      status: document.getElementById(groom ? 'groomListStatus' : 'brideListStatus'),
      list: document.getElementById(groom ? 'groomListItems' : 'brideListItems')
    };
  }

  async function addWeddingNames(side) {
    const els = sideElements(side);
    if (!els.input || !els.status) return;

    const typed = els.input.value
      .split(/\n+/)
      .map(name => name.trim())
      .filter(Boolean);

    const uniqueTyped = Array.from(new Map(typed.map(name => [name.toLocaleLowerCase('es-CL'), name])).values());
    const existing = new Set(
      weddingListRows
        .filter(row => row.lado === side)
        .map(row => normalizeWeddingName(row.nombre))
    );
    const names = uniqueTyped.filter(name => !existing.has(normalizeWeddingName(name)));

    if (!names.length) {
      els.status.textContent = typed.length ? 'Los nombres ingresados ya están en esta lista.' : 'Agrega al menos un nombre.';
      return;
    }

    els.status.textContent = 'Guardando...';
    const result = await client
      .from('lista_novios')
      .insert(names.map(nombre => ({
        lado: side,
        nombre,
        asistencia_estado: 'por_confirmar'
      })));

    if (result.error) {
      console.error(result.error);
      els.status.textContent = 'No se pudieron guardar los nombres.';
      return;
    }

    els.input.value = '';
    els.status.textContent = names.length === 1 ? 'Invitado agregado.' : names.length + ' invitados agregados.';
    await loadWeddingLists();
  }


  function createInvitationFromList(side) {
    if (!['novio', 'novia'].includes(side)) return;
    const candidates = weddingListRows
      .filter(row => row.lado === side && !row.invitacion_id)
      .sort((a,b) => String(a.nombre).localeCompare(String(b.nombre), 'es-CL'));
    if (!candidates.length) {
      alert('No hay personas sin invitación en esta lista. Primero agrega invitados o revisa sus links existentes.');
      return;
    }
    const modal = weddingDialog('Crear invitación desde la lista ' + (side === 'novio' ? 'del novio' : 'de la novia'),
      'Las personas seleccionadas compartirán un mismo link y una única confirmación para el grupo. Se conservará el WhatsApp de cada persona.');
    const picker = document.createElement('div');
    picker.className = 'wedding-pick-list';
    const choices = [];
    for (const person of candidates) {
      const label = document.createElement('label');
      label.className = 'wedding-pick-row';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = person.id;
      const name = document.createElement('span');
      name.textContent = person.nombre + (person.whatsapp ? ' · +' + person.whatsapp : ' · sin WhatsApp');
      label.append(check, name);
      picker.appendChild(label);
      choices.push({ person, check });
    }
    const count = document.createElement('p');
    count.textContent = '0 seleccionados';
    const title = weddingField('Texto de portada', 'text', '', 'Invitación para...');
    const date = weddingField('Fecha y hora límite (Chile)', 'datetime-local',
      chileDeadlineInputFromIso(new Date(Date.now() + 7 * 86400000).toISOString()));
    date.field.step = '60';
    const selectAll = document.createElement('button');
    selectAll.type = 'button'; selectAll.className = 'mini-button compact-button';
    selectAll.textContent = 'Seleccionar todos los disponibles';
    function selected() { return choices.filter(item => item.check.checked).map(item => item.person); }
    function refreshCount() {
      const people = selected();
      count.textContent = people.length + (people.length === 1 ? ' seleccionado' : ' seleccionados');
      if (!title.field.dataset.edited) {
        title.field.value = people.length > 3
          ? 'Invitación para ' + people[0].nombre + ' y ' + (people.length - 1) + ' invitados más'
          : people.length ? 'Invitación para ' + formatNames(people.map(p => p.nombre)) : '';
      }
    }
    choices.forEach(x => x.check.addEventListener('change', refreshCount));
    title.field.addEventListener('input', () => { title.field.dataset.edited = '1'; });
    selectAll.onclick = () => {
      const allChecked = choices.every(c => c.check.checked);
      choices.forEach(x => { x.check.checked = !allChecked; });
      selectAll.textContent = allChecked ? 'Seleccionar todos los disponibles' : 'Quitar selección';
      refreshCount();
    };
    modal.body.append(selectAll, picker, count, title.wrapper, date.wrapper);
    modal.submit.textContent = 'Crear invitación y vincular';
    modal.cancel.onclick = () => modal.overlay.remove();
    modal.submit.onclick = async () => {
      const people = selected();
      if (!people.length || people.length > 100) {
        modal.status.textContent = 'Selecciona entre 1 y 100 personas.'; return;
      }
      const inviteTitle = title.field.value.trim();
      if (inviteTitle.length < 3) {
        modal.status.textContent = 'Escribe un título para la invitación.'; return;
      }
      const deadline = chileDeadlineToIso(date.field.value);
      if (!deadline || Date.parse(deadline) <= Date.now() + 60000) {
        modal.status.textContent = 'La fecha límite debe ser futura y válida en horario de Chile.'; return;
      }
      modal.cancel.disabled = true; modal.submit.disabled = true;
      modal.status.textContent = 'Creando invitación y vinculando nombres...';
      const result = await client.rpc('crear_invitacion_desde_lista', {
        p_lado: side, p_ids: people.map(x => x.id),
        p_titulo: inviteTitle, p_fecha_limite: deadline
      });
      if (result.error || !result.data) {
        console.error('No se pudo crear la invitación desde lista', result.error);
        modal.status.textContent = 'No se pudo crear. Revisa si alguno ya tiene un link vinculado.';
        modal.cancel.disabled = false; modal.submit.disabled = false;
        return;
      }
      modal.overlay.remove();
      await loadAdminData();
      alert('Invitación creada y vinculada para ' + people.length +
        (people.length === 1 ? ' persona. ' : ' personas. ') +
        'El mismo link quedará disponible en sus filas; para grupos es recomendable enviarlo a quien confirmará por todos.');
    };
    picker.scrollTop = 0;
  }

  async function createWeddingInvite(row) {
    if (row.invitacion_id) return;
    const initial = chileDeadlineInputFromIso(new Date(Date.now() + 7 * 86400000).toISOString());
    const answer = prompt('Fecha y hora límite para confirmar (Chile). Formato AAAA-MM-DDTHH:mm:', initial);
    if (answer === null) return;
    const plazo_fecha_limite_at = chileDeadlineToIso(answer.trim());
    if (!plazo_fecha_limite_at || Date.parse(plazo_fecha_limite_at) <= Date.now() + 60000) {
      alert('Debes indicar una fecha y hora futuras válidas en horario de Chile.');
      return;
    }

    const result = await client.from('invitaciones_personalizadas').insert([{
      tipo: 'lista_cerrada',
      titulo_portada: 'Invitación para ' + row.nombre,
      invitados: [row.nombre],
      familia: null,
      lado: row.lado,
      plazo_fecha_limite_at
    }]).select('*').single();

    if (result.error) {
      console.error(result.error);
      alert('No se pudo crear el link.');
      return;
    }

    const linked = await client
      .from('lista_novios')
      .update({ invitacion_id: result.data.id, updated_at: new Date().toISOString() })
      .eq('id', row.id);

    if (linked.error) {
      console.error(linked.error);
      await client.from('invitaciones_personalizadas').delete().eq('id', result.data.id);
      alert('El link se creó, pero no se pudo vincular. Se revirtió la creación.');
      return;
    }

    row.invitacion_id = result.data.id;
    allInvites.unshift(result.data);
    renderWeddingLists();
    renderInvites();
    alert('Link creado. El estado ahora es “Por enviar”.');
  }

  async function linkExistingWeddingInvite(row) {
    if (!allInvites.length) {
      alert('No hay links creados para vincular.');
      return;
    }

    const available = allInvites.filter(invite =>
      (!invite.lado || invite.lado === row.lado) &&
      ![...linkedInvitationSides(invite)].some(lado => lado !== row.lado)
    );
    if (!available.length) {
      alert('No hay invitaciones disponibles para este lado.');
      return;
    }
    const options = available.map((invite, index) =>
      (index + 1) + '. ' + invitationDisplayTitle(invite)
    ).join('\n');

    const answer = prompt('Escribe el número del link que quieres vincular con “' + row.nombre + '”:\n\n' + options);
    if (answer === null) return;
    const index = Number.parseInt(answer, 10) - 1;
    const invite = available[index];
    if (!invite) {
      alert('Selección no válida.');
      return;
    }

    if (!invite.lado) {
      const assigned = await client.from('invitaciones_personalizadas')
        .update({ lado: row.lado, updated_at: new Date().toISOString() })
        .eq('id', invite.id);
      if (assigned.error) {
        console.error(assigned.error);
        alert('No se pudo asignar la invitación al lado correspondiente.');
        return;
      }
      invite.lado = row.lado;
    }
    const result = await client
      .from('lista_novios')
      .update({ invitacion_id: invite.id, updated_at: new Date().toISOString() })
      .eq('id', row.id);

    if (result.error) {
      console.error(result.error);
      alert('No se pudo vincular el link.');
      return;
    }

    row.invitacion_id = invite.id;
    renderWeddingLists();
    renderInvites();
  }

  async function editWeddingName(row, name, whatsapp) {
    const oldName = row.nombre || '';
    const oldPhone = row.whatsapp || '';
    if (!name || whatsapp === null) return false;
    if (name === oldName && whatsapp === oldPhone) return true;

    const result = await client.from('lista_novios')
      .update({ nombre: name, whatsapp: whatsapp || null, updated_at: new Date().toISOString() })
      .eq('id', row.id).select('id');
    if (result.error || result.data?.length !== 1) {
      console.error('No se pudo editar al invitado', result.error);
      return false;
    }
    row.nombre = name;
    row.whatsapp = whatsapp || null;

    // Si cambia el nombre, conservar sincronizada la invitación ya vinculada.
    const invite = weddingInviteFor(row);
    if (invite && name !== oldName) {
      const oldKey = normalizeWeddingName(oldName);
      let replaced = false;
      const names = (invite.invitados || []).map(invitedName => {
        if (normalizeWeddingName(invitedName) === oldKey) {
          replaced = true;
          return name;
        }
        return invitedName;
      });
      const patch = { updated_at: new Date().toISOString() };
      if (replaced) patch.invitados = names;
      if (normalizeWeddingName(invite.familia) === oldKey) patch.familia = name;
      if ((replaced && names.length === 1) ||
        normalizeWeddingName(invite.titulo_portada) === normalizeWeddingName('Invitación para ' + oldName)) {
        patch.titulo_portada = 'Invitación para ' + name;
      }
      if (Object.keys(patch).length > 1) {
        const updated = await client.from('invitaciones_personalizadas')
          .update(patch).eq('id', invite.id);
        if (updated.error) {
          console.error(updated.error);
          alert('El invitado se guardó, pero no fue posible sincronizar el nombre de la invitación. Revísala antes de compartir.');
        } else {
          if (patch.invitados) invite.invitados = patch.invitados;
          if (patch.familia) invite.familia = patch.familia;
          if (patch.titulo_portada) invite.titulo_portada = patch.titulo_portada;
        }
      }
    }
    renderWeddingLists();
    renderInvites();
    return true;
  }

  async function deleteWeddingRows(side, requestedIds) {
    if (!['novio', 'novia'].includes(side) || weddingDeleteBusy[side]) return;
    const requested = new Set(requestedIds);
    const people = weddingListRows.filter(row => row.lado === side && requested.has(row.id));
    if (!people.length) return;

    const sideLabel = side === 'novio' ? 'del novio' : 'de la novia';
    const isAll = people.length === weddingListRows.filter(row => row.lado === side).length;
    const linked = people.filter(row => !!row.invitacion_id).length;
    const modal = weddingDialog(
      isAll ? '¿Eliminar toda la lista ' + sideLabel + '?' : '¿Eliminar ' + people.length + ' de la lista ' + sideLabel + '?',
      'Esta acción elimina ' + (people.length === 1 ? 'el registro seleccionado' : 'los registros seleccionados') +
      ' de la lista ' + sideLabel + ' y no se puede deshacer. ' +
      'Las invitaciones, enlaces y confirmaciones existentes se conservarán.'
    );
    if (people.length <= 5) {
      const names = document.createElement('p');
      names.className = 'wedding-delete-summary';
      names.textContent = people.map(row => row.nombre).join(' · ');
      modal.body.appendChild(names);
    }
    if (linked) {
      const note = document.createElement('p');
      note.textContent = linked + (linked === 1
        ? ' persona tiene un link asociado; ese link no se desactivará.'
        : ' personas tienen links asociados; esos links no se desactivarán.');
      modal.body.appendChild(note);
    }
    modal.submit.textContent = 'Eliminar ' + people.length + (people.length === 1 ? ' persona' : ' personas');
    modal.submit.className = 'mini-button compact-button wedding-delete-button wedding-confirm-delete';
    modal.cancel.onclick = () => modal.overlay.remove();
    modal.submit.onclick = async () => {
      if (weddingDeleteBusy[side]) return;
      weddingDeleteBusy[side] = true;
      modal.cancel.disabled = true;
      modal.submit.disabled = true;
      updateWeddingSelectionControls(side);
      let deleted = 0;
      let failure = null;
      const ids = people.map(row => row.id);
      try {
        // PostgREST aplica la eliminación de cada lote de forma atómica.
        // Limitar los IDs por solicitud evita URLs excesivas si la lista es extensa.
        for (let start = 0; start < ids.length; start += 100) {
          const batch = ids.slice(start, start + 100);
          const result = await client.from('lista_novios')
            .delete().eq('lado', side).in('id', batch).select('id');
          if (result.error) throw result.error;
          deleted += (result.data || []).length;
          if ((result.data || []).length !== batch.length) {
            throw new Error('Algunos registros ya no estaban disponibles. Se actualizó la lista.');
          }
        }
      } catch (error) {
        console.error('Error al eliminar invitados de la lista:', error);
        failure = error;
      } finally {
        weddingDeleteBusy[side] = false;
        for (const id of ids) weddingSelectedIds[side].delete(id);
        try {
          await loadAdminData();
        } catch (error) {
          console.error('No se pudo actualizar la lista tras la eliminación:', error);
          failure = failure || error;
        }
        modal.overlay.remove();
        const status = sideElements(side).status;
        if (status) {
          status.textContent = failure
            ? 'Se eliminaron ' + deleted + ' de ' + people.length + ' registros. Revisa la lista y vuelve a seleccionar los pendientes.'
            : 'Se eliminaron ' + deleted + (deleted === 1 ? ' persona de la lista ' : ' personas de la lista ') + sideLabel + '.';
        }
        updateWeddingSelectionControls(side);
      }
    };
  }

  function deleteWeddingName(row) {
    deleteWeddingRows(row.lado, [row.id]);
  }

  async function updateWeddingAttendance(row, value, select) {
    const previous=row.asistencia_estado||'por_confirmar';
    const invite=weddingInviteFor(row);
    if(invite){
      select.value=previous;
      openAttendanceEditor(invite,row,value);
      return;
    }
    select.disabled=true;
    const result=await client.from('lista_novios').update({asistencia_estado:value,updated_at:new Date().toISOString()}).eq('id',row.id).select('id').single();
    if(result.error){console.error(result.error);select.value=previous;select.disabled=false;alert('No se pudo actualizar la confirmación.');return;}
    await loadAdminData();
  }

  async function updateWeddingSend(row, stage, checked, checkbox) {
    if (!row.invitacion_id) {
      checkbox.checked = false;
      alert('Primero crea o vincula el link de invitación.');
      return;
    }

    checkbox.disabled = true;
    const field = 'envio_' + stage + '_enviado';
    const patch = { updated_at: new Date().toISOString() };
    patch[field] = checked;
    if (stage === 1) patch.invitacion_enviada = checked;

    const result = await client.from('lista_novios').update(patch).eq('id', row.id);
    if (result.error) {
      console.error(result.error);
      checkbox.checked = !checked;
      checkbox.disabled = false;
      alert('No se pudo actualizar el envío.');
      return;
    }

    row[field] = checked;
    if (stage === 1) row.invitacion_enviada = checked;
    renderWeddingLists();
  }

  async function updateWeddingSendDate(row, stage, value, input) {
    input.disabled = true;
    const field = 'fecha_envio_' + stage;
    const patch = { updated_at: new Date().toISOString() };
    patch[field] = value || null;

    const result = await client.from('lista_novios').update(patch).eq('id', row.id);
    if (result.error) {
      console.error(result.error);
      input.value = row[field] || '';
      input.disabled = false;
      alert('No se pudo guardar la fecha.');
      return;
    }

    row[field] = value || null;
    renderWeddingLists();
  }

  function formatWeddingDate(value) {
    if (!value) return '';
    const parts = String(value).split('-');
    if (parts.length !== 3) return value;
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }

  function weddingLinkState(row) {
    if (!row.invitacion_id && (row.envio_1_enviado || row.invitacion_enviada)) {
      return { text: 'Enviado · link sin vincular', className: 'is-missing' };
    }
    if (!row.invitacion_id) return { text: 'Sin link', className: 'is-missing' };
    if (row.envio_1_enviado || row.invitacion_enviada) return { text: 'Enviado', className: 'is-sent' };
    return { text: 'Por enviar', className: 'is-ready' };
  }

  function nextWeddingSend(row) {
    if (row.asistencia_estado === 'no') return 'No asistirá · eliminación manual disponible';
    if (!row.invitacion_id) {
      return (row.envio_1_enviado || row.invitacion_enviada)
        ? 'Vincula el link enviado para dejar el registro sincronizado'
        : 'Primero crea o vincula el link';
    }

    const stages = [
      { sent: !!row.envio_1_enviado, date: row.fecha_envio_1, label: 'Invitación inicial' },
      { sent: !!row.envio_2_enviado, date: row.fecha_envio_2, label: 'Recordatorio' },
      { sent: !!row.envio_3_enviado, date: row.fecha_envio_3, label: 'Itinerario' }
    ];
    const next = stages.find(stage => !stage.sent);
    if (!next) return '3 envíos completados';
    return next.date
      ? 'Próximo: ' + next.label + ' · ' + formatWeddingDate(next.date)
      : 'Próximo: ' + next.label + ' · sin fecha';
  }

  function makeWeddingSendCell(row, stage, label) {
    const cell = document.createElement('div');
    cell.className = 'wedding-send-cell is-stage-' + stage;
    const stageHeading = document.createElement('strong');
    stageHeading.className = 'wedding-send-stage-label';
    stageHeading.textContent = stage + ' · ' + label;
    stageHeading.setAttribute('aria-hidden', 'true');

    const checkLabel = document.createElement('label');
    checkLabel.className = 'wedding-send-check';
    checkLabel.title = label;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!row['envio_' + stage + '_enviado'];
    checkbox.disabled = !row.invitacion_id;
    const checkText = document.createElement('span');
    checkText.textContent = row.invitacion_id ? 'Enviado' : 'Sin link';
    checkbox.addEventListener('change', function () {
      updateWeddingSend(row, stage, this.checked, this);
    });
    checkLabel.append(checkbox, checkText);

    const dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.className = 'wedding-send-date';
    dateInput.value = row['fecha_envio_' + stage] || '';
    dateInput.title = 'Fecha planificada para ' + label.toLowerCase();
    dateInput.addEventListener('change', function () {
      updateWeddingSendDate(row, stage, this.value, this);
    });

    cell.append(stageHeading, checkLabel, dateInput);
    return cell;
  }

  function renderWeddingSide(side, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    const rows = weddingListRows
      .filter(row => row.lado === side)
      .slice()
      .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es-CL', { sensitivity: 'base' }));

    if (!rows.length) {
      const empty = document.createElement('p');
      empty.className = 'wedding-list-empty';
      empty.textContent = 'Aún no hay personas en esta lista.';
      container.appendChild(empty);
      return;
    }

    const head = document.createElement('div');
    head.className = 'wedding-list-table-head';
    ['', 'N°', 'Nombre / WhatsApp / link / próximo envío', 'Asistirá', '1 · Invitación', '2 · Recordatorio', '3 · Itinerario', 'Link y acciones'].forEach(text => {
      const cell = document.createElement('span');
      cell.textContent = text;
      head.appendChild(cell);
    });
    container.appendChild(head);

    rows.forEach((row, index) => {
      const state = row.asistencia_estado || 'por_confirmar';
      const item = document.createElement('div');
      item.className = 'wedding-person-row' + (state === 'si' ? ' is-yes' : state === 'no' ? ' is-no' : '') +
        (weddingSelectedIds[side].has(row.id) ? ' is-selected' : '');

      const selectionLabel = document.createElement('label');
      selectionLabel.className = 'wedding-person-selection';
      selectionLabel.title = 'Seleccionar a ' + (row.nombre || 'invitado') + ' para eliminar';
      const selection = document.createElement('input');
      selection.type = 'checkbox';
      selection.checked = weddingSelectedIds[side].has(row.id);
      selection.setAttribute('aria-label', selectionLabel.title);
      selection.addEventListener('change', function () {
        if (this.checked) weddingSelectedIds[side].add(row.id);
        else weddingSelectedIds[side].delete(row.id);
        item.classList.toggle('is-selected', this.checked);
        updateWeddingSelectionControls(side);
      });
      selectionLabel.appendChild(selection);

      const number = document.createElement('span');
      number.className = 'wedding-person-number';
      number.textContent = String(index + 1);

      const nameBox = document.createElement('div');
      nameBox.className = 'wedding-person-identity';
      const name = document.createElement('span');
      name.className = 'wedding-person-name';
      name.textContent = row.nombre || 'Sin nombre';
      name.title = row.nombre || 'Sin nombre';

      const linkStateData = weddingLinkState(row);
      const linkState = document.createElement('span');
      linkState.className = 'wedding-link-state ' + linkStateData.className;
      linkState.textContent = linkStateData.text;

      const next = document.createElement('span');
      next.className = 'wedding-next-send';
      next.textContent = nextWeddingSend(row);
      const phoneBadge = document.createElement('span');
      phoneBadge.className = 'wedding-person-phone' + (row.whatsapp ? ' is-saved' : '');
      phoneBadge.textContent = row.whatsapp ? 'WhatsApp: +' + row.whatsapp : 'WhatsApp sin registrar';
      const phoneEdit = document.createElement('button');
      phoneEdit.className = 'wedding-phone-edit-link';
      phoneEdit.type = 'button';
      phoneEdit.textContent = row.whatsapp ? 'Editar WhatsApp' : '+ Añadir WhatsApp';
      phoneEdit.addEventListener('click', () => editWeddingGuest(row));
      nameBox.append(name, phoneBadge, phoneEdit, linkState, next);

      const attendance = document.createElement('select');
      attendance.className = 'wedding-attendance-select';
      [
        ['por_confirmar', 'Por confirmar'],
        ['si', 'Sí'],
        ['no', 'No']
      ].forEach(([value, text]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        attendance.appendChild(option);
      });
      attendance.value = state;
      attendance.setAttribute('aria-label', 'Asistencia de ' + (row.nombre || 'invitado'));
      attendance.addEventListener('change', function () {
        updateWeddingAttendance(row, this.value, this);
      });

      const send1 = makeWeddingSendCell(row, 1, 'Invitación inicial');
      const send2 = makeWeddingSendCell(row, 2, 'Recordatorio de confirmación');
      const send3 = makeWeddingSendCell(row, 3, 'Itinerario');

      const actions = document.createElement('div');
      actions.className = 'wedding-person-actions';

      const invite = weddingInviteFor(row);
      if (!invite) {
        const create = document.createElement('button');
        create.className = 'mini-button compact-button wedding-create-link';
        create.type = 'button';
        create.textContent = 'Crear link';
        create.addEventListener('click', () => createWeddingInvite(row));
        actions.appendChild(create);

        if (allInvites.length) {
          const linkExisting = document.createElement('button');
          linkExisting.className = 'mini-button compact-button';
          linkExisting.type = 'button';
          linkExisting.textContent = 'Vincular existente';
          linkExisting.addEventListener('click', () => linkExistingWeddingInvite(row));
          actions.appendChild(linkExisting);
        }
      } else {
        const url = invitationUrl(invite.token);
        const title = invitationDisplayTitle(invite);

        const whatsapp = document.createElement('button');
        whatsapp.className = 'mini-button compact-button';
        whatsapp.type = 'button';
        whatsapp.textContent = 'WhatsApp';
        whatsapp.addEventListener('click', () => shareInvitation('whatsapp', url, title, row));
        actions.appendChild(whatsapp);

        const share = document.createElement('button');
        share.className = 'mini-button compact-button';
        share.type = 'button';
        share.textContent = 'Compartir';
        share.addEventListener('click', () => shareInvitation('native', url, title, row));
        actions.appendChild(share);

        const email = document.createElement('button');
        email.className = 'mini-button compact-button';
        email.type = 'button';
        email.textContent = 'Correo';
        email.addEventListener('click', () => shareInvitation('email', url, title, row));
        actions.appendChild(email);

        const copy = document.createElement('button');
        copy.className = 'mini-button compact-button';
        copy.type = 'button';
        copy.textContent = 'Copiar';
        copy.addEventListener('click', () => shareInvitation('copy', url, title, row, copy));
        actions.appendChild(copy);
      }

      const edit = document.createElement('button');
      edit.className = 'mini-button compact-button';
      edit.type = 'button';
      edit.textContent = 'Editar datos';
      edit.addEventListener('click', () => editWeddingGuest(row));
      actions.appendChild(edit);

      const del = document.createElement('button');
      del.className = 'mini-button compact-button wedding-delete-button';
      del.type = 'button';
      del.textContent = 'Eliminar';
      del.title = 'Eliminar este registro de la lista';
      del.addEventListener('click', () => deleteWeddingName(row));
      actions.appendChild(del);

      item.append(selectionLabel, number, nameBox, attendance, send1, send2, send3, actions);
      container.appendChild(item);
    });
    updateWeddingSelectionControls(side);
  }

  function renderWeddingLists() {
    const groomRows = weddingListRows.filter(row => row.lado === 'novio');
    const brideRows = weddingListRows.filter(row => row.lado === 'novia');
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    function summary(rows) {
      const linked = rows.filter(row => row.invitacion_id).length;
      const sent = rows.filter(row => row.envio_1_enviado || row.invitacion_enviada).length;
      const toSend = rows.filter(row => row.invitacion_id && !(row.envio_1_enviado || row.invitacion_enviada)).length;
      const yes = rows.filter(row => row.asistencia_estado === 'si').length;
      const no = rows.filter(row => row.asistencia_estado === 'no').length;
      const pending = rows.length - yes - no;
      return linked + ' links · ' + toSend + ' por enviar · ' + sent + ' enviadas · ' + yes + ' sí · ' + pending + ' por confirmar · ' + no + ' no';
    }

    setText('groomListTotal', groomRows.length);
    setText('brideListTotal', brideRows.length);
    setText('weddingListGrandTotal', groomRows.length + brideRows.length);
    setText('groomInlineCount', groomRows.length);
    setText('brideInlineCount', brideRows.length);
    setText('groomListSummary', summary(groomRows));
    setText('brideListSummary', summary(brideRows));
    const availableGroom = groomRows.filter(row => !row.invitacion_id).length;
    const availableBride = brideRows.filter(row => !row.invitacion_id).length;
    document.getElementById('createGroomFromListBtn').disabled = availableGroom === 0;
    document.getElementById('createBrideFromListBtn').disabled = availableBride === 0;

    renderWeddingSide('novio', 'groomListItems');
    renderWeddingSide('novia', 'brideListItems');
    updateWeddingSelectionControls('novio');
    updateWeddingSelectionControls('novia');
  }

  async function syncExistingWeddingLinks() {
    let changed = false;

    for (const row of weddingListRows) {
      if (row.invitacion_id) continue;
      const key = normalizeWeddingName(row.nombre);
      if (!key) continue;

      const matches = allInvites.filter(invite => {
        const names = (invite.invitados || []).map(normalizeWeddingName);
        return (!invite.lado || invite.lado === row.lado) &&
          ![...linkedInvitationSides(invite)].some(lado => lado !== row.lado) &&
          (names.includes(key) || normalizeWeddingName(invite.familia) === key);
      });

      const uniqueIds = Array.from(new Set(matches.map(invite => invite.id)));
      if (uniqueIds.length !== 1) continue;

      const invite = matches[0];
      if (!invite.lado) {
        const assigned = await client.from('invitaciones_personalizadas')
          .update({ lado: row.lado, updated_at: new Date().toISOString() })
          .eq('id', invite.id);
        if (assigned.error) {
          console.error(assigned.error);
          continue;
        }
        invite.lado = row.lado;
      }
      const result = await client
        .from('lista_novios')
        .update({ invitacion_id: uniqueIds[0], updated_at: new Date().toISOString() })
        .eq('id', row.id);

      if (!result.error) {
        row.invitacion_id = uniqueIds[0];
        changed = true;
      }
    }

    return changed;
  }

  async function loadWeddingLists() {
    if (!document.getElementById('weddingListsSection')) return;
    const result = await client
      .from('lista_novios')
      .select('*')
      .order('created_at', { ascending: true });

    if (result.error) {
      console.error(result.error);
      const groomStatus = document.getElementById('groomListStatus');
      const brideStatus = document.getElementById('brideListStatus');
      if (groomStatus) groomStatus.textContent = 'No se pudo cargar la lista.';
      if (brideStatus) brideStatus.textContent = 'No se pudo cargar la lista.';
      return;
    }

    weddingListRows = result.data || [];
    // Evita conservar selecciones de registros eliminados o movidos entre listas.
    for (const side of ['novio', 'novia']) {
      const visibleIds = new Set(weddingListRows.filter(row => row.lado === side).map(row => row.id));
      for (const id of weddingSelectedIds[side]) {
        if (!visibleIds.has(id)) weddingSelectedIds[side].delete(id);
      }
    }
    weddingListRows.forEach(row => {
      if (!row.asistencia_estado) row.asistencia_estado = 'por_confirmar';
      if (typeof row.envio_1_enviado !== 'boolean') row.envio_1_enviado = !!row.invitacion_enviada;
      if (typeof row.envio_2_enviado !== 'boolean') row.envio_2_enviado = false;
      if (typeof row.envio_3_enviado !== 'boolean') row.envio_3_enviado = false;
    });

    await syncExistingWeddingLinks();
    renderWeddingLists();
    renderCreateListPicker();
  }

  setupWeddingLists();
  setupGeneratedShareControls();

  const loadAdminDataBase = loadAdminData;
  loadAdminData = async function () {
    await loadAdminDataBase();
    await loadWeddingLists();
    mergeManualAttendance();
    renderDashboard(Number(document.getElementById('visitasCount').textContent)||0);
    renderInvites();renderFamilies();renderGuests();
  };



  function setupPolishedDashboard(){
    const root=document.getElementById('dashboardSection');if(!root||root.querySelector('.dash-quick'))return;
    const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
    const byId=id=>document.getElementById(id);
    const metrics=root.querySelector('.metric-grid'),columns=root.querySelector('.dashboard-columns'),cards=Array.from(columns.children),left=cards[0],right=cards[1];
    // Preserve legacy IDs and renderer compatibility while presenting the new summaries.
    const legacy=el('div');legacy.hidden=true;root.append(legacy);
    for(const id of ['visitasCount','familiasCount'])legacy.append(byId(id).closest('article'));
    function metric(id,label,help,cls){
      let value=byId(id),card=value?.closest('article');
      if(!card){card=el('article',undefined,'metric-card');value=el('strong','—');value.id=id;card.append(el('span'),value,el('small'))}
      card.querySelector('span').textContent=label;card.querySelector('small').textContent=help;card.classList.add('dash-kpi',cls||'dash-neutral');metrics.append(card);return card;
    }
    metric('dashPeople','Invitados identificados','Personas de ambos grupos','dash-neutral');
    metric('linksCount','Invitaciones creadas','Enlaces personalizados','dash-neutral');
    metric('respondidasCount','Invitaciones respondidas','Respuestas de grupos','dash-neutral');
    metric('asistentesCount','Sí asistirán','Primera confirmación','dash-yes');
    metric('noAsistenCount','No asistirán','Primera confirmación','dash-no');
    metric('dashPending','Pendientes','Personas sin respuesta','dash-pending');
    const quick=el('div',undefined,'dash-quick');quick.append(el('h2','Accesos rápidos'));
    const qgrid=el('div',undefined,'dash-quick-grid');
    for(const [target,label,icon] of [['createSection','Crear invitación','＋'],['familiesSection','Confirmaciones','✓'],['guestsSection','Asistentes','♙'],['reconfirmCreateSection','Reconfirmar','↻'],['reconfirmResultsSection','Resultados definitivos','▤'],['weddingListsSection','Lista de novios','☷']]){
      const b=el('button',undefined,'dash-quick-button');b.type='button';b.append(el('span',icon,'dash-quick-icon'),el('strong',label),el('span','›','dash-arrow'));b.onclick=()=>{const nav=document.querySelector('.nav-item[data-section="'+target+'"]');if(nav)nav.click()};qgrid.append(b)
    }quick.append(qgrid);metrics.after(quick);
    left.querySelector('.card-heading h2').textContent='Primera confirmación';
    left.querySelector('.card-heading p').textContent='Progreso de las invitaciones y asistencia por grupo.';
    const sideTable=el('div',undefined,'dash-side-table'),familyNote=el('p','','dash-note');left.append(el('h3','Invitados por grupo','dash-subtitle'),sideTable,familyNote);
    const recon=el('article',undefined,'dashboard-card dash-recon'),reconHeader=el('div',undefined,'dash-recon-header'),reconTitle=el('div');reconTitle.append(el('h2','Confirmación definitiva'),el('p','Segunda confirmación de quienes aceptaron la invitación.','dash-note'));const go=el('button','Ver resultados','mini-button compact-button');go.type='button';go.onclick=()=>document.querySelector('.nav-item[data-section="reconfirmResultsSection"]')?.click();reconHeader.append(reconTitle,go);const reconStats=el('div',undefined,'dash-recon-stats'),reconProgress=el('div',undefined,'dash-recon-progress'),reconCaption=el('p','Cargando resultados…','dash-note');recon.append(reconHeader,reconStats,reconProgress,reconCaption);columns.after(recon);
    right.querySelector('.card-heading p').textContent='Últimos enlaces creados y su estado.';
    const style=el('style');style.textContent=`
      #dashboardSection .metric-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:16px}
      #dashboardSection .dash-kpi{min-height:0;padding:14px 12px;border-radius:14px;box-shadow:none}
      #dashboardSection .dash-kpi strong{font-size:clamp(25px,2.5vw,34px);margin:7px 0 4px;line-height:1.1}
      #dashboardSection .dash-kpi span{font-size:11px;line-height:1.35;letter-spacing:.035em}
      #dashboardSection .dash-kpi small{font-size:11px;line-height:1.35}
      #dashboardSection .dash-yes{background:#eef2e7;border-color:#d8e2cb}#dashboardSection .dash-yes strong{color:#46623e}
      #dashboardSection .dash-no{background:#faf0ed;border-color:#ebd8d0}#dashboardSection .dash-no strong{color:#925448}
      #dashboardSection .dash-pending{background:#fbf3df;border-color:#eadcba}#dashboardSection .dash-pending strong{color:#876823}
      #dashboardSection .dash-quick{margin:16px 0 20px}#dashboardSection .dash-quick h2{font-size:17px;color:#795b2f;margin:0 0 10px}
      #dashboardSection .dash-quick-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      #dashboardSection .dash-quick-button{display:flex;align-items:center;gap:9px;text-align:left;min-width:0;padding:10px;border:1px solid #e3d9c7;border-radius:10px;background:#fffcf7;color:#554b39;font:inherit;cursor:pointer}
      #dashboardSection .dash-quick-button:hover{background:#edf1e7;border-color:#a6b295}#dashboardSection .dash-quick-button strong{font-size:13px;flex:1;overflow-wrap:anywhere}
      #dashboardSection .dash-quick-icon{display:grid;place-items:center;flex:0 0 28px;height:28px;background:#e8eddf;color:#526747;border-radius:8px;font-size:18px}#dashboardSection .dash-arrow{color:#a58a52}
      #dashboardSection .dashboard-columns{align-items:start;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px}
      #dashboardSection .dashboard-card{padding:18px;border-radius:16px;min-height:0;height:auto;box-shadow:0 4px 16px #55452b08}
      #dashboardSection .card-heading h2,#dashboardSection .dash-recon h2{font-size:21px;margin:0 0 5px;color:#795b2f}
      #dashboardSection .card-heading p{font-size:13px;margin:0;color:#786c5b}
      #dashboardSection .dashboard-mini-grid{gap:6px;margin-top:12px}#dashboardSection .dashboard-mini-grid>div{padding:10px;border-radius:9px}#dashboardSection .dashboard-mini-grid strong{font-size:22px}
      #dashboardSection .dash-subtitle{font-size:15px;color:#795b2f;margin:16px 0 8px}
      #dashboardSection .dash-side-table{overflow-x:auto}#dashboardSection .dash-side-table table{width:100%;border-collapse:collapse;text-align:right;font-size:13px}
      #dashboardSection .dash-side-table th,#dashboardSection .dash-side-table td{padding:9px 5px;border-bottom:1px solid #eee5d6;white-space:nowrap}#dashboardSection .dash-side-table th:first-child{text-align:left}#dashboardSection .dash-side-table thead{color:#795b2f;background:#f5f0e7}
      #dashboardSection .dash-note{font-size:12px;color:#756c60;line-height:1.5;margin:8px 0 0}#dashboardSection .dash-recon{margin-top:14px}
      #dashboardSection .dash-recon-header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      #dashboardSection .dash-recon-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:14px 0}#dashboardSection .dash-recon-stats>div{padding:8px 10px;border-left:2px solid #d8c5a4}#dashboardSection .dash-recon-stats strong{display:block;font-size:24px}#dashboardSection .dash-recon-stats span{font-size:12px}
      #dashboardSection .dash-recon-progress{height:8px;background:#e9dfcf;border-radius:8px;overflow:hidden;display:flex}#dashboardSection .dash-recon-progress span{height:100%}
      #dashboardSection .recent-item{padding:10px 12px;gap:8px;background:#f8f4ec;border-radius:9px}#dashboardSection .recent-item strong{font-size:14px;overflow-wrap:anywhere}#dashboardSection .recent-item span{font-size:12px}#dashboardSection .recent-item b{font:600 10px system-ui;white-space:nowrap;border-radius:12px;padding:5px 8px;background:#fbf2dc;color:#876823}#dashboardSection .recent-item b.dash-answered{background:#eaf1e3;color:#3c5739}
      @media(max-width:1200px){#dashboardSection .metric-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:750px){#dashboardSection .dashboard-columns{grid-template-columns:1fr}#dashboardSection .dash-quick-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#dashboardSection .metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#dashboardSection .dash-recon-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;document.head.append(style);
    const previous=renderDashboard;
    renderDashboard=function(visits){
      previous(visits);
      const rows=buildAttendanceDirectory(allGuests,allInvites,weddingListRows),counts=attendanceCounts(rows);
      byId('dashPeople').textContent=counts.si+counts.no+counts.pending;byId('asistentesCount').textContent=counts.si;byId('noAsistenCount').textContent=counts.no;byId('dashPending').textContent=counts.pending;
      const table=el('table'),thead=el('thead'),header=el('tr');for(const name of ['Grupo','Sí','No','Pend.','Total']){const th=el('th',name);th.scope='col';header.append(th)}thead.append(header);table.append(thead);const body=el('tbody');
      for(const side of ['novio','novia','sin_lado']){const subset=rows.filter(r=>r._side===side);if(side==='sin_lado'&&!subset.length)continue;const c=attendanceCounts(subset),tr=el('tr'),th=el('th',side==='novio'?'Novio':side==='novia'?'Novia':'Sin asignar');th.scope='row';tr.append(th);for(const [v,color] of [[c.si,'#46623e'],[c.no,'#925448'],[c.pending,'#876823'],[c.si+c.no+c.pending,'']]){const td=el('td',String(v));if(color)td.style.color=color;tr.append(td)}body.append(tr)}table.append(body);sideTable.replaceChildren(table);
      familyNote.textContent=(counts.familyNo||counts.familyPending)?'Familias sin número conocido: '+counts.familyNo+' no asisten y '+counts.familyPending+' pendientes. No se cuentan como personas.':'Recuento de personas identificadas, consistente con Asistentes y Confirmaciones.';
      const recent=byId('recentInvites');for(const [index,row] of Array.from(recent.querySelectorAll('.recent-item')).entries()){const inv=allInvites[index];if(!inv)continue;const state=row.querySelector('b');if(inv.respondida_at)state?.classList.add('dash-answered');const detail=row.querySelector('span');if(detail&&inv.created_at){const d=new Date(inv.created_at);if(!Number.isNaN(d.getTime()))detail.textContent+=' · '+new Intl.DateTimeFormat('es-CL',{day:'numeric',month:'short',timeZone:'America/Santiago'}).format(d)}}
    };
    async function refreshDefinitive(){
      try{const [a,b]=await Promise.all([client.from('reconfirmaciones').select('id,activa'),client.from('reconfirmacion_invitados').select('enlace_id,lista_id,invitado_id,respuesta')]);if(a.error||b.error)throw a.error||b.error;
      const active=new Set((a.data||[]).filter(r=>r.activa).map(r=>r.id)),norm=v=>String(v||'').trim().toLowerCase();
      const eligible=new Set(weddingListRows.filter(l=>['novio','novia'].includes(l.lado)&&l.asistencia_estado==='si').map(l=>'l:'+l.id));
      for(const g of buildAttendanceDirectory(allGuests,allInvites,weddingListRows)){if(g._pending||g._familyUnit||g._manualListId||g.asistencia!=='Sí asistiré'||!['novio','novia'].includes(g._side))continue;if(weddingListRows.some(l=>l.invitacion_id===g.invitacion_id&&norm(l.nombre)===norm(g.nombre)))continue;eligible.add('g:'+g.id)}
      const rows=(b.data||[]).filter(r=>active.has(r.enlace_id)&&eligible.has(r.lista_id?'l:'+r.lista_id:'g:'+r.invitado_id)),yes=rows.filter(r=>r.respuesta==='si').length,no=rows.filter(r=>r.respuesta==='no').length,pending=rows.filter(r=>!r.respuesta).length,missing=Math.max(0,eligible.size-rows.length);
      reconStats.replaceChildren();reconProgress.replaceChildren();for(const [label,n,color] of [['Sí asistirán',yes,'#46623e'],['No asistirán',no,'#925448'],['Sin respuesta',pending,'#a68a4c'],['Sin enlace',missing,'#9b9181']]){const cell=el('div'),v=el('strong',String(n));v.style.color=color;cell.append(v,el('span',label));reconStats.append(cell);if(n&&eligible.size){const bar=el('span');bar.style.width=(100*n/eligible.size)+'%';bar.style.background=color;reconProgress.append(bar)}}reconCaption.textContent=(yes+no)+' de '+eligible.size+' personas respondieron · '+(eligible.size?Math.round((yes+no)*100/eligible.size):0)+' %';
      }catch(e){reconCaption.textContent='No se pudieron actualizar los resultados definitivos.';console.error(e)}
    }
    const load=loadAdminData;loadAdminData=async function(){await load();if(root.classList.contains('active'))await refreshDefinitive()};
    document.querySelector('.nav-item[data-section="dashboardSection"]')?.addEventListener('click',()=>loadAdminData().catch(console.error));
  }

  function setupReconfirmation(){
    const menu=document.getElementById('adminMobileMenu'),base=document.getElementById('createSection');
    if(!menu||!base)return;
    const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
    const button=(text,fn)=>{const b=make('button',text,'mini-button compact-button');b.type='button';b.onclick=fn;return b};
    const selected=new Set();let people=[],links=[],results=[],busy=false,side='all',filter='all',search='';
    const create=make('section',undefined,'dashboard-section'),report=make('section',undefined,'dashboard-section');create.id='reconfirmCreateSection';report.id='reconfirmResultsSection';base.after(create,report);
    const createNav=make('button','Reconfirmar asistencia','nav-item'),reportNav=make('button','Resultados definitivos','nav-item');
    for(const [nav,section] of [[createNav,create],[reportNav,report]]){nav.type='button';nav.dataset.section=section.id;nav.onclick=()=>{setSection(section.id);document.getElementById('sectionTitle').textContent=nav.textContent;loadAdminData()};(menu.querySelector('.sidebar-nav')||menu).append(nav)}
    const css=make('style');css.textContent=`
      .rc-admin{background:#fffcf7;border:1px solid #e6dccb;border-radius:18px;padding:20px;margin:12px 0}.rc-admin h2{color:#795b2f}.rc-controls{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.rc-controls input,.rc-controls select{flex:1;min-width:130px}.rc-directory{max-height:420px;overflow:auto}.rc-person{display:flex;gap:10px;align-items:center;border-bottom:1px solid #eee5d6;padding:10px 3px}.rc-person input{width:auto!important;margin:0!important}.rc-person-info{flex:1;min-width:0}.rc-person-info small{display:block;color:#756c60}.rc-pill{display:inline-block;border-radius:20px;padding:5px 9px;font-size:12px;white-space:nowrap}.rc-si{background:#eaf1e3;color:#3c5739}.rc-no{background:#faeeeb;color:#925448}.rc-pending{background:#fbf2dc;color:#876823}.rc-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.rc-metrics>div{padding:12px;border-radius:12px}.rc-metrics strong{display:block;font-size:25px}.rc-link-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid #eee5d6;padding:12px 0}.rc-link-row>div{flex:1;min-width:160px}.rc-admin .green-button{margin-top:12px}.rc-admin-status{color:#795b2f;min-height:20px}.rc-admin button{max-width:100%}@media(max-width:600px){.rc-admin{padding:12px}.rc-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.rc-person{flex-wrap:wrap}}
      .rc-report-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.rc-report-header h2{margin:0 0 5px}.rc-report-header p{margin:0;color:#756c60;font-size:14px}.rc-summary{margin:20px 0;overflow-x:auto}.rc-summary-table{width:100%;border-collapse:collapse;min-width:480px;text-align:center;font-size:14px}.rc-summary-table th,.rc-summary-table td{padding:12px 9px;border-bottom:1px solid #e8dece}.rc-summary-table thead{background:#f2ede3;color:#795b2f}.rc-summary-table th:first-child{text-align:left}.rc-summary-table td{font-weight:600;font-size:17px;font-variant-numeric:tabular-nums}.rc-summary-table .rc-total-row{background:#edf1e7}.rc-count-si{color:#3c5739}.rc-count-no{color:#925448}.rc-count-pending{color:#876823}.rc-count-muted{color:#756c60}.rc-report-progress{padding:12px 0 0;font-size:12px;color:#756c60}.rc-report-track{height:6px;border-radius:9px;background:#e8dfce;margin-top:7px;overflow:hidden}.rc-report-track span{display:block;background:#82916f;height:100%}.rc-link-details{border-top:1px solid #e8dece;margin-top:18px;padding-top:14px}.rc-link-details>summary{cursor:pointer;color:#795b2f;font-weight:bold}.rc-results-list .rc-person{padding:9px 0}.rc-results-list .confirmation-menu-items{z-index:40}.rc-results-list .rc-person-info{overflow-wrap:anywhere}.rc-results-list .rc-pill{min-width:100px;text-align:center}@media(max-width:600px){.rc-summary-table th,.rc-summary-table td{padding:9px 6px}.rc-results-list .rc-pill{min-width:0}.rc-results-list .rc-person-info{flex-basis:100%}.rc-results-list .confirmation-menu{margin-left:auto}}
    `;document.head.append(css);
    function url(token){return new URL('reconfirmar.html?r='+encodeURIComponent(token),location.href).href}
    const norm=v=>String(v||'').trim().toLowerCase();
    function original(v){return v==='si'||v==='Sí asistiré'?'Sí':v==='no'||v==='No podré asistir'?'No':'Pendiente'}
    function directory(){
      const out=weddingListRows.filter(l=>['novio','novia'].includes(l.lado)).map(l=>({key:'l:'+l.id,id:l.id,kind:'l',name:l.nombre,side:l.lado,original:original(l.asistencia_estado),phone:l.whatsapp||''}));
      for(const g of buildAttendanceDirectory(allGuests,allInvites,weddingListRows)){
        if(g._pending||g._familyUnit||g._manualListId||!['novio','novia'].includes(g._side))continue;
        if(weddingListRows.some(l=>l.invitacion_id===g.invitacion_id&&norm(l.nombre)===norm(g.nombre)))continue;
        out.push({key:'g:'+g.id,id:g.id,kind:'g',name:g.nombre,side:g._side,original:original(g.asistencia),phone:g.contacto_integrante||g.telefono||''});
      }
      return out.filter(p=>p.original==='Sí').sort((a,b)=>a.name.localeCompare(b.name,'es'));
    }
    const resultKey=r=>r.lista_id?'l:'+r.lista_id:r.invitado_id?'g:'+r.invitado_id:'archived:'+r.id;
    const status=make('p','','rc-admin-status');status.setAttribute('role','status');
    const createBox=make('div',undefined,'rc-admin');create.append(createBox);createBox.append(make('h2','Confirmación definitiva'),make('p','Solo aparecen personas que confirmaron que asistirán en la primera invitación. La lista se actualiza automáticamente; cada persona responderá en orden.'));
    const controls=make('div',undefined,'rc-controls'),sideSelect=make('select'),searchInput=make('input');searchInput.type='search';searchInput.placeholder='Buscar invitado';for(const [v,t] of [['all','Ambos grupos'],['novio','Novio'],['novia','Novia']]){const opt=make('option',t);opt.value=v;sideSelect.append(opt)}controls.append(sideSelect,searchInput);createBox.append(controls);
    const list=make('div',undefined,'rc-directory'),selection=make('p','0 seleccionados'),actions=make('div',undefined,'rc-controls');const createBtn=make('button','Generar enlace de confirmación','green-button');createBtn.type='button';createBox.append(actions,list,selection,createBtn,status);
    const generated=make('div',undefined,'rc-admin');generated.hidden=true;create.append(generated);
    const reportBox=make('div',undefined,'rc-admin');report.append(reportBox);
    const resultControls=make('div',undefined,'rc-controls'),resultFilter=make('select'),resultSearch=make('input');resultSearch.type='search';resultSearch.placeholder='Buscar en resultados';for(const [v,t] of [['all','Todos'],['si','Sí asistirán'],['no','No asistirán'],['pending','Sin respuesta'],['missing','Sin enlace']]){const o=make('option',t);o.value=v;resultFilter.append(o)}const resultSide=make('select');for(const [v,label] of [['all','Ambos grupos'],['novio','Novio'],['novia','Novia']]){const opt=make('option',label);opt.value=v;resultSide.append(opt)}resultSide.setAttribute('aria-label','Grupo de invitados');resultSide.onchange=()=>renderReport();resultControls.append(resultSide,resultFilter,resultSearch);
    const stats=make('div',undefined,'rc-summary'),resultList=make('div',undefined,'rc-results-list'),linkList=make('div');const reportHeader=make('div',undefined,'rc-report-header'),reportIntro=make('div');reportIntro.append(make('h2','Resumen de asistencia'),make('p','Reconfirmaciones de quienes aceptaron la primera invitación.'));reportHeader.append(reportIntro,button('Actualizar',()=>loadAdminData()));const linkDetails=make('details',undefined,'rc-link-details');linkDetails.append(make('summary','Enlaces generados'),linkList);const reportStatus=make('p','','rc-admin-status');reportStatus.setAttribute('role','status');reportBox.append(reportHeader,stats,resultControls,reportStatus,resultList,linkDetails);
    function filtered(){return people.filter(p=>(side==='all'||p.side===side)&&norm(p.name).includes(norm(search)))}
    actions.append(button('Seleccionar disponibles',()=>{for(const p of filtered())if(!results.some(r=>resultKey(r)===p.key)&&selected.size<100)selected.add(p.key);renderCreate()}),button('Limpiar selección',()=>{selected.clear();renderCreate()}));
    sideSelect.onchange=()=>{side=sideSelect.value;renderCreate()};searchInput.oninput=()=>{search=searchInput.value;renderCreate()};
    function renderCreate(){list.replaceChildren();const existing=new Set(results.map(resultKey));for(const p of filtered()){const row=make('label',undefined,'rc-person'),check=make('input');check.type='checkbox';check.disabled=busy||existing.has(p.key);check.checked=selected.has(p.key);check.onchange=()=>{if(check.checked&&selected.size<100)selected.add(p.key);else selected.delete(p.key);renderCreate()};const info=make('div',undefined,'rc-person-info');info.append(make('strong',p.name),make('small',(p.side==='novio'?'Novio':'Novia')+' · Original: '+p.original+(existing.has(p.key)?' · Enlace generado':'')));row.append(check,info);list.append(row)}selection.textContent=selected.size+' personas seleccionadas';createBtn.disabled=busy||!selected.size}
    function showLink(token,host,names,phone){host.hidden=false;host.replaceChildren(make('h3','Enlace de confirmación'),make('p',names));const input=make('input');input.readOnly=true;input.value=url(token);host.append(input,button('Copiar enlace',()=>copyText(input.value)),button('WhatsApp',()=>window.open('https://wa.me/'+cleanPhone(phone||'')+'?text='+encodeURIComponent('¡Hola! Ya falta poco para nuestra boda del 6 de febrero de 2027. Confirma tu asistencia y revisa el itinerario: '+input.value),'_blank','noopener,noreferrer')))}
    createBtn.onclick=async()=>{if(busy)return;busy=true;renderCreate();status.textContent='Generando enlace…';const picked=[...selected].map(k=>people.find(p=>p.key===k)).filter(Boolean);try{const r=await client.rpc('reconfirmar_crear_grupo',{p_lista:picked.filter(p=>p.kind==='l').map(p=>p.id),p_invitados:picked.filter(p=>p.kind==='g').map(p=>p.id)});if(r.error)throw r.error;selected.clear();showLink(r.data,generated,picked.map(p=>p.name).join(', '),picked[0]?.phone);status.textContent='Enlace creado correctamente.';await refresh()}catch(e){status.textContent=e.message||'No se pudo crear el enlace.'}finally{busy=false;renderCreate()}};
    resultFilter.onchange=()=>{filter=resultFilter.value;renderReport()};resultSearch.oninput=renderReport;
    async function manageResponse(r,value,remove=false){
      if(busy)return;
      if(remove&&!confirm('¿Eliminar la reconfirmación de '+r.nombre+'? La invitación y la respuesta original se conservarán. Podrás generar un nuevo enlace.'))return;
      if(!remove&&value===null&&!confirm('¿Dejar a '+r.nombre+' nuevamente pendiente de reconfirmación?'))return;
      busy=true;reportStatus.textContent='Guardando cambios…';
      try{const response=await client.rpc(remove?'reconfirmar_admin_eliminar':'reconfirmar_admin_editar',remove?{p_id:r.id}:{p_id:r.id,p_respuesta:value});if(response.error||response.data!==true)throw response.error||new Error('El registro ya no existe.');await refresh();reportStatus.textContent=remove?'Reconfirmación eliminada.':'Respuesta actualizada.';}catch(e){reportStatus.textContent=e.message||'No se pudo realizar la acción.'}finally{busy=false;renderReport()}
    }
    function resultMenu(r){
      const menu=make('details',undefined,'confirmation-menu'),trigger=make('summary','Acciones'),items=make('div',undefined,'confirmation-menu-items');
      for(const [label,value,remove] of [['Editar: Sí asistiré','si',false],['Editar: No asistiré','no',false],['Restablecer respuesta',null,false],['Eliminar reconfirmación',null,true]]){
        const b=button(label,()=>{menu.open=false;manageResponse(r,value,remove)});b.disabled=busy||(!remove&&r.respuesta===value);if(remove)b.classList.add('invite-delete-button');items.append(b);
      }
      menu.append(trigger,items);menu.addEventListener('toggle',()=>{if(menu.open)document.querySelectorAll('.confirmation-menu[open]').forEach(other=>{if(other!==menu)other.open=false})});menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;trigger.focus()}});return menu;
    }
    function renderReport(){
      stats.replaceChildren();resultList.replaceChildren();linkList.replaceChildren();const map=new Map(results.map(r=>[resultKey(r),r]));
      const table=make('table',undefined,'rc-summary-table'),head=make('thead'),hr=make('tr');
      for(const label of ['Grupo','Sí asistirán','No asistirán','Pendientes','Sin enlace','Total']){const th=make('th',label);th.scope='col';hr.append(th)}head.append(hr);table.append(head);const tbody=make('tbody');
      for(const group of ['all','novio','novia']){
        const subset=people.filter(p=>group==='all'||p.side===group),keys=new Set(subset.map(p=>p.key)),rows=results.filter(r=>keys.has(resultKey(r))),tr=make('tr');if(group==='all')tr.className='rc-total-row';
        const th=make('th',group==='all'?'Total general':group==='novio'?'Novio':'Novia');th.scope='row';tr.append(th);
        for(const [n,cls] of [[rows.filter(r=>r.respuesta==='si').length,'rc-count-si'],[rows.filter(r=>r.respuesta==='no').length,'rc-count-no'],[rows.filter(r=>!r.respuesta).length,'rc-count-pending'],[subset.filter(p=>!map.has(p.key)).length,'rc-count-muted'],[subset.length,'']])tr.append(make('td',String(n),cls));tbody.append(tr);
      }table.append(tbody);stats.append(table);
      const eligible=people.length,answered=people.filter(p=>map.get(p.key)?.respuesta).length,percent=eligible?Math.round(answered/eligible*100):0;
      const progress=make('div',undefined,'rc-report-progress'),caption=make('span',answered+' de '+eligible+' personas respondieron · '+percent+' %'),track=make('div',undefined,'rc-report-track'),bar=make('span');bar.style.width=percent+'%';track.append(bar);progress.append(caption,track);stats.append(progress);
      for(const p of people){const r=map.get(p.key),state=r?(r.respuesta||'pending'):'missing';if((resultSide.value!=='all'&&resultSide.value!==p.side)||(filter!=='all'&&filter!==state)||!norm(p.name).includes(norm(resultSearch.value)))continue;const row=make('div',undefined,'rc-person'),info=make('div',undefined,'rc-person-info');info.append(make('strong',p.name),make('small',(p.side==='novio'?'Novio':'Novia')+' · Original: '+p.original));row.append(info,make('span',state==='si'?'Sí asistiré':state==='no'?'No asistiré':state==='missing'?'Sin enlace':'Sin respuesta','rc-pill rc-'+(state==='missing'?'pending':state)));if(r)row.append(resultMenu(r));resultList.append(row)}
      if(!resultList.children.length)resultList.append(make('p','No hay personas que coincidan con estos filtros.','empty-text'));
      for(const l of links.filter(l=>l.activa)){const members=results.filter(r=>r.enlace_id===l.id).sort((a,b)=>a.posicion-b.posicion);if(!members.length)continue;const row=make('div',undefined,'rc-link-row'),info=make('div');info.append(make('strong',members.map(r=>r.nombre).join(', ')),make('small',' · '+members.filter(r=>r.respuesta).length+'/'+members.length+' respuestas'));row.append(info,button('Copiar',()=>navigator.clipboard.writeText(url(l.token)).catch(()=>prompt('Copia este enlace:',url(l.token)))),button('WhatsApp',()=>window.open('https://wa.me/?text='+encodeURIComponent('¡Confirma tu asistencia a nuestra boda! '+url(l.token)),'_blank','noopener,noreferrer')));linkList.append(row)}
      if(!linkList.children.length)linkList.append(make('p','No hay enlaces activos.','empty-text'));
    }
    async function refresh(){try{const [a,b]=await Promise.all([client.from('reconfirmaciones').select('id,token,activa,creada_at').order('creada_at',{ascending:false}),client.from('reconfirmacion_invitados').select('*')]);if(a.error||b.error)throw a.error||b.error;links=a.data||[];results=b.data||[];people=directory();const eligible=new Set(people.map(p=>p.key));for(const key of selected)if(!eligible.has(key))selected.delete(key);for(const r of results)selected.delete(resultKey(r));renderCreate();renderReport()}catch(e){status.textContent='No se pudieron cargar las reconfirmaciones: '+e.message;reportStatus.textContent=status.textContent}}
    const previous=loadAdminData;let updating=false;loadAdminData=async function(){if(updating)return;updating=true;try{await previous();if(create.classList.contains('active')||report.classList.contains('active'))await refresh()}finally{updating=false}};
    setInterval(()=>{if(!busy&&!updating&&!document.hidden&&!document.getElementById('adminPanel').classList.contains('hidden')&&(create.classList.contains('active')||report.classList.contains('active')))loadAdminData().catch(console.error)},30000);
  }

  setupCreateMode();
  setupCreateFromWeddingList();
  setupCompactInvitationComposer();
  setupDashboardStat();
  setupFilter();
  setupInvitationSideNavigation();
  patchRenderers();
  patchAttendanceDeletionRenderers();
  setupReconfirmation();
  setupPolishedDashboard();
  setupGeneratedShareControls();

  if (!document.getElementById('adminPanel').classList.contains('hidden')) loadAdminData();
})();