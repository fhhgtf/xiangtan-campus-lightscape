import * as THREE from 'three';

// The library photographs show a single stone-clad volume, a deep red-brown
// floating eave and a terraced entrance, rather than a raised central tower.
// Dimensions are compressed to fit the existing schematic campus footprint.
export function createLibraryModel({ position, mats, box, instanced, sign }) {
  const group = new THREE.Group();
  group.name = 'library-refined-model';
  group.position.set(position.x, 0, position.z);
  // The entrance, twin stairs and facade title face the southern campus (+Z).
  group.rotation.y = 0;
  group.userData.referenceFeatures = {
    upperWindowRows: 5,
    entrance: 'south-facing recessed entrance and supported terrace',
    roof: 'red-brown projecting eaves with underside lattice',
    localEnvelope: { minX: -21, maxX: 21, minZ: -14.5, maxZ: 14.5 },
  };

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const stone = new THREE.MeshLambertMaterial({ color: 0xaeb8bf, flatShading: true });
  const baseStone = new THREE.MeshLambertMaterial({ color: 0xbcc4c8, flatShading: true });
  const eaveRed = new THREE.MeshLambertMaterial({ color: 0x774a40, flatShading: true });
  const eaveShadow = new THREE.MeshLambertMaterial({ color: 0x583b36, flatShading: true });
  const clerestory = new THREE.MeshLambertMaterial({ color: 0x8799a5, flatShading: true });
  const skylight = new THREE.MeshLambertMaterial({ color: 0xd1dce0, flatShading: true });

  const plaza = box(group, 0, .075, 0, 40, .15, 28.7, mats.curb, false);
  plaza.name = 'library-entrance-plaza';

  // The ground floor is set back behind the upper colonnade. The two solid
  // stone wings carry the entrance terrace while its centre stays recessed.
  const lowerCore = box(group, 0, 1.75, -2.8, 36.8, 3.2, 18.8, baseStone);
  lowerCore.name = 'library-ground-core';
  for (const side of [-1, 1]) {
    box(group, side * 12.2, 1.75, 8.7, 12.3, 3.2, 4.2, baseStone);
  }
  const entrance = box(group, 0, 1.78, 6.65, 8.5, 2.95, .16, mats.dark, false);
  entrance.name = 'library-recessed-entrance';
  const doors = [];
  for (let i = 0; i < 4; i++) {
    doors.push({ x: -2.25 + i * 1.5, y: 1.72, z: 6.77, w: 1.35, h: 2.75, d: .1 });
  }
  instanced(group, cube, mats.glass, doors, false);
  for (const x of [-3.05, -1.5, 0, 1.5, 3.05]) {
    box(group, x, 1.72, 6.86, .1, 2.85, .1, mats.trim, false);
  }

  const terrace = box(group, 0, 3.55, 8.7, 38.4, .4, 4.2, baseStone);
  terrace.name = 'library-entrance-terrace';
  // Nine .4-unit risers meet the platform exactly at y = 3.75. Every tread
  // is a filled block down to the plinth, with no floating step surfaces.
  const steps = [], cheeks = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const height = (i + 1) * .4, z = 14.2 - i * .4;
      steps.push({ x: side * 13.6, y: .15 + height / 2, z, w: 8.4, h: height, d: .4 });
      cheeks.push({ x: side * 18.02, y: .15 + (height + .65) / 2, z, w: .38, h: height + .65, d: .4 });
    }
  }
  instanced(group, cube, baseStone, steps).name = 'library-twin-staircases';
  instanced(group, cube, stone, cheeks).name = 'library-stepped-stair-cheeks';
  box(group, 0, 4.25, 10.68, 18.6, 1, .32, baseStone);
  box(group, 0, 4.81, 10.68, 19, .12, .5, mats.trim, false);
  for (const side of [-1, 1]) {
    box(group, side * 19.02, 4.23, 8.7, .32, .96, 4.2, baseStone);
    box(group, side * 19.02, 4.77, 8.7, .5, .12, 4.2, mats.trim, false);
  }

  const arcade = box(group, 0, 5.15, -1.9, 33.8, 2.8, 16.8, mats.glass, false);
  arcade.name = 'library-setback-reading-hall';
  const columns = [];
  for (const x of [-17.4, -12.4, -7.4, -2.4, 2.4, 7.4, 12.4, 17.4]) {
    columns.push({ x, y: 5.175, z: 9.85, w: .72, h: 2.85, d: .78 });
  }
  for (const side of [-1, 1]) for (const z of [-9.8, -4.8, .2, 5.2]) {
    columns.push({ x: side * 17.9, y: 5.175, z, w: .72, h: 2.85, d: .72 });
  }
  instanced(group, cube, baseStone, columns).name = 'library-ground-colonnade';
  box(group, 0, 6.45, -1.3, 37.8, .3, 22.2, stone);

  const main = box(group, 0, 15.025, -1.3, 37.2, 16.85, 21.8, stone);
  main.name = 'library-main-block';
  const glazing = [], fins = [], upperFrames = [];
  const rowHeights = [8.55, 12, 15.45, 18.9];
  const bays = [-13.5, -8.1, -2.7, 2.7, 8.1, 13.5];
  for (const face of [-1, 1]) {
    const faceZ = face === 1 ? 9.6 : -12.2;
    for (const x of bays) {
      for (const y of rowHeights) {
        for (let pane = 0; pane < 4; pane++) {
          glazing.push({ x: x - 1.44 + pane * .96, y, z: faceZ + face * .075, w: .82, h: 2.5, d: .1 });
        }
        for (const offset of [-1.94, -.97, 0, .97, 1.94]) {
          fins.push({ x: x + offset, y, z: faceZ + face * .2, w: .16, h: 2.8, d: .3 });
        }
        fins.push({ x, y: y - 1.39, z: faceZ + face * .2, w: 4.2, h: .16, d: .3 });
      }
      glazing.push({ x, y: 22.05, z: faceZ + face * .075, w: 4.25, h: 1.85, d: .1 });
      for (const dx of [-2.22, 2.22]) {
        upperFrames.push({ x: x + dx, y: 22.05, z: faceZ + face * .17, w: .17, h: 2, d: .24 });
      }
      upperFrames.push({ x, y: 21.08, z: faceZ + face * .17, w: 4.6, h: .16, d: .24 });
    }
  }

  // Matching side elevations keep the silhouette recognisable from the lake.
  for (const side of [-1, 1]) {
    const sideBays = side === 1 ? [-8.4, -3.7, 1] : [-8.4, -3.7, 1, 5.7];
    for (const z of sideBays) {
      for (const y of rowHeights) {
        for (let pane = 0; pane < 3; pane++) {
          glazing.push({ x: side * 18.675, y, z: z - 1.02 + pane * 1.02, w: .1, h: 2.5, d: .87 });
        }
        for (const dz of [-1.62, -.54, .54, 1.62]) {
          fins.push({ x: side * 18.8, y, z: z + dz, w: .3, h: 2.8, d: .16 });
        }
        fins.push({ x: side * 18.8, y: y - 1.39, z, w: .3, h: .16, d: 3.5 });
      }
      glazing.push({ x: side * 18.675, y: 22.05, z, w: .1, h: 1.85, d: 3.5 });
    }
  }
  instanced(group, cube, mats.glass, glazing, false).name = 'library-window-panes';
  instanced(group, cube, mats.trim, fins, false).name = 'library-pale-window-fins';
  instanced(group, cube, mats.dark, upperFrames, false).name = 'library-top-window-frames';

  const stairBand = box(group, 18.72, 14.99, 8.05, .15, 17.18, 2.5, mats.glass, false);
  stairBand.name = 'library-glazed-stair-band';
  box(group, 17.43, 14.99, 9.705, 1.15, 17.18, .16, mats.glass, false);
  for (const y of [6.55, 9.95, 13.35, 16.75, 20.15, 23.45]) {
    box(group, 18.83, y, 8.05, .12, .15, 2.65, mats.trim, false);
    box(group, 17.43, y, 9.82, 1.3, .15, .1, mats.trim, false);
  }

  // Set-back clerestory supports the canopy. It remains lower and narrower
  // than the main volume, so there is no tower-like mass above the library.
  box(group, 0, 24.36, -1.3, 34, 1.82, 18.8, clerestory, false);
  const roofPosts = [];
  for (const x of [-16.6, -11.1, -5.6, 0, 5.6, 11.1, 16.6]) {
    for (const z of [-10.7, 8.1]) roofPosts.push({ x, y: 24.35, z, w: .24, h: 1.9, d: .24 });
  }
  instanced(group, cube, mats.trim, roofPosts, false);
  const eaves = new THREE.Group();
  eaves.name = 'library-roof-eaves';
  group.add(eaves);
  box(eaves, 0, 25.5, -.4, 41.6, .26, 27.2, eaveRed);
  box(eaves, 0, 25.3, -.4, 41.25, .12, 26.85, eaveShadow, false);
  const rafters = [], crossRafters = [];
  for (let x = -20; x <= 20.01; x += 1.45) {
    rafters.push({ x, y: 25.13, z: -.4, w: .15, h: .22, d: 26.7 });
  }
  for (let z = -13; z <= 12.61; z += 1.35) {
    crossRafters.push({ x: 0, y: 25.02, z, w: 41.1, h: .18, d: .14 });
  }
  instanced(eaves, cube, eaveRed, rafters, false).name = 'library-eave-rafters';
  instanced(eaves, cube, eaveRed, crossRafters, false).name = 'library-eave-lattice';
  box(eaves, 0, 25.71, -1.1, 20.4, .12, 11.2, skylight, false).name = 'library-roof-lightwell';
  for (const x of [-10.3, 10.3]) box(eaves, x, 25.73, -1.1, .18, .14, 11.6, mats.concrete, false);
  for (const z of [-6.8, 4.6]) box(eaves, 0, 25.73, z, 20.8, .14, .18, mats.concrete, false);

  // A short vertical title repeats the actual facade lettering. A local
  // canvas keeps its layout legible without adding an external image asset.
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#aeb8bf'; context.fillRect(0, 0, 128, 512);
  context.fillStyle = '#f0f2ef'; context.font = 'bold 70px "Microsoft YaHei", sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle';
  ['图', '书', '馆'].forEach((character, i) => context.fillText(character, 64, 105 + i * 139));
  const titleTexture = new THREE.CanvasTexture(canvas);
  titleTexture.colorSpace = THREE.SRGBColorSpace;
  titleTexture.magFilter = THREE.NearestFilter;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.4), new THREE.MeshBasicMaterial({ map: titleTexture }));
  title.position.set(-17.1, 19.3, 9.83); title.name = 'library-vertical-title'; group.add(title);

  return group;
}
