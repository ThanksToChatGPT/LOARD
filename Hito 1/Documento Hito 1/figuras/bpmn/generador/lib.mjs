// Generador de BPMN 2.0 con DI a partir de una especificación compacta (carril + columna).
// Produce XML válido para bpmn.io / Camunda Modeler, con colores de mapa de calor.

const SIZE = {
  task: [130, 84], userTask: [130, 84], serviceTask: [130, 84], sendTask: [130, 84],
  startEvent: [36, 36], endEvent: [36, 36], intermediateCatchEvent: [36, 36],
  exclusiveGateway: [50, 50], parallelGateway: [50, 50],
  boundaryEvent: [36, 36], dataObjectReference: [36, 50],
};

export const COLOR = {
  alta: { fill: '#F6D3CD', stroke: '#9F2A16' },
  media: { fill: '#FBE7C6', stroke: '#9A5B10' },
  sistema: { fill: '#DCE6EF', stroke: '#183653' },
  usuario: { fill: '#FFFFFF', stroke: '#183653' },
  error: { fill: '#FFFFFF', stroke: '#9F2A16' },
  neutro: { fill: '#FFFFFF', stroke: '#183653' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');

export function build(spec) {
  const POOL_HDR = 30, LANE_HDR = 30, PAD = 20;
  const colW = spec.colW ?? 165;
  const x0 = POOL_HDR + LANE_HDR + PAD + 30;
  const cx = (col) => x0 + col * colW;
  const width = spec.width ?? Math.round(cx(spec.cols) + (spec.tail ?? 95));

  // Pools externos (colapsados) arriba o abajo del pool principal.
  const ext = spec.external ?? [];
  let y = 0;
  const pools = {};
  const EH = spec.extH ?? 50, EG = spec.extGap ?? 30;
  for (const p of ext.filter((e) => e.pos === 'top')) { pools[p.id] = { ...p, x: 0, y, w: width, h: EH }; y += EH + EG; }
  const mainY = y;
  const lanes = {};
  for (const l of spec.lanes) { lanes[l.id] = { ...l, x: POOL_HDR, y, w: width - POOL_HDR, h: l.h ?? 140 }; y += lanes[l.id].h; }
  const mainH = y - mainY;
  for (const p of ext.filter((e) => e.pos === 'bottom')) { y += EG; pools[p.id] = { ...p, x: 0, y, w: width, h: EH }; y += EH; }
  const height = y;

  // Nodos
  const nodes = {};
  for (const n of spec.nodes) {
    if (n.type === 'boundaryEvent') continue;
    const [w, h] = SIZE[n.type];
    const lane = lanes[n.lane];
    const ncx = n.x ?? cx(n.col);
    const ncy = lane.y + lane.h / 2 + (n.dy ?? 0);
    nodes[n.id] = { ...n, w, h, x: Math.round(ncx - w / 2), y: Math.round(ncy - h / 2), cx: ncx, cy: ncy };
  }
  for (const n of spec.nodes.filter((m) => m.type === 'boundaryEvent')) {
    const host = nodes[n.attachedTo];
    const ncx = host.cx + (n.dx ?? 0);
    const ncy = n.side === 'bottom' ? host.y + host.h : host.y;
    nodes[n.id] = { ...n, w: 36, h: 36, x: Math.round(ncx - 18), y: Math.round(ncy - 18), cx: ncx, cy: ncy };
  }
  const B = (n) => ({ left: n.x, right: n.x + n.w, top: n.y, bottom: n.y + n.h, cx: n.cx, cy: n.cy });

  function route(f) {
    const s = B(nodes[f.from]), t = B(nodes[f.to]);
    const r = f.route ?? 'h';
    const sx = s.cx + (f.sx ?? 0), sy = s.cy + (f.sy ?? 0), tx = t.cx + (f.tx ?? 0), ty = t.cy + (f.ty ?? 0);
    const d = f.d ?? 28;
    switch (r) {
      case 'h': return [[s.right, sy], [t.left, sy]];
      case 'left': return [[s.left, sy], [t.right, sy]];
      case 'v': return sy < t.cy ? [[sx, s.bottom], [sx, t.top]] : [[sx, s.top], [sx, t.bottom]];
      case 'hv': return [[s.right, sy], [tx, sy], [tx, ty > sy ? t.top : t.bottom]];
      case 'vh': return [[sx, ty > s.cy ? s.bottom : s.top], [sx, ty], [t.left, ty]];
      case 'vhr': return [[sx, ty > s.cy ? s.bottom : s.top], [sx, ty], [t.right, ty]];
      case 'lv': return [[s.left, sy], [tx, sy], [tx, ty > sy ? t.top : t.bottom]];
      case 'over': return [[sx, s.top], [sx, s.top - d], [tx, s.top - d], [tx, t.top]];
      case 'under': return [[sx, s.bottom], [sx, s.bottom + d], [tx, s.bottom + d], [tx, t.bottom]];
      case 'pts': {
        const ref = { sx, tx, sy, ty, stop: s.top, sbottom: s.bottom, ttop: t.top, tbottom: t.bottom, sleft: s.left, sright: s.right, tleft: t.left, tright: t.right };
        const val = (v) => {
          if (typeof v === 'number') return v;
          const m = String(v).match(/^([a-z]+)([+-]\d+)?$/);
          return ref[m[1]] + Number(m[2] ?? 0);
        };
        return f.pts.map(([a, b]) => [val(a), val(b)]);
      }
      default: throw new Error('ruta ' + r);
    }
  }

  const flows = spec.flows.map((f, i) => ({ id: f.id ?? `Flow_${i + 1}`, ...f, wp: route(f) }));
  const msgs = (spec.messages ?? []).map((m, i) => {
    const id = m.id ?? `Msg_${i + 1}`;
    const isPoolSrc = !!pools[m.from];
    const pool = pools[isPoolSrc ? m.from : m.to];
    const node = B(nodes[isPoolSrc ? m.to : m.from]);
    const x = node.cx + (m.dx ?? 0);
    const poolEdge = pool.pos === 'top' ? pool.y + pool.h : pool.y;
    const nodeEdge = pool.pos === 'top' ? node.top : node.bottom;
    const wp = isPoolSrc ? [[x, poolEdge], [x, nodeEdge]] : [[x, nodeEdge], [x, poolEdge]];
    return { ...m, id, wp };
  });

  // Elementos de datos y anotaciones
  const datas = (spec.data ?? []).map((dd) => {
    const lane = lanes[dd.lane];
    const ncx = dd.x ?? cx(dd.col), ncy = lane.y + lane.h / 2 + (dd.dy ?? 0);
    return { ...dd, w: 36, h: 50, x: Math.round(ncx - 18), y: Math.round(ncy - 25), cx: ncx, cy: ncy };
  });
  const notes = (spec.notes ?? []).map((nn) => {
    const lane = lanes[nn.lane];
    const ncx = nn.x ?? cx(nn.col), ncy = lane.y + lane.h / 2 + (nn.dy ?? 0);
    return { ...nn, x: Math.round(ncx - nn.w / 2), y: Math.round(ncy - nn.h / 2), cx: ncx, cy: ncy };
  });

  // ---------- XML ----------
  const P = spec.id;
  const procId = `Process_${P}`;
  const out = [];
  out.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  out.push(`<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:bioc="http://bpmn.io/schema/bpmn/biocolor/1.0" xmlns:color="http://www.omg.org/spec/BPMN/non-normative/color/1.0" id="Defs_${P}" targetNamespace="http://loard.co/bpmn" exporter="Loard (rol 3)" exporterVersion="1.0">`);
  const errs = [...new Set(spec.nodes.filter((n) => n.error).map((n) => n.error))];
  errs.forEach((e, i) => out.push(`  <bpmn:error id="Error_${i + 1}" name="${esc(e)}" errorCode="E${i + 1}" />`));
  const msgDefs = [...new Set(spec.nodes.filter((n) => n.event === 'message').map((n) => n.name))];
  msgDefs.forEach((m, i) => out.push(`  <bpmn:message id="Message_${i + 1}" name="${esc(m)}" />`));

  out.push(`  <bpmn:collaboration id="Collab_${P}">`);
  out.push(`    <bpmn:participant id="Part_${P}" name="${esc(spec.poolName)}" processRef="${procId}" />`);
  for (const p of Object.values(pools)) out.push(`    <bpmn:participant id="${p.id}" name="${esc(p.name)}" />`);
  for (const m of msgs) out.push(`    <bpmn:messageFlow id="${m.id}" ${m.name ? `name="${esc(m.name)}" ` : ''}sourceRef="${m.from}" targetRef="${m.to}" />`);
  out.push(`  </bpmn:collaboration>`);

  out.push(`  <bpmn:process id="${procId}" isExecutable="false">`);
  out.push(`    <bpmn:laneSet id="LaneSet_${P}">`);
  for (const l of Object.values(lanes)) {
    out.push(`      <bpmn:lane id="${l.id}" name="${esc(l.name)}">`);
    for (const n of Object.values(nodes)) {
      const laneOf = n.type === 'boundaryEvent' ? nodes[n.attachedTo].lane : n.lane;
      if (laneOf === l.id) out.push(`        <bpmn:flowNodeRef>${n.id}</bpmn:flowNodeRef>`);
    }
    out.push(`      </bpmn:lane>`);
  }
  out.push(`    </bpmn:laneSet>`);
  const inc = (id) => flows.filter((f) => f.to === id).map((f) => `      <bpmn:incoming>${f.id}</bpmn:incoming>`);
  const outg = (id) => flows.filter((f) => f.from === id).map((f) => `      <bpmn:outgoing>${f.id}</bpmn:outgoing>`);
  for (const n of Object.values(nodes)) {
    const attrs = [`id="${n.id}"`];
    if (n.name) attrs.push(`name="${esc(n.name)}"`);
    if (n.type === 'boundaryEvent') attrs.push(`attachedToRef="${n.attachedTo}"`);
    const body = [...inc(n.id), ...outg(n.id)];
    if (n.event === 'timer') body.push(`      <bpmn:timerEventDefinition id="Timer_${n.id}" />`);
    if (n.event === 'message') body.push(`      <bpmn:messageEventDefinition id="MsgDef_${n.id}" messageRef="Message_${msgDefs.indexOf(n.name) + 1}" />`);
    if (n.error) body.push(`      <bpmn:errorEventDefinition id="ErrDef_${n.id}" errorRef="Error_${errs.indexOf(n.error) + 1}" />`);
    const din = datas.filter((dd) => dd.to === n.id);
    for (const dd of din) {
      body.push(`      <bpmn:property id="Prop_${dd.id}" name="__targetRef_placeholder" />`);
      body.push(`      <bpmn:dataInputAssociation id="DIA_${dd.id}"><bpmn:sourceRef>${dd.id}</bpmn:sourceRef><bpmn:targetRef>Prop_${dd.id}</bpmn:targetRef></bpmn:dataInputAssociation>`);
    }
    out.push(`    <bpmn:${n.type} ${attrs.join(' ')}>`);
    out.push(...body);
    out.push(`    </bpmn:${n.type}>`);
  }
  for (const f of flows) out.push(`    <bpmn:sequenceFlow id="${f.id}" ${f.name ? `name="${esc(f.name)}" ` : ''}sourceRef="${f.from}" targetRef="${f.to}" />`);
  for (const dd of datas) {
    out.push(`    <bpmn:dataObjectReference id="${dd.id}" name="${esc(dd.name)}" dataObjectRef="DO_${dd.id}" />`);
    out.push(`    <bpmn:dataObject id="DO_${dd.id}" />`);
  }
  for (const nn of notes) {
    out.push(`    <bpmn:textAnnotation id="${nn.id}"><bpmn:text>${esc(nn.text)}</bpmn:text></bpmn:textAnnotation>`);
    out.push(`    <bpmn:association id="Assoc_${nn.id}" sourceRef="${nn.to}" targetRef="${nn.id}" />`);
  }
  out.push(`  </bpmn:process>`);

  // ---------- DI ----------
  const col = (c) => (c ? ` bioc:stroke="${c.stroke}" bioc:fill="${c.fill}" color:background-color="${c.fill}" color:border-color="${c.stroke}"` : '');
  const bounds = (b) => `<dc:Bounds x="${Math.round(b.x)}" y="${Math.round(b.y)}" width="${Math.round(b.w)}" height="${Math.round(b.h)}" />`;
  const wps = (wp) => wp.map(([a, b]) => `<di:waypoint x="${Math.round(a)}" y="${Math.round(b)}" />`).join('');
  out.push(`  <bpmndi:BPMNDiagram id="Diagram_${P}">`);
  out.push(`    <bpmndi:BPMNPlane id="Plane_${P}" bpmnElement="Collab_${P}">`);
  out.push(`      <bpmndi:BPMNShape id="Part_${P}_di" bpmnElement="Part_${P}" isHorizontal="true">${bounds({ x: 0, y: mainY, w: width, h: mainH })}</bpmndi:BPMNShape>`);
  for (const l of Object.values(lanes)) out.push(`      <bpmndi:BPMNShape id="${l.id}_di" bpmnElement="${l.id}" isHorizontal="true">${bounds(l)}</bpmndi:BPMNShape>`);
  for (const p of Object.values(pools)) out.push(`      <bpmndi:BPMNShape id="${p.id}_di" bpmnElement="${p.id}" isHorizontal="true"${col(COLOR.neutro)}>${bounds(p)}</bpmndi:BPMNShape>`);

  for (const n of Object.values(nodes)) {
    let c = COLOR[n.color] ?? (n.type === 'serviceTask' ? COLOR.sistema : n.type === 'boundaryEvent' ? COLOR.error : COLOR.neutro);
    const isTask = /task/i.test(n.type);
    let label = '';
    if (!isTask && n.name) {
      const lw = n.lw ?? 104, lh = n.lh ?? 34;
      let lx = n.cx - lw / 2, ly;
      const pos = n.lpos ?? (n.type.includes('Gateway') ? 'top' : 'bottom');
      if (pos === 'top') ly = n.y - lh - 4;
      else if (pos === 'bottom') ly = n.y + n.h + 4;
      else if (pos === 'left') { lx = n.x - lw - 6; ly = n.cy - lh / 2; }
      else if (pos === 'right') { lx = n.x + n.w + 6; ly = n.cy - lh / 2; }
      label = `<bpmndi:BPMNLabel>${bounds({ x: lx + (n.lx ?? 0), y: ly + (n.ly ?? 0), w: lw, h: lh })}</bpmndi:BPMNLabel>`;
    }
    const marker = n.type === 'exclusiveGateway' ? ' isMarkerVisible="true"' : '';
    out.push(`      <bpmndi:BPMNShape id="${n.id}_di" bpmnElement="${n.id}"${marker}${col(c)}>${bounds(n)}${label}</bpmndi:BPMNShape>`);
  }
  for (const dd of datas) {
    const lw = dd.lw ?? 96, lh = dd.lh ?? 30;
    const lpos = dd.lpos ?? 'left';
    const lb = lpos === 'left' ? { x: dd.x - lw - 6, y: dd.cy - lh / 2, w: lw, h: lh }
      : lpos === 'right' ? { x: dd.x + dd.w + 6, y: dd.cy - lh / 2, w: lw, h: lh }
      : { x: dd.cx - lw / 2, y: dd.y + dd.h + 3, w: lw, h: lh };
    out.push(`      <bpmndi:BPMNShape id="${dd.id}_di" bpmnElement="${dd.id}"${col(COLOR.neutro)}>${bounds(dd)}<bpmndi:BPMNLabel>${bounds(lb)}</bpmndi:BPMNLabel></bpmndi:BPMNShape>`);
  }
  for (const nn of notes) out.push(`      <bpmndi:BPMNShape id="${nn.id}_di" bpmnElement="${nn.id}"${col(COLOR.neutro)}>${bounds(nn)}</bpmndi:BPMNShape>`);

  for (const f of flows) {
    const c = f.error ? COLOR.error : null;
    let label = '';
    if (f.name) {
      const [a, b] = f.wp[f.lseg ?? 0], [p, q] = f.wp[(f.lseg ?? 0) + 1];
      const mx = (a + p) / 2 + (f.lx ?? 0), my = (b + q) / 2 + (f.ly ?? 0);
      const lw = f.lw ?? 90, lh = f.lh ?? 28;
      label = `<bpmndi:BPMNLabel>${bounds({ x: mx - lw / 2, y: my - lh / 2, w: lw, h: lh })}</bpmndi:BPMNLabel>`;
    }
    out.push(`      <bpmndi:BPMNEdge id="${f.id}_di" bpmnElement="${f.id}"${c ? ` bioc:stroke="${c.stroke}" color:border-color="${c.stroke}"` : ''}>${wps(f.wp)}${label}</bpmndi:BPMNEdge>`);
  }
  for (const m of msgs) {
    let label = '';
    if (m.name) {
      const [a, b] = m.wp[0], [p, q] = m.wp[1];
      const lw = m.lw ?? 80, lh = 28;
      label = `<bpmndi:BPMNLabel>${bounds({ x: (a + p) / 2 + 6 + (m.lx ?? 0), y: (b + q) / 2 - lh / 2, w: lw, h: lh })}</bpmndi:BPMNLabel>`;
    }
    out.push(`      <bpmndi:BPMNEdge id="${m.id}_di" bpmnElement="${m.id}">${wps(m.wp)}${label}</bpmndi:BPMNEdge>`);
  }
  for (const dd of datas) {
    const t = B(nodes[dd.to]);
    const wp = dd.wp ?? (Math.abs(dd.cx - t.cx) < 12 ? [[dd.cx, dd.y + dd.h], [dd.cx, t.top]] : [[dd.x + dd.w, dd.cy], [t.left, t.top + 12]]);
    out.push(`      <bpmndi:BPMNEdge id="DIA_${dd.id}_di" bpmnElement="DIA_${dd.id}">${wps(wp)}</bpmndi:BPMNEdge>`);
  }
  for (const nn of notes) {
    const s = B(nodes[nn.to]);
    const ax = s.cx + (nn.sdx ?? 0);
    const wp = nn.wp ?? (nn.from === 'top' ? [[ax, s.top], [ax, nn.y + nn.h]] : [[ax, s.bottom], [ax, nn.y]]);
    out.push(`      <bpmndi:BPMNEdge id="Assoc_${nn.id}_di" bpmnElement="Assoc_${nn.id}">${wps(wp)}</bpmndi:BPMNEdge>`);
  }
  out.push(`    </bpmndi:BPMNPlane>`);
  out.push(`  </bpmndi:BPMNDiagram>`);
  out.push(`</bpmn:definitions>`);
  return { xml: out.join('\n'), width, height };
}
