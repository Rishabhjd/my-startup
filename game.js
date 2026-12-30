import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const canvas = document.querySelector('#game');
const cinematic = document.querySelector('#cinematic');
const hud = document.querySelector('#hud');
const pause = document.querySelector('#pause');
const complete = document.querySelector('#complete');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x82b9d7);
scene.fog = new THREE.FogExp2(0x91bdd0, 0.006);
scene.background = new THREE.Color(0xaed2dc);
scene.fog = new THREE.FogExp2(0xb8d5da, 0.009);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 250);
camera.position.set(0, 2.1, 12);

scene.add(new THREE.HemisphereLight(0xc9e2ff, 0x58704a, 1.7));
const sunLight = new THREE.DirectionalLight(0xfff1cf, 3.2);
sunLight.position.set(-28, 38, 18);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -55;
sunLight.shadow.camera.right = 55;
sunLight.shadow.camera.top = 55;
sunLight.shadow.camera.bottom = -55;
scene.add(sunLight);

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(3.8, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff4bd })
);
sun.position.set(-42, 38, -75);
scene.add(sun);

const referenceTexture = new THREE.TextureLoader().load('./assets/forest-reference.webp');
referenceTexture.colorSpace = THREE.SRGBColorSpace;
const referenceBackdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 101),
  new THREE.MeshBasicMaterial({ map: referenceTexture, depthWrite: false, fog: false })
);
referenceBackdrop.position.set(0, 48, -145);
referenceBackdrop.renderOrder = -100;
referenceBackdrop.visible = false;
scene.add(referenceBackdrop);

new RGBELoader().load('./assets/autumn_forest_01_2k.hdr', texture => {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = texture;
  scene.environment = texture;
});

const orangeLight = new THREE.PointLight(0xff6338, 18, 35);
orangeLight.position.set(-12, 5, -18);
scene.add(orangeLight);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x557c35, roughness: 0.98 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Natural clearing and pond inspired by the forest-wetland reference.
const pond = new THREE.Mesh(
  new THREE.CircleGeometry(1, 48),
  new THREE.MeshPhysicalMaterial({
    color: 0x315f66,
    roughness: 0.18,
    metalness: 0.12,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15
  })
);
pond.scale.set(15, 8, 1);
pond.rotation.x = -Math.PI / 2;
pond.position.set(7, .055, -38);
pond.receiveShadow = true;
pond.name = 'pond';
scene.add(pond);

for (let i = 0; i < 180; i++) {
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(.035 + Math.random() * .025, .45 + Math.random() * .7, 5),
    new THREE.MeshStandardMaterial({ color: i % 3 ? 0x4d7438 : 0x73924d, roughness: 1 })
  );
  const angle = Math.random() * Math.PI * 2;
  const radius = 12 + Math.random() * 36;
  blade.position.set(Math.cos(angle) * radius, blade.geometry.parameters.height / 2, -35 + Math.sin(angle) * radius);
  blade.rotation.z = (Math.random() - .5) * .18;
  blade.name = 'marshGrass';
  scene.add(blade);
}

for (let i = 0; i < 38; i++) {
  const reed = new THREE.Mesh(
    new THREE.CylinderGeometry(.018, .025, 1.4 + Math.random() * 1.1, 5),
    new THREE.MeshStandardMaterial({ color: 0x6f7438, roughness: 1 })
  );
  const angle = Math.random() * Math.PI * 2;
  const radius = 8 + Math.random() * 9;
  reed.position.set(7 + Math.cos(angle) * radius * 1.35, .9, -38 + Math.sin(angle) * radius);
  reed.name = 'reeds';
  scene.add(reed);
}

for (let i = 0; i < 24; i++) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(.25 + Math.random() * .55, 1),
    new THREE.MeshStandardMaterial({ color: 0x77766d, roughness: 1 })
  );
  rock.scale.y = .45 + Math.random() * .35;
  const angle = Math.random() * Math.PI * 2;
  const radius = 18 + Math.random() * 26;
  rock.position.set(Math.cos(angle) * radius, .25, -38 + Math.sin(angle) * radius);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.name = 'forestRock';
  scene.add(rock);
}

function box(parent, size, position, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Urban street: asphalt, curbs, sidewalks, lane markings, and a crosswalk.
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 100),
  new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: .93 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = .012;
road.receiveShadow = true;
road.name = 'urbanRoad';
scene.add(road);

for (const x of [-7.2, 7.2]) {
  const curb = box(scene, [1.05, .18, 100], [x, .09, -50], new THREE.MeshStandardMaterial({ color: 0xaaa9a1, roughness: .9 }));
  const walk = box(scene, [.22, .12, 100], [x + (x < 0 ? -.58 : .58), .17, -50], new THREE.MeshStandardMaterial({ color: 0xc8c7c0, roughness: .9 }));
  curb.name = walk.name = 'urbanRoad';
}

for (let z = 8; z > -92; z -= 8) {
  box(scene, [.13, .02, 3.8], [0, .025, z], new THREE.MeshBasicMaterial({ color: 0xe2c875 }));
}
for (let x = -5.5; x < 6; x += 2.2) {
  box(scene, [1.15, .025, .12], [x, .028, -6], new THREE.MeshBasicMaterial({ color: 0xe8e8df }));
}

function makeBuilding(x, z, width, depth, height, accent = 0x788087) {
  const building = new THREE.Group();
  building.name = 'urbanBuilding';
  const facade = new THREE.MeshStandardMaterial({ color: accent, roughness: .82 });
  box(building, [width, height, depth], [0, height / 2, 0], facade);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(width + .35, .28, depth + .35),
    new THREE.MeshStandardMaterial({ color: 0x494d50, roughness: .9 })
  );
  roof.position.y = height + .14;
  roof.castShadow = true;
  building.add(roof);
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x9db6c1, roughness: .35, metalness: .12 });
  const rows = Math.max(2, Math.floor(height / 3));
  for (let floor = 1; floor <= rows; floor++) {
    for (let col = -1; col <= 1; col++) {
      const wx = col * (width * .28);
      if (Math.abs(wx) < width / 2 - .5) {
        box(building, [.72, 1.15, .08], [wx, floor * (height / (rows + 1)), depth / 2 + .045], windowMat);
      }
    }
  }
  building.position.set(x, 0, z);
  scene.add(building);
}

[
  [-20,-8,12,10,14,0x786f67],[-36,-8,14,12,20,0x69747a],
  [21,-12,12,11,17,0x8a8174],[38,-15,15,13,12,0x6f7776],
  [-24,-38,15,12,11,0x747c82],[-42,-43,17,14,23,0x655f5b],
  [23,-42,15,13,21,0x777b79],[43,-46,17,15,15,0x7e756b],
  [-25,-72,18,14,18,0x6c7376],[27,-72,19,15,12,0x81796e],[45,-75,13,12,25,0x686f73]
].forEach(b => makeBuilding(...b));

function makeStreetLight(x, z) {
  const pole = new THREE.Group();
  pole.name = 'urbanRoad';
  const metal = new THREE.MeshStandardMaterial({ color: 0x33383b, metalness:.65, roughness:.45 });
  box(pole, [.12, 5.8, .12], [0, 2.9, 0], metal);
  box(pole, [1.8, .10, .12], [.78, 5.65, 0], metal);
  box(pole, [.75, .18, .38], [1.55, 5.52, 0], new THREE.MeshStandardMaterial({ color:0x45494b, roughness:.5 }));
  pole.position.set(x,0,z);
  scene.add(pole);
}
[-64,-44,-24,-4,16].forEach(z => { makeStreetLight(-8.8,z); makeStreetLight(8.8,z); });

function makeCar(x,z,color=0x384c63) {
  const car = new THREE.Group();
  car.name = 'urbanRoad';
  const paint = new THREE.MeshStandardMaterial({color,roughness:.38,metalness:.25});
  box(car,[3.8,.65,1.75],[0,.55,0],paint);
  box(car,[2.15,.72,1.62],[.15,1.1,0],new THREE.MeshStandardMaterial({color:0x1d2931,roughness:.28,metalness:.15}));
  for(const wx of [-1.25,1.25]) for(const wz of [-.88,.88]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.22,16),new THREE.MeshStandardMaterial({color:0x111214,roughness:.8}));
    wheel.rotation.x=Math.PI/2;
    wheel.position.set(wx,.38,wz);
    car.add(wheel);
  }
  car.position.set(x,0,z);
  scene.add(car);
}
makeCar(-10.8,-30,0x8a3b32);
makeCar(10.8,-52,0x354a69);
makeCar(-10.8,-66,0x9e9e91);

// The reference is a natural wetland, so remove the remaining industrial
// street dressing from the play scene while retaining mission geometry.
scene.traverse(object => {
  if (object.name === 'urbanRoad' || object.name === 'urbanBuilding') object.visible = false;
});

// Puffy cloud silhouettes give the sky depth.
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent:true, opacity:.62, depthWrite:false });
for (let c = 0; c < 8; c++) {
  const cloud = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random()*2,12,8),cloudMat);
    puff.scale.y=.45;
    puff.position.x=i*2.4;
    cloud.add(puff);
  }
  cloud.position.set(-55 + c*16,25+Math.random()*8,-70-Math.random()*45);
  scene.add(cloud);
}

function makeTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.18 * scale, .28 * scale, 3.2 * scale, 9),
    new THREE.MeshStandardMaterial({ color: 0x59402d, roughness: 1 })
  );
  trunk.position.y = 1.6 * scale;
  trunk.castShadow = true;
  tree.add(trunk);
  const foliageColors = [0x31543a, 0x3f6845, 0x284932];
  for (let i = 0; i < 7; i++) {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry((.85 + (i % 3) * .22) * scale, 1),
      new THREE.MeshStandardMaterial({ color: foliageColors[i % foliageColors.length], roughness: .95 })
    );
    const angle = i * 2.4;
    crown.position.set(
      Math.cos(angle) * (.55 + (i % 2) * .25) * scale,
      (3.15 + (i % 3) * .55) * scale,
      Math.sin(angle) * (.55 + (i % 2) * .25) * scale
    );
    crown.scale.y = .72;
    crown.castShadow = true;
    tree.add(crown);
  }
  tree.position.set(x, 0, z);
  scene.add(tree);
}

[
  [-34,-12,1.1],[-29,-28,.85],[31,-16,1.25],[36,-40,.9],
  [-38,-48,1.2],[28,-55,1.1],[42,-68,.8],[-43,-72,1],
  [-25,-62,.75],[20,-8,.7],[-18,-70,.9],[39,-26,.75]
].forEach(t => makeTree(t[0], t[1], t[2]));

const civilians = [];
function makeHuman(x, z, shirtColor) {
  const person = new THREE.Group();
  const legs = new THREE.Mesh(
    new THREE.CapsuleGeometry(.16, .72, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x27313a, roughness: .9 })
  );
  legs.position.set(0, .52, 0);
  person.add(legs);
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(.32, .72, 5, 8),
    new THREE.MeshStandardMaterial({ color: shirtColor, roughness: .85 })
  );
  torso.position.y = 1.42;
  torso.castShadow = true;
  person.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(.23, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xb98a70, roughness: .9 })
  );
  head.position.y = 2.22;
  head.castShadow = true;
  person.add(head);
  person.position.set(x, 0, z);
  person.userData.baseX = x;
  person.userData.phase = Math.random() * Math.PI * 2;
  scene.add(person);
  civilians.push(person);
}
[
  [-18,2,0xcbd1cf],[17,-8,0xd7b65d],[24,-34,0x7b96ad],
  [-26,-42,0xb8a1c8],[14,-62,0x9a9e73],[-33,-58,0xd0d4d7]
].forEach(h => makeHuman(h[0], h[1], h[2]));

const crateGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
const crateMat = new THREE.MeshStandardMaterial({ color: 0x57382c, roughness: .8 });
for (let i = 0; i < 18; i++) {
  const crate = new THREE.Mesh(crateGeo, crateMat);
  crate.position.set((Math.random() - .5) * 30, 1.1, -18 - Math.random() * 38);
  crate.castShadow = crate.receiveShadow = true;
  scene.add(crate);
}

const enemies = [];
function makeEnemy(x, z) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(.55, 1.25, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x30373d, roughness:.7 })
  );
  body.position.y = 1.35;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.38,12,8), new THREE.MeshStandardMaterial({color:0x8b7467}));
  head.position.y = 2.55;
  group.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(.55,.12,.12),new THREE.MeshBasicMaterial({color:0xff5638}));
  visor.position.set(0,2.58,.31);
  group.add(visor);
  group.position.set(x,0,z);
  group.userData.health = 3;
  scene.add(group);
  enemies.push(group);
}
[
  [-8,-18],[8,-22],[0,-29],[-12,-34],[12,-38],
  [-4,-44],[6,-50],[-10,-58]
].forEach(p => makeEnemy(p[0],p[1]));

const keys = {};
let yaw = 0, pitch = 0, health = 100, ammo = 18, reserve = 72, firing = false;
let started = false, paused = false, ended = false, lastShot = 0;

function updateCamera() {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

document.querySelector('#start').addEventListener('click', () => {
  cinematic.classList.add('hidden');
  hud.classList.remove('hidden');
  started = true;
  canvas.requestPointerLock();
});
document.querySelector('#resume').addEventListener('click', () => canvas.requestPointerLock());
document.querySelector('#restart').addEventListener('click', () => location.reload());

canvas.addEventListener('click', () => { if (started && !paused) canvas.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
  paused = document.pointerLockElement !== canvas && started && !ended;
  pause.classList.toggle('hidden', !paused);
  if (!paused) updateCamera();
});
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas) return;
  yaw -= e.movementX * .0022;
  pitch -= e.movementY * .0022;
  pitch = THREE.MathUtils.clamp(pitch,-1.35,1.35);
});
document.addEventListener('keydown', e => {
  keys[e.code]=true;
  if (e.code === 'KeyR') reload();
});
document.addEventListener('keyup', e => keys[e.code]=false);
document.addEventListener('mousedown', e => { if (e.button === 0) firing=true; });
document.addEventListener('mouseup', e => { if (e.button === 0) firing=false; });

function reload() {
  if (ammo >= 18 || reserve <= 0) return;
  const needed = 18 - ammo;
  const transferred = Math.min(needed,reserve);
  ammo += transferred;
  reserve -= transferred;
  document.querySelector('#ammo').textContent = ammo;
}

function shoot() {
  const now = performance.now();
  if (now - lastShot < 130 || ammo <= 0) return;
  lastShot=now;
  ammo--;
  document.querySelector('#ammo').textContent = ammo;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const enemyMeshes=[];
  enemies.forEach(e=>e.traverse(o=>{if(o.isMesh) enemyMeshes.push(o)}));
  const hit = ray.intersectObjects(enemyMeshes,false)[0];
  if (hit) {
    const enemy = hit.object.parent;
    enemy.userData.health--;
    enemy.rotation.z = enemy.userData.health > 0 ? .08 : -1.45;
    if (enemy.userData.health <= 0) {
      enemy.visible=false;
      enemies.splice(enemies.indexOf(enemy),1);
      document.querySelector('#objective').textContent=`Hostiles remaining: ${enemies.length}`;
      if (!enemies.length) finish();
    }
  }
  const flash = new THREE.PointLight(0xffd08a,8,8);
  flash.position.copy(camera.position);
  scene.add(flash);
  setTimeout(()=>scene.remove(flash),45);
}

function finish() {
  ended=true;
  if (document.pointerLockElement) document.exitPointerLock();
  complete.classList.remove('hidden');
  hud.classList.add('hidden');
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  updateCamera();
  if (started && !paused && !ended) {
    const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const move=new THREE.Vector3();
    if(keys.KeyW) move.add(forward);
    if(keys.KeyS) move.sub(forward);
    if(keys.KeyD) move.add(right);
    if(keys.KeyA) move.sub(right);
    if(move.length()) {
      move.normalize().multiplyScalar(dt*7);
      camera.position.add(move);
      camera.position.x=THREE.MathUtils.clamp(camera.position.x,-30,30);
      camera.position.z=THREE.MathUtils.clamp(camera.position.z,-65,14);
    }
    if(firing) shoot();

    civilians.forEach((person,index)=>{
      person.position.x = person.userData.baseX + Math.sin(performance.now() * .00035 + person.userData.phase) * (1.2 + index * .08);
      person.rotation.y = Math.sin(performance.now() * .00035 + person.userData.phase) > 0 ? .35 : -.35;
    });

    enemies.forEach(enemy=>{
      const dist=camera.position.distanceTo(enemy.position);
      if(dist<18) {
        const direction= camera.position.clone().sub(enemy.position).setY(0).normalize();
        enemy.position.add(direction.multiplyScalar(dt*.75));
        if(dist<3) {
          health-=dt*8;
          document.querySelector('#healthbar').style.width=`${Math.max(0,health)}%`;
          if(health<=0) location.reload();
        }
      }
    });
  }
  renderer.render(scene,camera);
}
animate();

addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
