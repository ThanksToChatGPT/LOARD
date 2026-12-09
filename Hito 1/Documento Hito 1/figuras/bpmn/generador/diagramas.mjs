// Especificación de los diagramas del rol 3. cx(col) = 110 + 165 * col.

export const asIsCorte = {
  id: 'AsIsCorte', poolName: 'Loard Construcciones', cols: 5.4,
  lanes: [
    { id: 'Lane_SST', name: 'Responsable de SST', h: 135 },
    { id: 'Lane_Residente', name: 'Residente o supervisor', h: 135 },
    { id: 'Lane_Director', name: 'Director de proyectos', h: 140 },
  ],
  nodes: [
    { id: 'A_Inicio', type: 'startEvent', event: 'timer', lane: 'Lane_Residente', col: 0, name: 'Inicio del periodo de corte' },
    { id: 'A_Asignar', type: 'task', lane: 'Lane_Residente', col: 0.75, name: 'Asignar la cuadrilla al frente' },
    { id: 'A_Excel', type: 'task', lane: 'Lane_SST', col: 0.75, name: 'Revisar vigencias en Excel (CB-01)', color: 'alta' },
    { id: 'A_Vigentes', type: 'exclusiveGateway', lane: 'Lane_SST', col: 1.75, name: '¿Todos vigentes?', lpos: 'top' },
    { id: 'A_Cambiar', type: 'task', lane: 'Lane_Residente', col: 1.75, name: 'Cambiar al trabajador vencido' },
    { id: 'A_Enviar', type: 'task', lane: 'Lane_Residente', col: 2.75, name: 'Anotar en papel y\nenviar por WhatsApp\n(CB-02)', color: 'media' },
    { id: 'A_Revisar', type: 'task', lane: 'Lane_Director', col: 3.7, name: 'Revisar el corte en el chat (CB-03)', color: 'media' },
    { id: 'A_Conforme', type: 'exclusiveGateway', lane: 'Lane_Director', col: 4.6, name: '¿Conforme?', lpos: 'bottom' },
    { id: 'A_Corregir', type: 'task', lane: 'Lane_Residente', col: 4.6, name: 'Corregir y reenviar' },
    { id: 'A_Fin', type: 'endEvent', lane: 'Lane_Director', col: 5.4, name: 'Corte aprobado por mensaje' },
  ],
  flows: [
    { from: 'A_Inicio', to: 'A_Asignar' },
    { from: 'A_Asignar', to: 'A_Excel', route: 'v' },
    { from: 'A_Excel', to: 'A_Vigentes' },
    { from: 'A_Vigentes', to: 'A_Cambiar', route: 'v', name: 'No', lx: 14, lw: 24 },
    { from: 'A_Cambiar', to: 'A_Asignar', route: 'left' },
    { from: 'A_Vigentes', to: 'A_Enviar', route: 'hv', name: 'Sí', lw: 24, ly: -11 },
    { from: 'A_Enviar', to: 'A_Revisar', route: 'hv', tx: -22 },
    { from: 'A_Revisar', to: 'A_Conforme' },
    { from: 'A_Conforme', to: 'A_Corregir', route: 'v', name: 'No', lx: 14, lw: 24 },
    { from: 'A_Corregir', to: 'A_Revisar', route: 'lv', tx: 22 },
    { from: 'A_Conforme', to: 'A_Fin', name: 'Sí', lw: 24, ly: -11 },
  ],
};

export const asIsDossier = {
  id: 'AsIsDossier', poolName: 'Loard Construcciones', cols: 5.4,
  external: [{ id: 'Part_Chevron', name: 'Chevron (cliente)', pos: 'top' }],
  lanes: [{ id: 'Lane_Calidad', name: 'Calidad (SIG)', h: 200 }],
  nodes: [
    { id: 'B_Acta', type: 'startEvent', event: 'message', lane: 'Lane_Calidad', col: 0, dy: 28, name: 'Acta de facturación aceptada' },
    { id: 'B_Buscar', type: 'task', lane: 'Lane_Calidad', col: 0.8, dy: 28, name: 'Buscar soportes en Dropbox y correo (CB-04)', color: 'alta' },
    { id: 'B_Transcribir', type: 'task', lane: 'Lane_Calidad', col: 1.8, dy: 28, name: 'Transcribir los informes NDT (CB-05)', color: 'alta' },
    { id: 'B_Armar', type: 'task', lane: 'Lane_Calidad', col: 2.8, dy: 28, name: 'Armar el dossier a mano (CB-06)', color: 'alta' },
    { id: 'B_Completo', type: 'exclusiveGateway', lane: 'Lane_Calidad', col: 3.7, dy: 28, name: '¿Completo?', lpos: 'top' },
    { id: 'B_Entregar', type: 'task', lane: 'Lane_Calidad', col: 4.6, dy: 28, name: 'Entregar el dossier' },
    { id: 'B_Fin', type: 'endEvent', lane: 'Lane_Calidad', col: 5.4, dy: 28, name: 'Dossier entregado' },
  ],
  data: [
    { id: 'D_InformeA', name: 'Informe del laboratorio (PDF)', lane: 'Lane_Calidad', col: 1.8, dy: -62, to: 'B_Transcribir', lpos: 'left' },
  ],
  flows: [
    { from: 'B_Acta', to: 'B_Buscar' },
    { from: 'B_Buscar', to: 'B_Transcribir' },
    { from: 'B_Transcribir', to: 'B_Armar' },
    { from: 'B_Armar', to: 'B_Completo' },
    { from: 'B_Completo', to: 'B_Entregar', name: 'Sí', lw: 24, ly: -11 },
    { from: 'B_Completo', to: 'B_Buscar', route: 'under', d: 20, name: 'No', lx: 12, lw: 24, lseg: 0 },
    { from: 'B_Entregar', to: 'B_Fin' },
  ],
  messages: [
    { from: 'Part_Chevron', to: 'B_Acta', name: 'Acta', lw: 40 },
    { from: 'B_Entregar', to: 'Part_Chevron', name: 'Dossier', lw: 56 },
  ],
};

export const toBeCorte = {
  id: 'ToBeCorte', poolName: 'Loard Construcciones', cols: 5.7,
  lanes: [
    { id: 'Lane_Residente', name: 'Residente o supervisor', h: 140 },
    { id: 'Lane_Sistema', name: 'Sistema Loard', h: 135 },
    { id: 'Lane_Director', name: 'Director de proyectos', h: 135 },
  ],
  nodes: [
    { id: 'C_Inicio', type: 'startEvent', event: 'timer', lane: 'Lane_Residente', col: 0, name: 'Inicio del periodo de corte' },
    { id: 'C_Registrar', type: 'userTask', lane: 'Lane_Residente', col: 0.75, name: 'Registrar actividades, personal y soportes' },
    { id: 'C_Validar', type: 'serviceTask', lane: 'Lane_Sistema', col: 1.8, name: 'Validar habilitación SST y archivos' },
    { id: 'C_ErrSST', type: 'boundaryEvent', attachedTo: 'C_Validar', side: 'top', dx: -32, error: 'Trabajador no habilitado', name: 'Trabajador no habilitado', lpos: 'left', lw: 90, lx: 2 },
    { id: 'C_ErrArchivo', type: 'boundaryEvent', attachedTo: 'C_Validar', side: 'top', dx: 32, error: 'Archivo no válido', name: 'Archivo no válido', lpos: 'right', lw: 80, lx: -4 },
    { id: 'C_Corregir', type: 'userTask', lane: 'Lane_Residente', col: 1.8, name: 'Corregir el formulario' },
    { id: 'C_Guardar', type: 'serviceTask', lane: 'Lane_Sistema', col: 3.1, name: 'Guardar la versión en la bitácora' },
    { id: 'C_Revisar', type: 'userTask', lane: 'Lane_Director', col: 3.1, name: 'Revisar el corte' },
    { id: 'C_Conforme', type: 'exclusiveGateway', lane: 'Lane_Director', col: 4.0, name: '¿Conforme?', lpos: 'bottom' },
    { id: 'C_Observacion', type: 'userTask', lane: 'Lane_Residente', col: 4.0, name: 'Atender la observación' },
    { id: 'C_Visado', type: 'serviceTask', lane: 'Lane_Sistema', col: 4.9, name: 'Registrar el visado en la bitácora' },
    { id: 'C_Fin', type: 'endEvent', lane: 'Lane_Sistema', col: 5.7, name: 'Corte visado' },
  ],
  flows: [
    { from: 'C_Inicio', to: 'C_Registrar' },
    { from: 'C_Registrar', to: 'C_Validar', route: 'vh' },
    { from: 'C_ErrSST', to: 'C_Corregir', route: 'v', error: true },
    { from: 'C_ErrArchivo', to: 'C_Corregir', route: 'v', error: true },
    { from: 'C_Corregir', to: 'C_Registrar', route: 'left', error: true },
    { from: 'C_Validar', to: 'C_Guardar' },
    { from: 'C_Guardar', to: 'C_Revisar', route: 'v' },
    { from: 'C_Revisar', to: 'C_Conforme' },
    { from: 'C_Conforme', to: 'C_Observacion', route: 'v', error: true, name: 'No, devuelto', lx: -46, ly: -88, lw: 84, lh: 18 },
    { from: 'C_Observacion', to: 'C_Guardar', route: 'lv', tx: 22, error: true, name: 'Nueva versión', lw: 90, lh: 16, lseg: 1, lx: -52 },
    { from: 'C_Conforme', to: 'C_Visado', route: 'hv', name: 'Sí', lw: 24, ly: -11 },
    { from: 'C_Visado', to: 'C_Fin' },
  ],
};

export const toBeSST = {
  id: 'ToBeSST', poolName: 'Loard Construcciones', cols: 4.5,
  lanes: [
    { id: 'Lane_SST', name: 'Responsable de SST', h: 135 },
    { id: 'Lane_Sistema', name: 'Sistema Loard', h: 165 },
  ],
  nodes: [
    { id: 'S_Inicio', type: 'startEvent', event: 'timer', lane: 'Lane_SST', col: 0, name: 'Revisión periódica' },
    { id: 'S_Consultar', type: 'userTask', lane: 'Lane_SST', col: 0.75, name: 'Consultar el semáforo' },
    { id: 'S_Calcular', type: 'serviceTask', lane: 'Lane_Sistema', col: 0.75, dy: -22, name: 'Calcular días al vencimiento' },
    { id: 'S_Alerta', type: 'exclusiveGateway', lane: 'Lane_Sistema', col: 1.8, dy: -22, name: '¿Vencido o por vencer?', lpos: 'bottom', lw: 100 },
    { id: 'S_FinSin', type: 'endEvent', lane: 'Lane_Sistema', col: 2.65, dy: -22, name: 'Todos habilitados' },
    { id: 'S_Gestionar', type: 'userTask', lane: 'Lane_SST', col: 1.8, name: 'Gestionar la renovación' },
    { id: 'S_Registrar', type: 'userTask', lane: 'Lane_SST', col: 2.8, name: 'Registrar curso o aptitud' },
    { id: 'S_Guardar', type: 'serviceTask', lane: 'Lane_Sistema', col: 3.7, dy: -22, name: 'Guardar estado y vencimiento' },
    { id: 'S_Fin', type: 'endEvent', lane: 'Lane_Sistema', col: 4.5, dy: -22, name: 'Habilitación al día' },
  ],
  notes: [
    { id: 'N_Bloqueo', lane: 'Lane_Sistema', col: 0.75, dy: 58, w: 210, h: 40, to: 'S_Calcular', text: 'Vencido o No apto: el corte no deja asignarlo.' },
  ],
  flows: [
    { from: 'S_Inicio', to: 'S_Consultar' },
    { from: 'S_Consultar', to: 'S_Calcular', route: 'v' },
    { from: 'S_Calcular', to: 'S_Alerta' },
    { from: 'S_Alerta', to: 'S_Gestionar', route: 'v', name: 'Sí', lx: 14, lw: 24, error: true },
    { from: 'S_Alerta', to: 'S_FinSin', name: 'No', lw: 24, ly: -11 },
    { from: 'S_Gestionar', to: 'S_Registrar' },
    { from: 'S_Registrar', to: 'S_Guardar', route: 'hv' },
    { from: 'S_Guardar', to: 'S_Fin' },
  ],
};

export const toBeDossier = {
  id: 'ToBeDossier', poolName: 'Loard Construcciones', cols: 6.0,
  external: [{ id: 'Part_Chevron', name: 'Chevron (cliente)', pos: 'top' }],
  lanes: [
    { id: 'Lane_Calidad', name: 'Calidad (SIG)', h: 200 },
    { id: 'Lane_Sistema', name: 'Sistema Loard', h: 135 },
    { id: 'Lane_Residente', name: 'Residente o supervisor', h: 140 },
  ],
  nodes: [
    { id: 'K_Acta', type: 'startEvent', event: 'message', lane: 'Lane_Calidad', col: 0, dy: 30, name: 'Acta de facturación aceptada' },
    { id: 'K_Fecha', type: 'userTask', lane: 'Lane_Calidad', col: 0.8, dy: 30, name: 'Registrar la fecha de aceptación' },
    { id: 'K_Plazo', type: 'serviceTask', lane: 'Lane_Sistema', col: 0.8, name: 'Calcular la fecha límite (10 días)' },
    { id: 'K_Cargar', type: 'userTask', lane: 'Lane_Residente', col: 1.7, dy: -12, name: 'Cargar soportes por carpeta' },
    { id: 'K_Validar', type: 'userTask', lane: 'Lane_Calidad', col: 2.6, dy: 30, name: 'Registrar NDT y validar soportes' },
    { id: 'K_Avance', type: 'serviceTask', lane: 'Lane_Sistema', col: 3.5, name: 'Calcular avance y días restantes' },
    { id: 'K_Completo', type: 'exclusiveGateway', lane: 'Lane_Sistema', col: 4.35, name: '¿Todo validado?', lpos: 'top', lw: 96 },
    { id: 'K_Zip', type: 'serviceTask', lane: 'Lane_Sistema', col: 5.2, name: 'Exportar ZIP de seis carpetas' },
    { id: 'K_Entregar', type: 'userTask', lane: 'Lane_Calidad', col: 5.2, dy: 30, name: 'Entregar el dossier a Chevron' },
    { id: 'K_Fin', type: 'endEvent', lane: 'Lane_Calidad', col: 6.0, dy: 30, name: 'Dossier entregado' },
  ],
  data: [
    { id: 'D_InformeB', name: 'Informe del laboratorio (PDF)', lane: 'Lane_Calidad', col: 2.6, dy: -58, to: 'K_Validar', lpos: 'left' },
  ],
  notes: [
    { id: 'N_Alerta', lane: 'Lane_Calidad', x: 110 + 165 * 3.5 + 40 + 60, dy: 40, w: 170, h: 42, to: 'K_Avance', from: 'top', sdx: 40, text: 'Alerta cuando faltan 5 días o menos.' },
  ],
  flows: [
    { from: 'K_Acta', to: 'K_Fecha' },
    { from: 'K_Fecha', to: 'K_Plazo', route: 'v' },
    { from: 'K_Plazo', to: 'K_Cargar', route: 'hv' },
    { from: 'K_Cargar', to: 'K_Validar', route: 'hv' },
    { from: 'K_Validar', to: 'K_Avance', route: 'hv', tx: -20 },
    { from: 'K_Avance', to: 'K_Completo' },
    { from: 'K_Completo', to: 'K_Cargar', route: 'pts', error: true, pts: [['sx', 'sbottom'], ['sx', 'tbottom+22'], ['tx', 'tbottom+22'], ['tx', 'tbottom']], name: 'No', lx: 14, lw: 24, lseg: 0, ly: 30 },
    { from: 'K_Completo', to: 'K_Zip', name: 'Sí', lw: 24, ly: -11 },
    { from: 'K_Zip', to: 'K_Entregar', route: 'v' },
    { from: 'K_Entregar', to: 'K_Fin' },
  ],
  messages: [
    { from: 'Part_Chevron', to: 'K_Acta', name: 'Acta', lw: 40 },
    { from: 'K_Entregar', to: 'Part_Chevron', name: 'Dossier', lw: 56 },
  ],
};
