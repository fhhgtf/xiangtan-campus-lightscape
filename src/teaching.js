import * as THREE from 'three';

// The two teaching buildings are four-wing blocks around open courtyards.
// Their map anchors remain independent; the entrance side faces the shared lane.
export function createTeachingCourtyard({ id, name, position, entranceSide, mats, box, instanced, sign, footprintWidth = 25, footprintDepth = 29 }) {
  const modelWidth = Number(footprintWidth);
  if (!Number.isFinite(modelWidth) || modelWidth < 25) throw new RangeError('Teaching courtyard footprintWidth must be a finite number of at least 25.');
  const modelDepth = Number(footprintDepth);
  if (!Number.isFinite(modelDepth) || modelDepth < 25) throw new RangeError('Teaching courtyard footprintDepth must be a finite number of at least 25.');
  // Add plan width rather than scaling the group. Side wings remain seven
  // units thick; the longer front/rear wings gain window and classroom bays.
  const addedWidth = modelWidth - 25, xOffset = addedWidth / 2;
  const innerWidth = 10 + addedWidth, footprintHalf = modelWidth / 2;
  function columns(original, spacing) {
    if (addedWidth === 0) return original;
    const count = original.length + Math.round(addedWidth / spacing);
    const edge = Math.max(...original.map(Math.abs)) + xOffset;
    return Array.from({ length: count }, (_, i) => -edge + i * edge * 2 / (count - 1));
  }
  const outerWindowXs = columns([-9.5, -5.7, -1.9, 1.9, 5.7, 9.5], 3.8);
  const innerWindowXs = columns([-3.2, 0, 3.2], 3.2);
  const deskXs = columns([-8.7, -4.35, 0, 4.35, 8.7], 4.35);
  const boardXs = columns([-8.5, 0, 8.5], 8.5);
  const partitionXs = addedWidth === 0 ? [-4.35, 4.35] : boardXs.slice(1).map((x, i) => (boardXs[i] + x) / 2);
  const group = new THREE.Group();
  group.name = `${id}-courtyard-model`;
  group.position.set(position.x, 0, position.z);
  group.scale.z = modelDepth / 29;
  const east = entranceSide === 'east', entry = east ? 1 : -1;
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const floorHeight = 3.6, floorBase = .4;
  const depthScale = modelDepth / 29;
  const courtyardBounds = { minX: -5 - xOffset, maxX: 5 + xOffset, minZ: -7*depthScale, maxZ: 7*depthScale };
  group.userData.modelFamily = 'courtyard-teaching';
  group.userData.courtyardBounds = courtyardBounds;
  group.userData.referenceFeatures = {
    floors: 5, openCourtyard: true, entranceSide,
    footprintWidth: modelWidth, footprintDepth: modelDepth, courtyardWidth: innerWidth, courtyardDepth: 14*depthScale,
    outerWindowColumns: outerWindowXs.length, courtyardWindowColumns: innerWindowXs.length,
    classroomDeskColumns: deskXs.length, frontClassroomBays: boardXs.length,
  };
  group.userData.localEnvelope = { minX: -footprintHalf, maxX: footprintHalf, minZ: -modelDepth/2, maxZ: modelDepth/2 };
  group.userData.photoReference = {
    scene: 's02_f / s02_r / s02_l', verified: true,
    features: ['five floors', 'grouped rectangular windows with thick pale frames', 'short red-brick window spandrels', 'red entrance slit screen and side louvers', 'tall white entrance columns'],
  };

  function ring(outerW, outerD, innerW, innerD, y, height) {
    const depth = (outerD - innerD) / 2, width = (outerW - innerW) / 2;
    return [
      { x: 0, y, z: (innerD + depth) / 2, w: outerW, h: height, d: depth },
      { x: 0, y, z: -(innerD + depth) / 2, w: outerW, h: height, d: depth },
      { x: (innerW + width) / 2, y, z: 0, w: width, h: height, d: innerD },
      { x: -(innerW + width) / 2, y, z: 0, w: width, h: height, d: innerD },
    ];
  }
  instanced(group, cube, mats.curb, ring(modelWidth, 29, innerWidth, 14, .17, .34), false).name = `${id}-ring-plinth`;

  const courtyard = new THREE.Group(); courtyard.name = `${id}-courtyard-ground`; group.add(courtyard);
  box(courtyard, 0, .04, 0, 9.8 + addedWidth, .08, 13.8, mats.grass2, false);
  box(courtyard, 0, .105, 0, 1.15, .05, 13.4, mats.curb, false);
  box(courtyard, entry * (2.18 + xOffset / 2), .11, 0, 4.36 + xOffset, .06, 1.25, mats.curb, false);
  // A short set of interior steps connects the low garden path to the arcade.
  const entrySteps = [];
  for (let i = 0; i < 3; i++) entrySteps.push({ x: entry * (3.86 + xOffset + i * .46), y: .08 + (i + 1) * .09, z: 0, w: .48, h: (i + 1) * .18, d: 2.7 });
  instanced(courtyard, cube, mats.concrete, entrySteps, false).name = `${id}-courtyard-entry-steps`;
  box(group, entry * (12.2 + xOffset), .32, 0, .4, .32, 3, mats.concrete, false).name = `${id}-lane-entry-step`;

  const treeSites = [{ x: east ? -2.4 : 2.4, z: -3.7 }, { x: east ? 2.3 : -2.3, z: 3.8 }];
  treeSites.forEach(site => { site.x += Math.sign(site.x) * xOffset / 2; });
  instanced(courtyard, cube, mats.wood, treeSites.map(p => ({ x: p.x, y: 1.02, z: p.z, w: .21, h: 1.88, d: .21 })), false).name = `${id}-courtyard-tree-trunks`;
  const leaf = new THREE.MeshLambertMaterial({ color: east ? 0x648e42 : 0x56823c, flatShading: true });
  instanced(courtyard, new THREE.IcosahedronGeometry(1, 0), leaf, treeSites.map(p => ({ x: p.x, y: 2.66, z: p.z, w: 1.35, h: 1.56, d: 1.35 })), false).name = `${id}-courtyard-trees`;
  const benchXs = [-3.35 - xOffset, 3.35 + xOffset];
  const benches = benchXs.map(x => ({ x, y: .55, z: 0, w: .65, h: .22, d: 2.45 }));
  instanced(courtyard, cube, mats.wood, benches, false).name = `${id}-courtyard-benches`;
  instanced(courtyard, cube, mats.dark, benchXs.flatMap(x => [-.85, .85].map(z => ({ x, y: .29, z, w: .48, h: .42, d: .16 }))), false);

  const floors = [];
  for (let level = 0; level < 5; level++) {
    const floor = new THREE.Group(); floor.position.y = floorBase + level * floorHeight;
    floor.name = `${id}-floor-${level + 1}`; floor.userData.level = level + 1; group.add(floor); floors.push(floor);
    instanced(floor, cube, mats.trim, ring(24 + addedWidth, 28, innerWidth, 14, .11, .22), false).name = `${id}-wing-slabs-${level + 1}`;
    const facade = new THREE.Group(); facade.name = `${id}-facade-${level + 1}`; floor.add(facade); floor.userData.facade = facade;
    const wings = ring(24 + addedWidth, 28, innerWidth, 14, 1.91, 3.38);
    if (level === 0) {
      // Replace one entire side wing with two ends, leaving a genuine passage
      // from the campus lane to the open courtyard on the ground floor.
      const wingIndex = east ? 2 : 3;
      wings.splice(wingIndex, 1,
        { x: entry * (8.5 + xOffset), y: 1.91, z: -4.3, w: 7, h: 3.38, d: 5.4 },
        { x: entry * (8.5 + xOffset), y: 1.91, z: 4.3, w: 7, h: 3.38, d: 5.4 });
    }
    instanced(facade, cube, mats.wall, wings).name = `${id}-solid-wings-${level + 1}`;
    const glass = [], frames = [], spandrels = [], red = [];
    function zWindow(x, z, side, width = 2.35) {
      const surface = z + side * .045;
      glass.push({ x: x - width * .23, y: 2.03, z: surface, w: width * .43, h: 2.03, d: .1 }, { x: x + width * .23, y: 2.03, z: surface, w: width * .43, h: 2.03, d: .1 });
      spandrels.push({ x, y: .60, z: z + side * .055, w: width, h: .60, d: .12 });
      for (const dx of [-width / 2 - .17, 0, width / 2 + .17]) frames.push({ x: x + dx, y: 2.02, z: z + side * .145, w: .17, h: 2.6, d: .22 });
      for (const y of [.82, 3.25]) frames.push({ x, y, z: z + side * .145, w: width + .52, h: .18, d: .22 });
    }
    function xWindow(x, z, side, width = 2.3) {
      const surface = x + side * .045;
      glass.push({ x: surface, y: 2.03, z: z - width * .23, w: .1, h: 2.03, d: width * .43 }, { x: surface, y: 2.03, z: z + width * .23, w: .1, h: 2.03, d: width * .43 });
      spandrels.push({ x: x + side * .055, y: .60, z, w: .12, h: .60, d: width });
      for (const dz of [-width / 2 - .17, 0, width / 2 + .17]) frames.push({ x: x + side * .145, y: 2.02, z: z + dz, w: .22, h: 2.6, d: .17 });
      for (const y of [.82, 3.25]) frames.push({ x: x + side * .145, y, z, w: .22, h: .18, d: width + .52 });
    }
    for (const side of [-1, 1]) {
      for (const x of outerWindowXs) zWindow(x, side * 14, side);
      for (const z of [-11.2, -7.45, -3.73, 0, 3.73, 7.45, 11.2]) {
        if (side === entry && Math.abs(z) < 5) continue;
        xWindow(side * (12 + xOffset), z, side);
      }
      // Courtyard-facing windows make all four internal elevations legible.
      for (const x of innerWindowXs) zWindow(x, side * 7, -side, 1.85);
      for (const z of [-4.7, 0, 4.7]) {
        if (level === 0 && side === entry && z === 0) continue;
        xWindow(side * (5 + xOffset), z, -side, 2.25);
      }
    }
    for (const z of [-3.2, 3.2]) {
      red.push({ x: entry * (12.12 + xOffset), y: 1.91, z, w: .17, h: 3.38, d: 2.1 });
      for (let rib = 0; rib < 13; rib++) red.push({ x: entry * (12.235 + xOffset), y: .36 + rib * .25, z, w: .06, h: .055, d: 2.06 });
    }
    for (const z of [-1.95, 1.95]) frames.push({ x: entry * (12.20 + xOffset), y: 1.8, z, w: .36, h: 3.6, d: .44 });
    if (level > 0) {
      for (const z of [-1.3, -.65, 0, .65, 1.3]) glass.push({ x: entry * (12.10 + xOffset), y: 2.02, z, w: .12, h: 2.4, d: .34 });
      // The real entry has narrow tall openings in a red screen, rather
      // than an ordinary window grid. Keep it attached to each floor so
      // the existing cutaway controller continues to reveal classrooms.
      for (const z of [-1.64, -.98, -.33, .33, .98, 1.64]) red.push({ x: entry * (12.19 + xOffset), y: 1.98, z, w: .18, h: 2.72, d: .22 });
      for (const y of [.55, 3.27]) red.push({ x: entry * (12.19 + xOffset), y, z: 0, w: .18, h: .35, d: 3.5 });
    }
    instanced(facade, cube, mats.glass, glass, false).name = `${id}-window-panes-${level + 1}`;
    instanced(facade, cube, mats.trim, frames, false).name = `${id}-white-window-frames-${level + 1}`;
    instanced(facade, cube, mats.brickLight, spandrels, false);
    instanced(facade, cube, mats.brick, red, false).name = `${id}-red-entry-panels-${level + 1}`;

    const interior = new THREE.Group(); interior.name = `${id}-classrooms-${level + 1}`; interior.visible = false;
    floor.add(interior); floor.userData.interior = interior;
    const desks = [], chairs = [], partitions = [], boardWalls = [], boards = [];
    for (const side of [-1, 1]) {
      for (const x of deskXs) for (const z of [side * 9.25, side * 12.0]) {
        desks.push({ x, y: 1.09, z, w: 1.65, h: .16, d: .95 });
        chairs.push({ x, y: .60, z: z + side * .94, w: 1.0, h: .76, d: .54 });
      }
      for (const z of [-4.7, -1.55, 1.55, 4.7]) {
        desks.push({ x: side * (8.5 + xOffset), y: 1.09, z, w: 1.4, h: .16, d: .95 });
        chairs.push({ x: side * (9.75 + xOffset), y: .60, z, w: .54, h: .76, d: 1.0 });
      }
      for (const x of partitionXs) partitions.push({ x, y: 1.45, z: side * 10.5, w: .16, h: 2.45, d: 6.6 });
      for (const z of [-4.5, 4.5]) partitions.push({ x: side * (8.5 + xOffset), y: 1.45, z, w: 6.6, h: 2.45, d: .16 });
      for (const x of boardXs) {
        boardWalls.push({ x, y: 1.46, z: side * 13.65, w: 3.7, h: 2.48, d: .16 });
        boards.push({ x, y: 1.85, z: side * 13.53, w: 3.15, h: 1.35, d: .08 });
      }
    }
    instanced(interior, cube, mats.wall, partitions, false);
    instanced(interior, cube, mats.wall, boardWalls, false);
    instanced(interior, cube, mats.dark, boards, false);
    instanced(interior, cube, mats.wood, desks, false).name = `${id}-classroom-desks-${level + 1}`;
    const deskLegs = desks.flatMap(desk => [-1, 1].flatMap(sx => [-1, 1].map(sz => ({ x: desk.x + sx * (desk.w / 2 - .18), y: .615, z: desk.z + sz * (desk.d / 2 - .14), w: .1, h: .79, d: .1 }))));
    instanced(interior, cube, mats.dark, deskLegs, false).name = `${id}-classroom-desk-legs-${level + 1}`;
    instanced(interior, cube, mats.glass, chairs, false);
  }

  const roof = new THREE.Group(); roof.name = `${id}-roof-ring`; roof.position.y = floorBase + floorHeight * floors.length; group.add(roof);
  instanced(roof, cube, mats.trim, ring(24.6 + addedWidth, 28.6, innerWidth, 14, .15, .30), true).name = `${id}-open-roof-slabs`;
  const parapets = [
    { x: 0, y: .57, z: -14.21, w: 24.6 + addedWidth, h: .54, d: .18 }, { x: 0, y: .57, z: 14.21, w: 24.6 + addedWidth, h: .54, d: .18 },
    { x: -12.21 - xOffset, y: .57, z: 0, w: .18, h: .54, d: 28.24 }, { x: 12.21 + xOffset, y: .57, z: 0, w: .18, h: .54, d: 28.24 },
    { x: 0, y: .49, z: -6.91, w: innerWidth, h: .38, d: .18 }, { x: 0, y: .49, z: 6.91, w: innerWidth, h: .38, d: .18 },
    { x: -4.91 - xOffset, y: .49, z: 0, w: .18, h: .38, d: 13.64 }, { x: 4.91 + xOffset, y: .49, z: 0, w: .18, h: .38, d: 13.64 },
  ];
  instanced(roof, cube, mats.wall, parapets, false).name = `${id}-courtyard-parapets`;
  const entryTitle = sign(roof, name, entry * (12.40 + xOffset), -.55, 0, 7.9, .79, '#f0f2ef', '#8d6861');
  entryTitle.rotation.y = entry * Math.PI / 2; entryTitle.name = `${id}-entry-title`;
  sign(roof, name, 0, .57, 14.315, 8.6, .50, '#f0f2ef', '#8a969e').name = `${id}-south-title`;

  const controller = {
    group, floors, roof, currentFloor: 0, courtyard, courtyardBounds, footprintWidth: modelWidth, footprintDepth: modelDepth,
    footprint: [[-footprintHalf, -modelDepth/2], [footprintHalf, -modelDepth/2], [footprintHalf, modelDepth/2], [-footprintHalf, modelDepth/2]],
    setFloor(value) {
      const parsed = Number(value), level = Number.isInteger(parsed) && parsed >= 0 && parsed <= floors.length ? parsed : 0;
      controller.currentFloor = level;
      floors.forEach((floor, index) => {
        floor.visible = level === 0 || index === level - 1;
        floor.userData.facade.visible = level === 0;
        floor.userData.interior.visible = level !== 0;
      });
      roof.visible = level === 0;
    },
  };
  controller.setFloor(0);
  return controller;
}
