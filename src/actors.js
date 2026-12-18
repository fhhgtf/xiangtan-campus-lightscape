import * as THREE from 'three';
import { CAMPUS } from './layout.js';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function block(parent, material, x, y, z, sx, sy, sz) {
  const mesh = new THREE.Mesh(boxGeo, material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function makePerson(scene, x, z, color = 0xd28a56) {
  const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root);
  const shirt = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const pants = new THREE.MeshLambertMaterial({ color: 0x394d51, flatShading: true });
  const skin = new THREE.MeshLambertMaterial({ color: 0xe0b28b, flatShading: true });
  block(root, shirt, 0, 1.15, 0, .62, .78, .38);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.27, 0), skin); head.position.y = 1.77; head.castShadow = true; root.add(head);
  const legs = [-.18, .18].map((x0) => block(root, pants, x0, .48, 0, .22, .72, .25));
  const arms = [-.42, .42].map((x0) => block(root, shirt, x0, 1.18, 0, .19, .66, .22));
  return { root, legs, arms, phase: Math.random() * Math.PI * 2 };
}

export function createActors(scene) {
  const walkers = [makePerson(scene, CAMPUS.gate.x, CAMPUS.gate.z, 0xd29255), makePerson(scene, CAMPUS.gate.x, CAMPUS.gate.z, 0x778ea0)];
  const runners = Array.from({ length: 5 }, (_, i) => makePerson(scene, CAMPUS.track.x, CAMPUS.track.z, [0xe2b267, 0x7ca79b, 0xc47a67, 0x7990b4, 0xc9bf89][i]));
  // Tiny boxy patrol cart follows the campus road ring. Its route samples the broad perimeter roads.
  const vehicle = new THREE.Group(); scene.add(vehicle);
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xe1e7e7, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3c454d, flatShading: true });
  const glass = new THREE.MeshLambertMaterial({ color: 0x78969d, flatShading: true });
  block(vehicle, bodyMat, 0, .85, 0, 3.5, 1.05, 2.1);
  block(vehicle, glass, -.25, 1.55, 0, 1.8, .72, 1.65);
  for (const x of [-1.1, 1.1]) for (const z of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .22, 8), dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .43, z); wheel.castShadow = true; vehicle.add(wheel);
  }
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff513f });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(.42, .2, .42), beaconMat); beacon.position.set(.7, 2.08, 0); vehicle.add(beacon);
  const points = [[-134,-108],[134,-108],[134,96],[-134,96]];
  const route = points.map(([x,z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CurvePath();
  route.forEach((point,i)=>curve.add(new THREE.LineCurve3(point,route[(i+1)%route.length])));
  const cart = { group: vehicle, beacon, curve, distance: .13, state: 'patrol', stateTime: 0, speed: 5.5 / curve.getLength(), pausedForObstacle: false, lastStopZone: -1 };
  function update(t, dt, paused) {
    if (paused) return;
    walkers.forEach((p, i) => {
      const phase = t * 1.1 + p.phase;
      const progress = (t * .012 + i * .48) % 1;
      const x = CAMPUS.gate.x + (i ? 20 : -20);
      const cycle=Math.sin(progress*Math.PI*2);
      const z = CAMPUS.gate.z - 5 + cycle*5;
      p.root.position.set(x, 0, z);
      p.root.rotation.y = -.32;
      p.legs.forEach((leg, j) => { leg.rotation.x = Math.sin(phase + j * Math.PI) * .46; });
      p.arms.forEach((arm, j) => { arm.rotation.x = -Math.sin(phase + j * Math.PI) * .34; });
    });
    runners.forEach((p, i) => {
      const phase = t * .11 + i / runners.length * Math.PI * 2;
      p.root.position.set(CAMPUS.track.x + Math.cos(phase) * 9, 0, CAMPUS.track.z + Math.sin(phase) * 17);
      p.root.rotation.y = Math.atan2(-9*Math.sin(phase),17*Math.cos(phase));
      p.legs.forEach((leg, j) => { leg.rotation.x = Math.sin(t * 7 + i + j * Math.PI) * .55; });
      p.arms.forEach((arm, j) => { arm.rotation.x = -Math.sin(t * 7 + i + j * Math.PI) * .4; });
    });
    cart.stateTime += dt;
    const zone = Math.floor(cart.distance * 12);
    if(zone===4&&cart.lastStopZone!==zone){cart.state='yield';cart.stateTime=0;cart.lastStopZone=zone;}
    if(cart.state==='yield'&&cart.stateTime>=1.5)cart.state='patrol';
    if(zone!==4)cart.lastStopZone=-1;
    cart.distance = (cart.distance + (cart.state==='yield' ? 0 : cart.speed * dt)) % 1;
    const pos = curve.getPointAt(cart.distance), tangent = curve.getTangentAt(cart.distance);
    vehicle.position.copy(pos); vehicle.position.y = .05; vehicle.rotation.y = Math.atan2(tangent.x, tangent.z);
    beacon.visible = cart.state === 'yield' ? Math.floor(t * 5) % 2 === 0 : Math.floor(t * 2) % 2 === 0;
  }
  return { walkers, runners, cart, update };
}
