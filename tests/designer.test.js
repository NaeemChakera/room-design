import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateDesigns } from '../src/designer.js';
import { boxInsidePolygon, boxesOverlap, orientInward } from '../src/geometry.js';
import { STYLES } from '../src/catalog.js';

const rect = (w, h) => orientInward([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]);
const lShape = orientInward([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 5 }, { x: 0, y: 5 }]);
const rooms = {
  rect: { points: rect(4.5, 3.8), openings: [{ type: 'door', wall: 3, t: 0.7, width: 0.85 }, { type: 'window', wall: 0, t: 2.2, width: 1.4 }], height: 2.5 },
  small: { points: rect(3, 3.2), openings: [{ type: 'door', wall: 2, t: 0.6, width: 0.8 }, { type: 'window', wall: 0, t: 1.5, width: 1.0 }], height: 2.5 },
  L: { points: lShape, openings: [{ type: 'door', wall: 5, t: 4, width: 0.9 }, { type: 'window', wall: 0, t: 2.5, width: 1.6 }], height: 2.5 },
};

for (const [rn, room] of Object.entries(rooms)) {
  for (const roomType of ['living', 'bedroom', 'office', 'dining']) {
    test(`${rn} ${roomType}`, () => {
      const ds = generateDesigns(room, { roomType, style: 'scandinavian', seed: 3, iterations: 30 });
      assert.ok(ds.length >= 1);
      const d = ds[0];
      assert.ok(d.items.length >= 3, `only ${d.items.length} items`);
      for (const it of d.items) assert.ok(boxInsidePolygon(it, room.points, 0.01), `${it.type} outside room`);
      const solid = d.items.filter((i) => !i.flat);
      for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
        const a = solid[i], b = solid[j];
        if (a.parent === b.id || b.parent === a.id || (a.parent && a.parent === b.parent)) continue;
        assert.ok(!boxesOverlap(a, b), `${a.type} overlaps ${b.type}`);
      }
      assert.ok(d.wallItems.some((w) => w.type === 'frame' || w.type === 'shelf' || w.type === 'mirror'), 'no wall decor');
      assert.ok(d.items.some((i) => i.type.startsWith('plant')), 'no plants');
      console.log(rn, roomType, 'rating', d.rating, d.metrics, d.items.map((i) => i.type).join(','), '| wall:', d.wallItems.map((w) => w.type).join(','));
    });
  }
}

test('all styles run', () => {
  for (const style of Object.keys(STYLES)) assert.ok(generateDesigns(rooms.rect, { roomType: 'living', style, iterations: 5 }).length);
});

import { naeemBedroom } from '../src/presets.js';
test('naeem keep-furniture', () => {
  const room = naeemBedroom();
  const ds = generateDesigns(room, { roomType: 'bedroom', style: 'scandinavian', keep: true, iterations: 20 });
  const d = ds[0];
  assert.equal(d.items.filter((i) => i.fixed).length, 6);
  assert.ok(d.wallItems.some((w) => w.type === 'bike'));
  console.log('naeem', d.rating, d.metrics, d.items.map((i) => i.type).join(','), '|', d.wallItems.filter((w) => !w.fixed).map((w) => w.type).join(','));
  console.log(d.notes.join('\n'));
});

test('carpet: ticked rug still appears, as a smaller flat-weave', () => {
  const carpet = { ...rooms.rect, floor: { type: 'carpet', color: '#b9ad9a' } };
  for (const roomType of ['bedroom', 'living', 'dining']) {
    const d = generateDesigns(carpet, { roomType, style: 'boho', iterations: 15 })[0];
    const rug = d.items.find((i) => i.type === 'rug');
    assert.ok(rug, `${roomType}: rug on carpet when ticked`);
    assert.ok(rug.w <= 2.0 && rug.d <= 1.5, `${roomType}: flat-weave size`);
    assert.ok(d.notes.some((n) => n.includes('flat-weave')));
  }
  const naeem = generateDesigns(naeemBedroom(), { roomType: 'bedroom', style: 'scandinavian', keep: true, iterations: 10 })[0];
  assert.ok(naeem.items.some((i) => i.type === 'rug'), 'example room on carpet gets its rug');
  const off = generateDesigns(carpet, { roomType: 'bedroom', style: 'boho', iterations: 10, include: ['nightstands'] })[0];
  assert.ok(!off.items.some((i) => i.type === 'rug'), 'no rug when unticked');
});

test('naeem: re-planned frames spread out with breathing room', () => {
  const room = naeemBedroom();
  const d = generateDesigns(room, { roomType: 'bedroom', style: 'scandinavian', keep: true, rethinkGallery: true, iterations: 10 })[0];
  const frames = d.wallItems.filter((w) => w.type === 'frame');
  const walls = new Set(frames.map((f) => f.wall));
  console.log('rethink', frames.map((f) => `${f.wall}:${f.name}`).join(' | '));
  console.log(d.notes.filter((n) => /wall:|Not hung/.test(n)).join('\n'));
  assert.ok(walls.size >= 2, 'frames on at least two walls');
  assert.ok(frames.length < 10, 'not every frame hung');
  assert.ok(d.wallItems.some((w) => (w.type === 'shelf' || w.type === 'mirror') && w.group === 'Your frames'), 'non-frame element mixed in');
  console.log('feng shui', d.fengShui.score, d.fengShui.checks.map((c) => `${c.status}:${c.title}`).join(' | '));
});

test('feng shui mode avoids coffin position for a fresh bedroom', () => {
  for (const r of Object.values(rooms)) {
    const d = generateDesigns(r, { roomType: 'bedroom', style: 'japandi', fengShui: true, iterations: 30 })[0];
    const bad = d.fengShui.checks.filter((c) => c.status === 'bad').map((c) => c.title);
    console.log('fs', d.fengShui.score, bad);
    assert.ok(!bad.includes('Feet point at the door ("coffin position")'));
  }
});

test('include picker: closet means no wardrobe; bedroom gets dresser + desk with laptop', () => {
  const room = { ...rooms.rect, openings: [...rooms.rect.openings, { type: 'door', swing: 'none', label: 'Closet', wall: 1, t: 0.6, width: 0.8 }] };
  const d = generateDesigns(room, { roomType: 'bedroom', style: 'scandinavian', iterations: 20 })[0];
  const types = d.items.map((i) => i.type);
  assert.ok(!types.includes('wardrobe'), 'no wardrobe with a closet');
  assert.ok(types.includes('dresser') && types.includes('desk'), 'dresser and desk');
  assert.ok(d.topItems.some((t) => t.type === 'laptop'), 'laptop on desk');
  const none = generateDesigns(room, { roomType: 'bedroom', style: 'scandinavian', iterations: 10, include: ['nightstands'] })[0];
  assert.ok(!none.items.some((i) => ['desk', 'dresser', 'rug'].includes(i.type) || i.type.startsWith('plant')), 'only chosen items');
  assert.ok(!none.wallItems.some((w) => w.type === 'frame' || w.type === 'shelf'), 'no frames/shelves when unchecked');
  const noCloset = generateDesigns(rooms.rect, { roomType: 'bedroom', style: 'scandinavian', iterations: 20 })[0];
  console.log('no closet:', noCloset.items.map((i) => i.type).join(','));
});

test('wardrobe & bathroom doors, one big plant', () => {
  const room = { ...rooms.rect, openings: [...rooms.rect.openings, { type: 'door', kind: 'wardrobe', swing: 'slide', label: 'Wardrobe', wall: 2, t: 2.6, width: 1.5 }, { type: 'door', kind: 'bathroom', wall: 0, t: 0.6, width: 0.75 }] };
  const ds = generateDesigns(room, { roomType: 'bedroom', style: 'boho', iterations: 30, include: ['dresser', 'desk', 'laptop', 'nightstands', 'plants', 'lighting', 'wardrobe', 'frames'] });
  const d = ds[0];
  assert.ok(!d.items.some((i) => i.type === 'wardrobe'), 'built-in wardrobe doors replace a wardrobe');
  for (const x of ds) assert.ok(x.items.filter((i) => i.type === 'plantLarge').length <= 1, 'max one large plant');
  const boho = generateDesigns(rooms.L, { roomType: 'living', style: 'afrohemian', iterations: 20 });
  for (const x of boho) assert.ok(x.items.filter((i) => i.type === 'plantLarge').length <= 1, 'max one large plant (living)');
});

test('at most two floor plants', () => {
  for (const [rt, style] of [['living', 'afrohemian'], ['bedroom', 'boho'], ['dining', 'boho'], ['office', 'boho']]) {
    for (const d of generateDesigns(rooms.L, { roomType: rt, style, iterations: 15 })) {
      assert.ok(d.items.filter((i) => i.type === 'plantLarge' || i.type === 'plantMedium').length <= 2, rt);
    }
  }
});

import { PRESETS } from '../src/presets.js';
test('bedroom presets: two bedside cabinets, desk + laptop, no surprise bench, lamps clear of plants', () => {
  for (const k of ['bed_small', 'bed_std', 'bed_kid', 'bed_primary', 'bed_dorm']) {
    for (const fengShui of [false, true]) {
      const d = generateDesigns(PRESETS[k].make(), { roomType: 'bedroom', style: 'scandinavian', iterations: 70, fengShui })[0];
      const n = (t) => d.items.filter((i) => i.type === t).length;
      assert.equal(n('nightstand'), 2, `${k}: two bedside cabinets`);
      assert.equal(n('desk'), 1, `${k}: desk`);
      assert.ok(d.topItems.some((t) => t.type === 'laptop'), `${k}: laptop`);
      assert.equal(n('bench'), 0, `${k}: no bench unless chosen`);
      for (const pl of d.topItems.filter((t) => t.type === 'plantSmall')) {
        for (const l of d.topItems.filter((t) => t.type === 'tableLamp' || t.type === 'deskLamp')) {
          assert.ok(Math.hypot(l.x - pl.x, l.y - pl.y) >= 0.2, `${k}: plant clear of lamp`);
        }
      }
    }
  }
  const withBench = generateDesigns(PRESETS.bed_primary.make(), { roomType: 'bedroom', style: 'scandinavian', iterations: 20, include: ['nightstands', 'bench'] })[0];
  assert.equal(withBench.items.filter((i) => i.type === 'bench').length, 1, 'bench when chosen');
});

test('no ceiling-hung plants', () => {
  for (const rt of ['living', 'bedroom', 'office', 'dining']) {
    for (const style of ['boho', 'afrohemian', 'scandinavian']) {
      for (const d of generateDesigns(rooms.L, { roomType: rt, style, iterations: 10 })) {
        assert.ok(!d.topItems.some((t) => t.type === 'plantHanging'), `${rt}/${style}`);
      }
    }
  }
  const ex = generateDesigns(naeemBedroom(), { roomType: 'bedroom', style: 'boho', keep: true, iterations: 10 })[0];
  assert.ok(!ex.topItems.some((t) => t.type === 'plantHanging'));
});

test('alternative layouts move the main piece and are ordered by rating', () => {
  for (const k of ['bed_primary', 'liv_std', 'office_std']) {
    const p = PRESETS[k];
    const ds = generateDesigns(p.make(), { roomType: p.roomType, style: 'scandinavian', iterations: 70 });
    const main = ds.map((d) => d.items.find((i) => ['bed', 'sofa', 'loveseat', 'desk'].includes(i.type)));
    const spots = new Set(main.map((a) => `${Math.round(a.x / 0.75)},${Math.round(a.y / 0.75)},${Math.round(a.theta / (Math.PI / 2))}`));
    assert.ok(spots.size >= 3, `${k}: main piece in at least 3 different spots (${spots.size})`);
    for (let i = 1; i < ds.length; i++) assert.ok(ds[i - 1].rating >= ds[i].rating, `${k}: best first`);
  }
});
