(function () {
'use strict';
var canvas = document.getElementById('c');
var fatalEl = document.getElementById('fatal');
if (typeof THREE === 'undefined') {
fatalEl.style.display = 'flex';
fatalEl.textContent = '3D 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.';
return;
}
/* ============================================================
기본 설정
============================================================ */
var ROADS = [-150, -90, -30, 30, 90, 150];   // 도로 중심선 좌표
var ROAD_W = 12;                              // 도로 폭
var BLOCK = 60;                               // 도로 간격
var EDGE = 158;                               // 도시 한계(가드레일)
// 서우의 집 안에서 도보로 시작, 차는 집 옆 개인 차고 안에 대기
var START = { x: -51.5, z: 47.4, heading: Math.PI };        // MY HOME 실내
var PARK = { x: -60.8, z: 49.4, heading: 0 };                // 집 옆 개인 차고 안
var renderer;
try {
renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) {
fatalEl.style.display = 'flex';
fatalEl.textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.';
return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
if (THREE.ACESFilmicToneMapping !== undefined) {
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
}
var scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd6efff, 160, 520);
var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.4, 900);
camera.position.set(-60, 6, 33);
/* ============================================================
작은 도우미들
============================================================ */
function mulberry32(a) {
return function () {
a |= 0; a = a + 0x6D2B79F5 | 0;
var t = Math.imul(a ^ a >>> 15, 1 | a);
t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
}
var rnd = mulberry32(20261209);
function rr(a, b) { return a + (b - a) * rnd(); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/* ============================================================
텍스처
============================================================ */
function skyTexture() {
var c = cvs(8, 256), x = c.getContext('2d');
var g = x.createLinearGradient(0, 0, 0, 256);
g.addColorStop(0.00, '#3ab0ea');
g.addColorStop(0.42, '#79d0fb');
g.addColorStop(0.72, '#bfe9ff');
g.addColorStop(1.00, '#eefaff');
x.fillStyle = g; x.fillRect(0, 0, 8, 256);
var t = new THREE.CanvasTexture(c);
t.magFilter = THREE.LinearFilter;
t.minFilter = THREE.LinearFilter;
if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
return t;
}
function asphaltTexture() {
var c = cvs(128, 128), x = c.getContext('2d');
x.fillStyle = '#48545f'; x.fillRect(0, 0, 128, 128);
for (var i = 0; i < 1500; i++) {
var a = rnd() * 0.10;
x.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,' + a.toFixed(3) + ')' : 'rgba(0,0,0,' + (a * 1.4).toFixed(3) + ')';
var s = rnd() > 0.85 ? 2 : 1;
x.fillRect(rnd() * 128, rnd() * 128, s, s);
}
var t = new THREE.CanvasTexture(c);
t.wrapS = t.wrapT = THREE.RepeatWrapping;
t.repeat.set(64, 64);
t.anisotropy = 4;
if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
return t;
}
function windowTexture() {
var c = cvs(64, 64), x = c.getContext('2d');
x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
for (var j = 0; j < 2; j++) {
for (var i = 0; i < 2; i++) {
var px = 4 + i * 30, py = 5 + j * 30;
var g = x.createLinearGradient(px, py, px + 24, py + 24);
g.addColorStop(0, '#a8d3e8');
g.addColorStop(0.55, '#7fbdd8');
g.addColorStop(1, '#bde3f3');
x.fillStyle = g;
x.fillRect(px, py, 24, 21);
x.fillStyle = 'rgba(255,255,255,.55)';
x.fillRect(px, py, 24, 2);
}
}
x.fillStyle = 'rgba(255,255,255,.5)';
for (var k = 0; k < 2; k++) x.fillRect(0, 30 + k * 30, 64, 1);
var t = new THREE.CanvasTexture(c);
t.wrapS = t.wrapT = THREE.RepeatWrapping;
if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
return t;
}
scene.background = skyTexture();
/* ============================================================
조명
============================================================ */
var hemi = new THREE.HemisphereLight(0xeefaff, 0x8fb59c, 0.58);
scene.add(hemi);
var sun = new THREE.DirectionalLight(0xfffdf5, 0.68);
sun.position.set(60, 90, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -56;
sun.shadow.camera.right = 56;
sun.shadow.camera.top = 56;
sun.shadow.camera.bottom = -56;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 220;
sun.shadow.bias = -0.0008;
scene.add(sun);
scene.add(sun.target);
var fill = new THREE.DirectionalLight(0xbfe8ff, 0.12);
fill.position.set(-70, 40, -60);
scene.add(fill);
/* ============================================================
재질
============================================================ */
var matAsphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(), color: 0xffffff, roughness: 0.96, metalness: 0.0 });
var matSidewalk = new THREE.MeshStandardMaterial({ color: 0xbdd3e1, roughness: 0.95 });
var matLawn = new THREE.MeshStandardMaterial({ color: 0x7cc189, roughness: 1.0 });
var matPark = new THREE.MeshStandardMaterial({ color: 0x74bb82, roughness: 1.0 });
var matPath = new THREE.MeshStandardMaterial({ color: 0xdccfb4, roughness: 0.95 });
var matWhite = new THREE.MeshStandardMaterial({ color: 0xf7fdff, roughness: 0.7 });
var matStone = new THREE.MeshStandardMaterial({ color: 0xf0f8fc, roughness: 0.75 });
var matCurb = new THREE.MeshStandardMaterial({ color: 0xc9d8e2, roughness: 0.9 });
var matMetal = new THREE.MeshStandardMaterial({ color: 0xb9c8d3, metalness: 0.6, roughness: 0.45 });
var matDarkMetal = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.5, roughness: 0.55 });
var matTrunk = new THREE.MeshStandardMaterial({ color: 0x8a6247, roughness: 0.95 });
var matWater = new THREE.MeshStandardMaterial({ color: 0x7fdcff, metalness: 0.15, roughness: 0.15, transparent: true, opacity: 0.88, emissive: 0x2b6f8c, emissiveIntensity: 0.22 });
var matGlassBlue = new THREE.MeshStandardMaterial({ color: 0x2fa8dd, metalness: 0.4, roughness: 0.2, transparent: true, opacity: 0.55 });
/* ============================================================
지형 · 도로
============================================================ */
var world = new THREE.Group();
scene.add(world);
var obstacles = [];   // {x0,x1,z0,z1} 충돌 박스
function addBox(x0, x1, z0, z1) { obstacles.push({ x0: x0, x1: x1, z0: z0, z1: z1 }); }
// 도시 바닥 아스팔트
var ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), matAsphalt);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
world.add(ground);
// 도시 바깥 잔디
var outer = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0xa6d9ae, roughness: 1 }));
outer.rotation.x = -Math.PI / 2;
outer.position.y = -0.15;
world.add(outer);
// 블록(보도 + 잔디)
function addBlock(cx, cz, isPark) {
var sw = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK - ROAD_W, BLOCK - ROAD_W), isPark ? matLawn : matSidewalk);
sw.rotation.x = -Math.PI / 2;
sw.position.set(cx, 0.02, cz);
sw.receiveShadow = true;
world.add(sw);
var lawn = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK - ROAD_W - 7, BLOCK - ROAD_W - 7), isPark ? matPark : matLawn);
lawn.rotation.x = -Math.PI / 2;
lawn.position.set(cx, 0.035, cz);
lawn.receiveShadow = true;
world.add(lawn);
}
var centers = [-120, -60, 0, 60, 120];
centers.forEach(function (bx) {
centers.forEach(function (bz) {
addBlock(bx, bz, bx === 0 && bz === 0);
});
});
/* ---- 차선(점선) ---- */
(function laneMarks() {
var dashGeo = new THREE.PlaneGeometry(0.34, 4.2);
dashGeo.rotateX(-Math.PI / 2);
var positions = [];
ROADS.forEach(function (road) {
var v;
for (v = -152; v <= 152; v += 11) {
var inCross = false;
for (var i = 0; i < ROADS.length; i++) if (Math.abs(v - ROADS[i]) < ROAD_W / 2 + 2.6) inCross = true;
if (inCross) continue;
positions.push([road, v, 0]);         // 세로 도로
positions.push([v, road, Math.PI / 2]); // 가로 도로
}
});
var mesh = new THREE.InstancedMesh(dashGeo, matWhite, positions.length);
var m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
for (var k = 0; k < positions.length; k++) {
p.set(positions[k][0], 0.045, positions[k][1]);
q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), positions[k][2]);
m.compose(p, q, s);
mesh.setMatrixAt(k, m);
}
mesh.instanceMatrix.needsUpdate = true;
world.add(mesh);
})();
/* ---- 횡단보도 ---- */
(function crosswalks() {
var geo = new THREE.PlaneGeometry(1, 1);
geo.rotateX(-Math.PI / 2);
var mats = [];
var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
var qFlat = new THREE.Quaternion();
var stripes = [];
ROADS.forEach(function (rx) {
ROADS.forEach(function (rz) {
var d;
for (d = 0; d < 4; d++) {
for (var i = 0; i < 6; i++) {
var off = -3.6 + i * 1.44;
if (d === 0) stripes.push([rx + off, rz - ROAD_W / 2 - 1.5, 1.05, 3.0]);
if (d === 1) stripes.push([rx + off, rz + ROAD_W / 2 + 1.5, 1.05, 3.0]);
if (d === 2) stripes.push([rx - ROAD_W / 2 - 1.5, rz + off, 3.0, 1.05]);
if (d === 3) stripes.push([rx + ROAD_W / 2 + 1.5, rz + off, 3.0, 1.05]);
}
}
});
});
var mesh = new THREE.InstancedMesh(geo, matWhite, stripes.length);
for (var k = 0; k < stripes.length; k++) {
p.set(stripes[k][0], 0.05, stripes[k][1]);
s.set(stripes[k][2], 1, stripes[k][3]);
m.compose(p, qFlat, s);
mesh.setMatrixAt(k, m);
}
mesh.instanceMatrix.needsUpdate = true;
world.add(mesh);
})();
/* ---- 연석 ---- */
(function curbs() {
var geo = new THREE.BoxGeometry(1, 1, 1);
var mat = new THREE.MeshStandardMaterial({ color: 0xcbdbe6, roughness: 0.9 });
var list = [];
var half = BLOCK / 2 - ROAD_W / 2;   // 24
centers.forEach(function (bx) {
centers.forEach(function (bz) {
var w = half * 2;
list.push([bx, 0.12, bz - half + 0.35, w, 0.24, 0.7]);
list.push([bx, 0.12, bz + half - 0.35, w, 0.24, 0.7]);
list.push([bx - half + 0.35, 0.12, bz, 0.7, 0.24, w]);
list.push([bx + half - 0.35, 0.12, bz, 0.7, 0.24, w]);
});
});
var mesh = new THREE.InstancedMesh(geo, mat, list.length);
var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
for (var i = 0; i < list.length; i++) {
p.set(list[i][0], list[i][1], list[i][2]);
sc.set(list[i][3], list[i][4], list[i][5]);
m.compose(p, q, sc);
mesh.setMatrixAt(i, m);
}
mesh.instanceMatrix.needsUpdate = true;
world.add(mesh);
})();
/* ---- 도로 가장자리 실선 ---- */
(function edgeLines() {
var geo = new THREE.PlaneGeometry(1, 1);
geo.rotateX(-Math.PI / 2);
var list = [];
ROADS.forEach(function (road) {
for (var v = -152; v <= 152; v += 6) {
var skip = false;
for (var i = 0; i < ROADS.length; i++) if (Math.abs(v + 3 - ROADS[i]) < ROAD_W / 2 + 2.2) skip = true;
if (skip) continue;
list.push([road + 5.35, v, 0.16, 6.0]);
list.push([road - 5.35, v, 0.16, 6.0]);
list.push([v, road + 5.35, 6.0, 0.16]);
list.push([v, road - 5.35, 6.0, 0.16]);
}
});
var mesh = new THREE.InstancedMesh(geo, matWhite, list.length);
var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
for (var k = 0; k < list.length; k++) {
p.set(list[k][0], 0.046, list[k][1]);
sc.set(list[k][2], 1, list[k][3]);
m.compose(p, q, sc);
mesh.setMatrixAt(k, m);
}
mesh.instanceMatrix.needsUpdate = true;
world.add(mesh);
})();
/* ============================================================
건물
============================================================ */
var winTex = windowTexture();
var palette = [0xf7fdff, 0xe9f6fe, 0xd8eefb, 0xc4e3f4, 0xb0d6ec, 0xdff1fb, 0xcbe6f6];
var roofPalette = [0xb9cedb, 0xa8c0cf, 0xcbdde8, 0x9db7c9];
function addBuilding(cx, cz, w, d, h) {
var tex = winTex.clone();
tex.needsUpdate = true;
tex.repeat.set(Math.max(1, Math.round(w / 5)), Math.max(1, Math.round(h / 5)));
var col = pick(palette);
var mat = new THREE.MeshStandardMaterial({ color: col, map: tex, roughness: 0.82, metalness: 0.05 });
var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
mesh.position.set(cx, h / 2, cz);
mesh.castShadow = true;
mesh.receiveShadow = true;
world.add(mesh);
var cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, 0.9, d * 1.03), new THREE.MeshStandardMaterial({ color: pick(roofPalette), roughness: 0.9 }));
cap.position.set(cx, h + 0.45, cz);
cap.castShadow = true;
world.add(cap);
if (rnd() > 0.62) {
var box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, rr(2, 4), d * 0.4), matStone);
box.position.set(cx + rr(-w * 0.15, w * 0.15), h + 2.6, cz + rr(-d * 0.15, d * 0.15));
world.add(box);
}
if (h > 34) {
var ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 5), matMetal);
ant.position.set(cx, h + 3.6, cz);
world.add(ant);
}
addBox(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
}
var treeSpots = [];
// 들어가 볼 수 있는 건물이 들어갈 자리는 일반 건물을 만들지 않는다
var RESERVED_QUAD = {
'-60,60': '1,-1', '0,-60': '-1,1', '60,0': '-1,-1', '0,60': '1,-1',
// 서우의 마을: 이웃집 3채 + 서우 집 + 개인 차고 자리
'-60,60,-1,-1': 1, '-60,60,-1,1': 1, '-60,60,1,1': 1,
// 길 건너 이웃집 2채
'-60,0,1,1': 1, '-60,0,-1,1': 1
};
function buildBlockBuildings(bx, bz) {
var quads = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
var count = rnd() > 0.35 ? 4 : 3;
var reserved = RESERVED_QUAD[bx + ',' + bz];
for (var i = 0; i < count; i++) {
var qx = quads[i][0], qz = quads[i][1];
if (reserved && reserved === (qx + ',' + qz)) continue;
if (RESERVED_QUAD[bx + ',' + bz + ',' + qx + ',' + qz]) continue;
var w = rr(8.5, 15.5), d = rr(8.5, 15.5);
var h = rnd() > 0.86 ? rr(46, 64) : rr(11, 38);
var cx = bx + qx * 10.5 + rr(-1.2, 1.2);
var cz = bz + qz * 10.5 + rr(-1.2, 1.2);
// 잔디 밖으로 넘치지 않게
cx = Math.max(bx - 18 + w / 2, Math.min(bx + 18 - w / 2, cx));
cz = Math.max(bz - 18 + d / 2, Math.min(bz + 18 - d / 2, cz));
addBuilding(cx, cz, w, d, h);
}
// 블록 모서리 가로수
treeSpots.push([bx - 21, bz - 21], [bx + 21, bz - 21], [bx - 21, bz + 21], [bx + 21, bz + 21]);
treeSpots.push([bx, bz - 21], [bx, bz + 21], [bx - 21, bz], [bx + 21, bz]);
}
centers.forEach(function (bx) {
centers.forEach(function (bz) {
if (bx === 0 && bz === 0) return;
buildBlockBuildings(bx, bz);
});
});
/* ============================================================
중앙 공원 + 분수대
============================================================ */
var fountainJet;
(function park() {
// 길
var p1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 46), matPath);
p1.rotation.x = -Math.PI / 2; p1.position.set(0, 0.05, 0); p1.receiveShadow = true; world.add(p1);
var p2 = new THREE.Mesh(new THREE.PlaneGeometry(46, 6), matPath);
p2.rotation.x = -Math.PI / 2; p2.position.set(0, 0.051, 0); p2.receiveShadow = true; world.add(p2);
// 분수대
var basin = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.3, 1.0, 40), matStone);
basin.position.set(0, 0.5, 0); basin.castShadow = true; basin.receiveShadow = true; world.add(basin);
var rim = new THREE.Mesh(new THREE.TorusGeometry(6, 0.22, 8, 40), matStone);
rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.0, 0); world.add(rim);
var water = new THREE.Mesh(new THREE.CylinderGeometry(5.75, 5.75, 0.12, 40), matWater);
water.position.set(0, 1.0, 0); world.add(water);
var ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.2, 18), matStone);
ped.position.set(0, 2.0, 0); ped.castShadow = true; world.add(ped);
var bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.4, 0.45, 24), matStone);
bowl.position.set(0, 3.15, 0); bowl.castShadow = true; world.add(bowl);
var bowlWater = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.08, 24), matWater);
bowlWater.position.set(0, 3.42, 0); world.add(bowlWater);
fountainJet = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.6, 12, 1, true), matWater.clone());
fountainJet.material.opacity = 0.55;
fountainJet.position.set(0, 4.7, 0);
world.add(fountainJet);
addBox(-6.4, 6.4, -6.4, 6.4);
// 벤치
function bench(x, z, rot) {
var g = new THREE.Group();
var seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.62), new THREE.MeshStandardMaterial({ color: 0xd7b98f, roughness: 0.85 }));
seat.position.y = 0.55; g.add(seat);
var back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.12), new THREE.MeshStandardMaterial({ color: 0xd7b98f, roughness: 0.85 }));
back.position.set(0, 0.85, -0.26); g.add(back);
[-0.85, 0.85].forEach(function (dx) {
var leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), matDarkMetal);
leg.position.set(dx, 0.28, 0); g.add(leg);
});
g.position.set(x, 0, z); g.rotation.y = rot;
world.add(g);
}
bench(9.2, 9.2, Math.PI * 0.75);
bench(-9.2, 9.2, Math.PI * 0.25);
bench(9.2, -9.2, -Math.PI * 0.75);
bench(-9.2, -9.2, -Math.PI * 0.25);
// 공원 나무 (길 위에는 심지 않기)
for (var i = 0; i < 20; i++) {
var a = (i / 20) * Math.PI * 2 + rr(-0.08, 0.08);
var nearPath = Math.abs(Math.sin(a * 2)) < 0.34;
if (nearPath) continue;
var r = rr(12, 19);
treeSpots.push([Math.cos(a) * r, Math.sin(a) * r]);
}
})();
/* ============================================================
가로수 (인스턴스)
============================================================ */
(function trees() {
var n = treeSpots.length;
var trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.8, 6);
var leafGeo = new THREE.IcosahedronGeometry(1.35, 1);
var trunkMesh = new THREE.InstancedMesh(trunkGeo, matTrunk, n);
var leafMesh = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), n * 2);
var m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
var col = new THREE.Color();
var greens = [0x49b266, 0x57bd74, 0x3da758, 0x69c781];
leafMesh.instanceColor = null;
for (var i = 0; i < n; i++) {
var sc = rr(0.85, 1.35);
p.set(treeSpots[i][0], 0.9 * sc, treeSpots[i][1]);
s.set(sc, sc, sc);
q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI);
m.compose(p, q, s);
trunkMesh.setMatrixAt(i, m);
p.set(treeSpots[i][0], (1.8 + 0.75) * sc, treeSpots[i][1]);
s.set(sc * 1.05, sc * 0.95, sc * 1.05);
m.compose(p, q, s);
leafMesh.setMatrixAt(i * 2, m);
leafMesh.setColorAt(i * 2, col.setHex(pick(greens)));
p.set(treeSpots[i][0] + 0.45 * sc, (1.8 + 1.55) * sc, treeSpots[i][1] - 0.2 * sc);
s.set(sc * 0.72, sc * 0.72, sc * 0.72);
m.compose(p, q, s);
leafMesh.setMatrixAt(i * 2 + 1, m);
leafMesh.setColorAt(i * 2 + 1, col.setHex(pick(greens)));
}
trunkMesh.instanceMatrix.needsUpdate = true;
leafMesh.instanceMatrix.needsUpdate = true;
if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
trunkMesh.castShadow = true;
leafMesh.castShadow = true;
world.add(trunkMesh);
world.add(leafMesh);
})();
/* ============================================================
가드레일(도시 경계)
============================================================ */
(function guardrail() {
var mat = new THREE.MeshStandardMaterial({ color: 0xeef8ff, roughness: 0.6, metalness: 0.15 });
var matBlue = new THREE.MeshStandardMaterial({ color: 0x8ed6f5, roughness: 0.55 });
var len = EDGE * 2 + 2;
var specs = [
[0, EDGE, len, 0.45, 0],
[0, -EDGE, len, 0.45, 0],
[EDGE, 0, 0.45, len, Math.PI / 2],
[-EDGE, 0, 0.45, len, Math.PI / 2]
];
specs.forEach(function (sp) {
var base = new THREE.Mesh(new THREE.BoxGeometry(sp[2], 1.0, sp[3]), mat);
base.position.set(sp[0], 0.5, sp[1]);
base.rotation.y = sp[4];
world.add(base);
var rail = new THREE.Mesh(new THREE.BoxGeometry(sp[2], 0.22, sp[3] * 1.15), matBlue);
rail.position.set(sp[0], 1.2, sp[1]);
rail.rotation.y = sp[4];
world.add(rail);
});
// 기둥
var postGeo = new THREE.BoxGeometry(0.28, 1.3, 0.28);
var posts = [];
for (var v = -EDGE; v <= EDGE; v += 9) {
posts.push([v, EDGE], [v, -EDGE], [EDGE, v], [-EDGE, v]);
}
var inst = new THREE.InstancedMesh(postGeo, matBlue, posts.length);
var m = new THREE.Matrix4();
for (var i = 0; i < posts.length; i++) {
m.makeTranslation(posts[i][0], 0.65, posts[i][1]);
inst.setMatrixAt(i, m);
}
inst.instanceMatrix.needsUpdate = true;
world.add(inst);
})();
/* ============================================================
신호등 (차량 + 보행자) — 실제로 동작
============================================================ */
var CYCLE = 32;
var sigState = { ns: 2, ew: 0, pedNS: true, pedEW: false, phase: 0 };
var trafficLights = [];
var pedHeads = [];
// 보행자 신호 그림 (걷는 사람 / 서 있는 사람)
function pedFigureTexture(walk) {
var c = cvs(64, 128), x = c.getContext('2d');
x.fillStyle = '#0b1418'; x.fillRect(0, 0, 64, 128);
var col = walk ? '#3ee87a' : '#ff5b5b';
x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
x.beginPath(); x.arc(32, 25, 11, 0, Math.PI * 2); x.fill();
if (walk) {
x.beginPath(); x.moveTo(31, 40); x.lineTo(30, 72); x.stroke();
x.beginPath(); x.moveTo(30, 72); x.lineTo(15, 105); x.stroke();
x.beginPath(); x.moveTo(30, 72); x.lineTo(51, 95); x.stroke();
x.beginPath(); x.moveTo(31, 52); x.lineTo(13, 64); x.stroke();
x.beginPath(); x.moveTo(31, 52); x.lineTo(50, 60); x.stroke();
} else {
x.beginPath(); x.moveTo(32, 40); x.lineTo(32, 75); x.stroke();
x.beginPath(); x.moveTo(32, 75); x.lineTo(21, 109); x.stroke();
x.beginPath(); x.moveTo(32, 75); x.lineTo(43, 109); x.stroke();
x.beginPath(); x.moveTo(32, 50); x.lineTo(19, 70); x.stroke();
x.beginPath(); x.moveTo(32, 50); x.lineTo(45, 70); x.stroke();
}
var t = new THREE.CanvasTexture(c);
if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
return t;
}
var pedRedTex = pedFigureTexture(false), pedGreenTex = pedFigureTexture(true);
function makeTrafficLight(x, z, axis, faceRot) {
var g = new THREE.Group();
var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.9, 8), matDarkMetal);
pole.position.y = 2.45; pole.castShadow = true; g.add(pole);
var arm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 1.75), matDarkMetal);
arm.position.set(0, 4.62, 0.78); g.add(arm);
var head = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.88, 0.44), new THREE.MeshStandardMaterial({ color: 0x1b242a, roughness: 0.7 }));
head.position.set(0, 4.15, 1.58);
head.castShadow = true;
g.add(head);
var lamps = [];
var spec = [[0xff3b30, 0x3a0e0b, 0.62], [0xffc21a, 0x3a2c06, 0.0], [0x2ee06a, 0x0b3318, -0.62]];
for (var i = 0; i < 3; i++) {
var mat = new THREE.MeshStandardMaterial({
color: spec[i][1], emissive: spec[i][0], emissiveIntensity: 0.05, roughness: 0.3
});
mat.userData = { on: spec[i][0], off: spec[i][1] };
var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), mat);
lamp.position.set(0, 4.15 + spec[i][2] * 1.19, 1.82);
g.add(lamp);
var glowMat = new THREE.MeshBasicMaterial({ color: spec[i][0], transparent: true, opacity: 0, depthWrite: false });
var glow = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), glowMat);
glow.position.copy(lamp.position);
g.add(glow);
lamps.push({ mat: mat, glow: glowMat });
}
// 보행자 신호등 (기둥에 나란히)
var ph = new THREE.Group();
ph.position.set(0.36, 2.62, 0);
ph.rotation.y = Math.PI / 2;
var phBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.86, 0.3), new THREE.MeshStandardMaterial({ color: 0x1b242a, roughness: 0.7 }));
phBox.castShadow = true;
ph.add(phBox);
var phMat = new THREE.MeshBasicMaterial({ map: pedRedTex });
var phFace = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.74), phMat);
phFace.position.z = 0.16;
ph.add(phFace);
g.add(ph);
pedHeads.push({ mat: phMat, kind: axis === 'ns' ? 'pedEW' : 'pedNS', walk: false });
g.position.set(x, 0, z);
g.rotation.y = faceRot;
world.add(g);
trafficLights.push({ lamps: lamps, axis: axis });
}
(function placeLights() {
var inner = [-90, -30, 30, 90];
inner.forEach(function (rx) {
inner.forEach(function (rz) {
makeTrafficLight(rx + ROAD_W / 2 + 1.3, rz + ROAD_W / 2 + 1.3, 'ns', Math.PI);
makeTrafficLight(rx - ROAD_W / 2 - 1.3, rz - ROAD_W / 2 - 1.3, 'ew', -Math.PI / 2);
});
});
})();
/* ns = 남북(세로 도로) 차량 신호, ew = 동서(가로 도로) 차량 신호
pedNS = 남북으로 건너기(가로 도로 횡단), pedEW = 동서로 건너기(세로 도로 횡단) */
function updateSignals(t) {
var phase = t % CYCLE;
var ns, ew;
if (phase < 14) { ns = 2; ew = 0; }
else if (phase < 16) { ns = 1; ew = 0; }
else if (phase < 30) { ns = 0; ew = 2; }
else { ns = 0; ew = 1; }
sigState.ns = ns; sigState.ew = ew; sigState.phase = phase;
sigState.pedNS = (ns === 2 && phase < 13);
sigState.pedEW = (ew === 2 && phase >= 16 && phase < 29);
for (var i = 0; i < trafficLights.length; i++) {
var tl = trafficLights[i];
var state = tl.axis === 'ns' ? ns : ew;
for (var k = 0; k < 3; k++) {
var L = tl.lamps[k];
var on = (k === state);
L.mat.emissiveIntensity = on ? 2.4 : 0.04;
L.mat.color.setHex(on ? L.mat.userData.on : L.mat.userData.off);
L.glow.opacity = on ? 0.26 : 0;
}
}
for (var j = 0; j < pedHeads.length; j++) {
var h = pedHeads[j];
var walk = !!sigState[h.kind];
if (h.walk !== walk) {
h.walk = walk;
h.mat.map = walk ? pedGreenTex : pedRedTex;
h.mat.needsUpdate = true;
}
}
}
/* ============================================================
먼 언덕 (도시 밖 지평선 채우기)
============================================================ */
(function hills() {
var mats = [
new THREE.MeshStandardMaterial({ color: 0x8fbfa2, roughness: 1 }),
new THREE.MeshStandardMaterial({ color: 0x9fc9ae, roughness: 1 }),
new THREE.MeshStandardMaterial({ color: 0x7fb090, roughness: 1 })
];
for (var i = 0; i < 16; i++) {
var a = (i / 16) * Math.PI * 2 + rr(-0.12, 0.12);
var r = rr(320, 420);
var rad = rr(45, 95);
var hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pick(mats));
hill.position.set(Math.cos(a) * r, rr(-16, -4), Math.sin(a) * r);
hill.scale.set(rad, rad * rr(0.22, 0.42), rad);
world.add(hill);
}
})();
/* ============================================================
구름
============================================================ */
var clouds = [];
(function makeClouds() {
var mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xdff3ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
for (var i = 0; i < 9; i++) {
var g = new THREE.Group();
var parts = 3 + Math.floor(rnd() * 3);
for (var j = 0; j < parts; j++) {
var s = rr(7, 13);
var sph = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), mat);
sph.position.set(rr(-14, 14), rr(-2, 2.5), rr(-6, 6));
sph.scale.y = 0.55;
g.add(sph);
}
g.position.set(rr(-260, 260), rr(62, 88), rr(-260, 260));
g.userData.speed = rr(0.6, 1.6);
world.add(g);
clouds.push(g);
}
})();
/* ============================================================
자동차
============================================================ */
function taperBox(w, h, d, tx, tz) {
var g = new THREE.BoxGeometry(w, h, d);
var pos = g.attributes.position;
for (var i = 0; i < pos.count; i++) {
if (pos.getY(i) > 0) {
pos.setX(i, pos.getX(i) * tx);
pos.setZ(i, pos.getZ(i) * tz);
}
}
pos.needsUpdate = true;
g.computeVertexNormals();
return g;
}
function carBodyGeometry() {
var pts = [
[-2.26, 0.26], [-2.42, 0.56], [-2.30, 0.94], [-1.62, 1.00], [-1.05, 1.04],
[0.92, 1.04], [1.62, 0.94], [2.30, 0.74], [2.40, 0.46], [2.22, 0.26]
];
var shape = new THREE.Shape();
shape.moveTo(pts[0][0], pts[0][1]);
for (var i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
shape.lineTo(pts[0][0], pts[0][1]);
var g = new THREE.ExtrudeGeometry(shape, {
depth: 1.62, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 2, curveSegments: 1
});
g.translate(0, 0, -0.81);
g.rotateY(-Math.PI / 2);
g.computeVertexNormals();
return g;
}
function createCar(color, isNPC) {
var group = new THREE.Group();
var body = new THREE.Group();
group.add(body);
var paint = new THREE.MeshStandardMaterial({ color: color, metalness: 0.55, roughness: 0.28 });
var glass = new THREE.MeshStandardMaterial({ color: 0x0b3450, metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.93 });
var trim = new THREE.MeshStandardMaterial({ color: 0x1b2d38, metalness: 0.4, roughness: 0.6 });
var chrome = new THREE.MeshStandardMaterial({ color: 0xe9f8ff, metalness: 0.9, roughness: 0.2 });
function box(w, h, d, mat, x, y, z) {
var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
m.position.set(x, y, z);
m.castShadow = true;
body.add(m);
return m;
}
// 차체 (옆모습 프로파일을 밀어낸 스포츠카 실루엣)
var shell = new THREE.Mesh(carBodyGeometry(), paint);
shell.castShadow = true;
body.add(shell);
// 하부 스커트
box(1.42, 0.14, 3.7, trim, 0, 0.28, 0);
box(0.1, 0.13, 2.9, chrome, 0.86, 0.36, 0.05);
box(0.1, 0.13, 2.9, chrome, -0.86, 0.36, 0.05);
// 캐빈(사다리꼴 유리)
var cabin = new THREE.Mesh(taperBox(1.76, 0.54, 2.02, 0.72, 0.64), glass);
cabin.position.set(0, 1.28, -0.1);
cabin.castShadow = true;
body.add(cabin);
// 지붕
box(1.24, 0.075, 1.22, paint, 0, 1.555, -0.1);
// 창문 프레임
box(1.46, 0.06, 0.09, chrome, 0, 1.2, -1.03);
// 도어 라인
box(1.66, 0.035, 0.035, chrome, 0, 0.62, 0.32);
// 스포일러
box(1.44, 0.07, 0.4, trim, 0, 1.14, -2.14);
box(0.08, 0.22, 0.09, trim, 0.54, 1.02, -2.1);
box(0.08, 0.22, 0.09, trim, -0.54, 1.02, -2.1);
// 사이드 미러
box(0.26, 0.09, 0.15, paint, 0.86, 1.12, 0.58);
box(0.26, 0.09, 0.15, paint, -0.86, 1.12, 0.58);
// 그릴 / 범퍼
box(1.1, 0.12, 0.1, trim, 0, 0.52, 2.41);
box(1.3, 0.1, 0.1, trim, 0, 0.42, -2.45);
// 배기구 x2
box(0.22, 0.1, 0.1, chrome, 0.34, 0.34, -2.46);
box(0.22, 0.1, 0.1, chrome, -0.34, 0.34, -2.46);
// 헤드라이트
var headMat = new THREE.MeshStandardMaterial({ color: 0xfffdf0, emissive: 0xfff2bd, emissiveIntensity: 1.15, roughness: 0.2 });
box(0.42, 0.14, 0.1, headMat, 0.52, 0.8, 2.4);
box(0.42, 0.14, 0.1, headMat, -0.52, 0.8, 2.4);
// 브레이크등
var tailMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xd01212, emissiveIntensity: 0.9, roughness: 0.3 });
box(0.44, 0.13, 0.09, tailMat, 0.5, 0.8, -2.46);
box(0.44, 0.13, 0.09, tailMat, -0.5, 0.8, -2.46);
// 번호판
box(0.5, 0.14, 0.05, matWhite, 0, 0.55, -2.47);
// 바퀴
var tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.34, 18);
tireGeo.rotateZ(Math.PI / 2);
var rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.355, 14);
rimGeo.rotateZ(Math.PI / 2);
var tireMat = new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 1.0 });
var hubGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.365, 8);
hubGeo.rotateZ(Math.PI / 2);
var hubMat = new THREE.MeshStandardMaterial({ color: 0x2b3d4a, metalness: 0.6, roughness: 0.5 });
var rimMat = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, metalness: 0.35, roughness: 0.35 });
var wheels = [];
[[0.94, 1.44, true], [-0.94, 1.44, true], [0.94, -1.46, false], [-0.94, -1.46, false]].forEach(function (w) {
var pivot = new THREE.Group();
pivot.position.set(w[0], 0.38, w[1]);
var spin = new THREE.Group();
var tire = new THREE.Mesh(tireGeo, tireMat);
tire.castShadow = true;
var rim = new THREE.Mesh(rimGeo, rimMat);
var hub = new THREE.Mesh(hubGeo, hubMat);
spin.add(tire); spin.add(rim); spin.add(hub);
pivot.add(spin);
group.add(pivot);
wheels.push({ pivot: pivot, spin: spin, steer: w[2] });
});
group.userData = { body: body, brakeMat: tailMat, wheels: wheels };
return group;
}
/* ---- 주인공 자동차 ---- */
var car = {
x: START.x, z: START.z, heading: START.heading,
speed: 0, steer: 0, wheelSpin: 0
};
var carGroup = createCar(0x4fc3f7, false);
scene.add(carGroup);
/* ---- NPC 자동차 ---- */
var npcs = [];
(function spawnNPC() {
var npcColors = [0xf2f7fb, 0x9ad8f2, 0xffd166, 0xff9f9f, 0xbfe9d8, 0xd9d2f7, 0x8fd3c7, 0xffe0b3, 0xbfd8f7];
var lanes = [
{ axis: 'x', road: -90, dir: 1 }, { axis: 'x', road: -30, dir: -1 },
{ axis: 'x', road: 30, dir: 1 }, { axis: 'x', road: 90, dir: -1 },
{ axis: 'x', road: 150, dir: 1 }, { axis: 'x', road: -150, dir: -1 },
{ axis: 'z', road: -90, dir: 1 }, { axis: 'z', road: -30, dir: -1 },
{ axis: 'z', road: 30, dir: 1 }, { axis: 'z', road: 90, dir: -1 },
{ axis: 'z', road: 60, dir: 1 }
];
for (var i = 0; i < lanes.length; i++) {
var L = lanes[i];
var coord = L.axis === 'x' ? L.road + 3 * L.dir : L.road - 3 * L.dir;
var base = rr(8, 14);
var g = createCar(pick(npcColors), true);
scene.add(g);
npcs.push({
group: g, axis: L.axis, coord: coord, pos: rr(-130, 130),
dir: L.dir, base: base, spd: base, speed: base, lane: L.road
});
}
})();
/* ============================================================
들어가 볼 수 있는 건물 (서우의 집 · 카페 · 마트 · 차고)
============================================================ */
var wallMeshes = [];   // 카메라 시야를 가리는 벽
var walkBoxes = [];    // 걸어 다닐 때만 막는 박스 (실내 벽·가구)
var carOnly = [];      // 차만 막는 박스 (건물 문간)
var doors = [];        // 여닫는 문
var ENTERABLE = [];    // 들어갈 수 있는 건물
var matFrameWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
var matWoodFloor = new THREE.MeshStandardMaterial({ color: 0xd9b98c, roughness: 0.9 });
var matTileFloor = new THREE.MeshStandardMaterial({ color: 0xe9f2f8, roughness: 0.55 });
var matGarageFloor = new THREE.MeshStandardMaterial({ color: 0x596874, roughness: 0.8 });
var matWoodDark = new THREE.MeshStandardMaterial({ color: 0xb98d5f, roughness: 0.8 });
var matSofa = new THREE.MeshStandardMaterial({ color: 0x74cdee, roughness: 0.88 });
var matCushion = new THREE.MeshStandardMaterial({ color: 0xf5fcff, roughness: 0.92 });
var matRug = new THREE.MeshStandardMaterial({ color: 0x59c6ec, roughness: 0.95 });
var matBedSheet = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
var matBlanket = new THREE.MeshStandardMaterial({ color: 0x7fd8fb, roughness: 0.9 });
var matScreen = new THREE.MeshStandardMaterial({ color: 0x16222b, emissive: 0x2f7ea3, emissiveIntensity: 0.6, roughness: 0.25 });
var matShelfMetal = new THREE.MeshStandardMaterial({ color: 0xdce9f2, metalness: 0.35, roughness: 0.5 });
var matGlassClear = new THREE.MeshStandardMaterial({ color: 0xc9edff, transparent: true, opacity: 0.22, metalness: 0.15, roughness: 0.08, depthWrite: false });
var matCounterTop = new THREE.MeshStandardMaterial({ color: 0x9fd6ee, roughness: 0.42 });
var matMat = new THREE.MeshStandardMaterial({ color: 0x7fc9e8, roughness: 0.95 });
var matPlant = new THREE.MeshStandardMaterial({ color: 0x4fb36c, roughness: 0.95, flatShading: true });
var matCeil = new THREE.MeshStandardMaterial({ color: 0xf7fdff, roughness: 0.95, emissive: 0xdcefff, emissiveIntensity: 0.45 });
function furn(w, h, d, mat, x, y, z, solid) {
var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
m.position.set(x, y + h / 2, z);
m.castShadow = true; m.receiveShadow = true;
world.add(m);
if (solid !== false) walkBoxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
return m;
}
function signTexture(text, bg, fg, sub) {
var c = cvs(512, 160), x = c.getContext('2d');
x.fillStyle = bg; x.fillRect(0, 0, 512, 160);
x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 9; x.strokeRect(7, 7, 498, 146);
x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
x.font = 'bold 72px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
x.fillText(text, 256, sub ? 60 : 84);
if (sub) {
x.font = '600 30px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
x.fillText(sub, 256, 124);
}
var t = new THREE.CanvasTexture(c);
if ('encoding' in t) t.encoding = THREE.sRGBEncoding;
return t;
}
function makeBuilding(cfg) {
var cx = cfg.x, cz = cfg.z, w = cfg.w, d = cfg.d, H = cfg.H;
var t = 0.34, hw = w / 2, hd = d / 2;
var door = cfg.door, du = cfg.doorU || 0, dw = cfg.doorW || 2.8, dh = cfg.doorH || 2.5;
var wallMat = cfg.wallMat, glassFront = !!cfg.glassFront;
var horizFront = (door === 'S' || door === 'N');
// 실내 바닥
var fl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.16, d - 0.3), cfg.floorMat);
fl.position.set(cx, 0.08, cz);
fl.receiveShadow = true;
world.add(fl);
// 벽면 좌표: u = 벽을 따라(중심 기준), v = 바깥으로, y = 높이(중심)
function facePos(u, v, y) {
if (door === 'S') return [cx + u, y, cz - hd - v];
if (door === 'N') return [cx + u, y, cz + hd + v];
if (door === 'W') return [cx - hw - v, y, cz + u];
return [cx + hw + v, y, cz + u];
}
var faceRot = door === 'S' ? Math.PI : door === 'N' ? 0 : door === 'W' ? -Math.PI / 2 : Math.PI / 2;
function span(mid, fixed, L, horiz, mat, y0, h, opts) {
opts = opts || {};
var ww = horiz ? L : t, dd = horiz ? t : L;
var m = new THREE.Mesh(new THREE.BoxGeometry(ww, h, dd), mat);
m.position.set(horiz ? mid : fixed, y0 + h / 2, horiz ? fixed : mid);
m.castShadow = true; m.receiveShadow = true;
world.add(m);
if (opts.col !== false) {
if (opts.cam !== false) wallMeshes.push(m);
var b = { x0: m.position.x - ww / 2, x1: m.position.x + ww / 2, z0: m.position.z - dd / 2, z1: m.position.z + dd / 2 };
obstacles.push(b);
walkBoxes.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 });
}
return m;
}
// 네 벽
['S', 'N', 'W', 'E'].forEach(function (sd) {
var horiz = (sd === 'S' || sd === 'N');
var len = horiz ? w : d;
var fixed = sd === 'S' ? cz - hd + t / 2 : sd === 'N' ? cz + hd - t / 2 : sd === 'W' ? cx - hw + t / 2 : cx + hw - t / 2;
var c0 = horiz ? cx : cz;
var segs = [];
var isFront = (sd === door);
if (isFront) {
segs.push([c0 - len / 2, c0 + du - dw / 2], [c0 + du + dw / 2, c0 + len / 2]);
// 문 위 상인방 (사람은 지나갈 수 있게 충돌 없음)
span(c0 + du, fixed, dw, horiz, wallMat, dh, H - dh, { col: false });
} else {
segs.push([c0 - len / 2, c0 + len / 2]);
}
segs.forEach(function (sg) {
var L = sg[1] - sg[0];
if (L < 0.06) return;
var mid = (sg[0] + sg[1]) / 2;
if (glassFront && isFront) {
span(mid, fixed, L, horiz, wallMat, 0, 0.46);            // 낮은 턱
span(mid, fixed, L - 0.06, horiz, matGlassClear, 0.46, H - 0.46 - 0.16, { cam: false });  // 유리
span(mid, fixed, L, horiz, matFrameWhite, H - 0.16, 0.16); // 상단 들보
var mull = (L > 3.2) ? 1 : 0;
if (mull) span(mid, fixed, 0.14, horiz, matFrameWhite, 0.46, H - 0.62, { col: false });
} else {
span(mid, fixed, L, horiz, wallMat, 0, H);
}
});
});
// 문간은 차가 못 들어오게 따로 막아 둔다 (문을 열면 통과)
var carBlock = (function doorBlockForCar() {
var b = facePos(du, -0.2, 0);
var ww = horizFront ? dw : 1.4, dd = horizFront ? 1.4 : dw;
var blk = { x0: b[0] - ww / 2, x1: b[0] + ww / 2, z0: b[2] - dd / 2, z1: b[2] + dd / 2, door: null };
carOnly.push(blk);
return blk;
})();
// 문틀 · 열린 문짝 · 현관 매트
function at(u, v, y, uLen, yLen, vLen, mat, opts) {
opts = opts || {};
var horiz = horizFront;
var ww = horiz ? uLen : vLen, dd = horiz ? vLen : uLen;
var p = facePos(u, v, y);
var m = new THREE.Mesh(new THREE.BoxGeometry(ww, yLen, dd), mat);
m.position.set(p[0], p[1], p[2]);
m.castShadow = true; m.receiveShadow = true;
world.add(m);
if (opts.col) walkBoxes.push({ x0: p[0] - ww / 2, x1: p[0] + ww / 2, z0: p[2] - dd / 2, z1: p[2] + dd / 2 });
return m;
}
at(du - dw / 2 - 0.08, 0.04, dh / 2 + 0.08, 0.16, dh + 0.16, 0.24, matFrameWhite);
at(du + dw / 2 + 0.08, 0.04, dh / 2 + 0.08, 0.16, dh + 0.16, 0.24, matFrameWhite);
at(du, 0.04, dh + 0.08, dw + 0.32, 0.16, 0.24, matFrameWhite);
// 여닫는 문짝 (문을 열면 통과, 닫혀 있으면 막힘)
var faceX, faceZ, baseYaw, swingSign;
if (horizFront) { faceX = cx + du; faceZ = (door === 'S' ? cz - hd : cz + hd); }
else { faceX = (door === 'W' ? cx - hw : cx + hw); faceZ = cz + du; }
baseYaw = horizFront ? 0 : -Math.PI / 2;
swingSign = (door === 'S' || door === 'E') ? 1 : -1;
var isDouble = cfg.doorType === 'double';
var leafW = isDouble ? dw / 2 : dw;
var swings = [];
function makeLeaf(hx, hz, yaw, sgn, wdt) {
var piv = new THREE.Group();
piv.position.set(hx, 0, hz);
piv.rotation.y = yaw;
var sw = new THREE.Group();
piv.add(sw);
var leaf = new THREE.Mesh(new THREE.BoxGeometry(wdt - 0.05, dh - 0.06, 0.12), cfg.doorMat);
leaf.position.set(wdt / 2, dh / 2 + 0.03, 0);
leaf.castShadow = true; leaf.receiveShadow = true;
sw.add(leaf);
var knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), matMetal);
knob.position.set(wdt - 0.32, 1.02, 0.11);
sw.add(knob);
world.add(piv);
swings.push({ g: sw, s: sgn });
}
if (horizFront) {
makeLeaf(cx + du - dw / 2, faceZ, baseYaw, swingSign, leafW);
if (isDouble) makeLeaf(cx + du + dw / 2, faceZ, Math.PI, -swingSign, leafW);
} else {
makeLeaf(faceX, cz + du - dw / 2, baseYaw, swingSign, leafW);
if (isDouble) makeLeaf(faceX, cz + du + dw / 2, Math.PI / 2, -swingSign, leafW);
}
var cbox;
if (horizFront) cbox = { x0: cx + du - dw / 2 - 0.06, x1: cx + du + dw / 2 + 0.06, z0: faceZ - 0.2, z1: faceZ + 0.2 };
else cbox = { x0: faceX - 0.2, x1: faceX + 0.2, z0: cz + du - dw / 2 - 0.06, z1: cz + du + dw / 2 + 0.06 };
var doorRec = {
name: cfg.name || '건물', centerX: faceX, centerZ: faceZ,
dw: dw, dh: dh, swings: swings, amt: 0, want: 0, closedBox: cbox, big: isDouble
};
doors.push(doorRec);
carBlock.door = doorRec;
if (cfg.plate) {
var pl = facePos(du + dw / 2 + 0.72, 0.05, 1.62);
var pm = new THREE.Mesh(new THREE.BoxGeometry(horizFront ? 0.82 : 0.06, 0.38, horizFront ? 0.06 : 0.82), matWhite);
pm.position.set(pl[0], pl[1], pl[2]);
world.add(pm);
var pt = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.32),
new THREE.MeshStandardMaterial({ map: signTexture(cfg.plate, '#ffffff', '#1f6f96', ''), roughness: 0.6 }));
var pl2 = facePos(du + dw / 2 + 0.72, 0.09, 1.62);
pt.position.set(pl2[0], pl2[1], pl2[2]);
pt.rotation.y = faceRot;
world.add(pt);
}
// 현관 매트
at(du, 0.85, 0.045, dw * 0.78, 0.05, 1.2, matMat);
// 문 위 간판
var sg2 = facePos(du, 0.07, cfg.signY || (dh + 0.78));
var sMat = new THREE.MeshStandardMaterial({ map: signTexture(cfg.sign, cfg.signBg, '#ffffff', cfg.signSub), roughness: 0.5, metalness: 0.05 });
var sm = new THREE.Mesh(new THREE.PlaneGeometry(cfg.signW || 3.6, cfg.signH || 0.95), sMat);
sm.position.set(sg2[0], sg2[1], sg2[2]);
sm.rotation.y = faceRot;
world.add(sm);
// 앞면 창 (일반 벽 건물)
if (!glassFront && cfg.windows) {
cfg.windows.forEach(function (win) {
var p = facePos(win[0], -0.02, win[2]);
var fm = new THREE.Mesh(new THREE.BoxGeometry(win[1] + 0.24, win[3] + 0.24, 0.1), matFrameWhite);
fm.position.set(p[0], p[1], p[2]);
world.add(fm);
var gm = new THREE.Mesh(new THREE.BoxGeometry(win[1], win[3], 0.14), new THREE.MeshStandardMaterial({ color: 0x74c6e8, emissive: 0x3d8db5, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.2 }));
gm.position.set(p[0], p[1], p[2]);
world.add(gm);
});
}
// 지붕
if (cfg.roof === 'gable') {
var rg = new THREE.ConeGeometry(1, 1, 4, 1);
rg.rotateY(Math.PI / 4);
var roof = new THREE.Mesh(rg, cfg.roofMat);
roof.scale.set(w * 1.12 / Math.SQRT2, cfg.roofH || 2.9, d * 1.12 / Math.SQRT2);
roof.position.set(cx, H + (cfg.roofH || 2.9) / 2 - 0.25, cz);
roof.castShadow = true;
world.add(roof);
var chim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.9), cfg.roofMat);
chim.position.set(cx + w * 0.24, H + (cfg.roofH || 2.9) * 0.72, cz - d * 0.16);
chim.castShadow = true;
world.add(chim);
} else {
var cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.42, d + 0.7), cfg.roofMat);
cap.position.set(cx, H + 0.21, cz);
cap.castShadow = true; cap.receiveShadow = true;
world.add(cap);
var parG = new THREE.Mesh(new THREE.BoxGeometry(w + 0.75, 0.5, d + 0.75), wallMat);
parG.position.set(cx, H + 0.1, cz);
world.add(parG);
}
// 천장 (실내에서 위가 뚫려 보이지 않게)
var ceil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.14, d - 0.4), matCeil);
ceil.position.set(cx, H - 0.08, cz);
world.add(ceil);
// 실내 조명
var lt = new THREE.PointLight(cfg.lightColor || 0xfff1d6, cfg.lightPower || 0.85, Math.max(w, d) * 1.9, 2);
lt.position.set(cx, H - 0.55, cz);
world.add(lt);
cfg.interior(cx, cz, hw, hd, H);
ENTERABLE.push({ x: cx, z: cz, w: w, d: d, h: H, name: cfg.name || '' });
return { x: cx, z: cz, w: w, d: d, h: H, door: door };   // door: 사용하지 않음(검사용)
}
/* ---- 1. 서우의 집 (시작 지점 바로 옆, 하늘색 지붕) ---- */
var HOUSE = makeBuilding({
x: -49.5, z: 49.5, w: 12, d: 10, H: 3.6,
name: '서우의 집',
door: 'S', doorU: -2.0, doorW: 2.7, doorH: 2.45,
signY: 2.98, signW: 2.9, signH: 0.6,
wallMat: new THREE.MeshStandardMaterial({ color: 0xb2ddf6, roughness: 0.85 }),
floorMat: matWoodFloor,
roofMat: new THREE.MeshStandardMaterial({ color: 0x1a5680, roughness: 0.62 }),
doorMat: new THREE.MeshStandardMaterial({ color: 0x63c6ee, roughness: 0.6 }),
roof: 'gable', roofH: 2.9,
sign: 'MY HOME', signSub: 'SEO WOO', signBg: '#2f9fd8',
windows: [[3.1, 1.9, 1.9, 1.35], [-5.0, 1.5, 1.9, 1.35]],
lightColor: 0xfff0d0, lightPower: 0.7,
interior: function (cx, cz, hw, hd) {
// 침대 (북서쪽)
furn(2.3, 0.42, 3.4, matWoodDark, cx - 3.5, 0.12, cz + 2.6);
furn(2.16, 0.28, 3.2, matBedSheet, cx - 3.5, 0.54, cz + 2.6);
furn(2.2, 0.16, 1.5, matBlanket, cx - 3.5, 0.8, cz + 1.9);
furn(0.9, 0.18, 0.5, matCushion, cx - 3.5, 0.82, cz + 3.9);
// 소파 (동쪽 벽을 등지고 서쪽을 봄)
furn(1.0, 0.42, 2.6, matSofa, cx + 4.3, 0.2, cz - 1.4);
furn(0.34, 0.95, 2.6, matSofa, cx + 4.75, 0.2, cz - 1.4);
furn(0.9, 0.16, 0.8, matCushion, cx + 4.3, 0.62, cz - 2.0, false);
furn(0.9, 0.16, 0.8, matCushion, cx + 4.3, 0.62, cz - 0.8, false);
// 거실 테이블
furn(0.6, 0.4, 1.6, matWoodDark, cx + 2.4, 0.2, cz - 1.4);
// 하늘색 러그
furn(3.6, 0.03, 3.2, matRug, cx + 2.6, 0.17, cz - 1.4, false);
// TV (서쪽 벽)
furn(0.5, 0.55, 2.2, matWoodDark, cx - 3.4, 0.2, cz - 2.4);
furn(0.18, 1.15, 1.9, matScreen, cx - 3.5, 0.78, cz - 2.4);
// 책장 · 화분 · 천장 조명
furn(1.8, 1.7, 0.5, matWoodDark, cx + 2.2, 0.16, cz + 4.2);
var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.4, 12), matFrameWhite);
pot.position.set(cx - 5.0, 0.28, cz - 3.9); world.add(pot);
var leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), matPlant);
leaf.position.set(cx - 5.0, 0.92, cz - 3.9); world.add(leaf);
walkBoxes.push({ x0: cx - 5.3, x1: cx - 4.7, z0: cz - 4.2, z1: cz - 3.6 });
var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe9b8, emissiveIntensity: 1.4, roughness: 0.4 }));
lamp.position.set(cx + 0.6, 2.85, cz - 0.6); world.add(lamp);
}
});
/* 서우의 집 앞 꽃밭 · 덤불 */
(function houseGarden() {
var fx = -49.5, fz = 49.5;
var flowerMats = [0xff9ec4, 0xffd166, 0xffffff, 0xc9a8ff, 0xff8f8f].map(function (c) {
return new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
});
var stemMat = new THREE.MeshStandardMaterial({ color: 0x4fb36c, roughness: 0.95 });
for (var i = 0; i < 14; i++) {
var gx = fx - 5.6 + i * 0.82;
if (gx > fx - 4.5 && gx < fx + 0.5) continue;   // 문 앞은 비움
var gz = fz - 5 - 1.15;
var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6), stemMat);
stem.position.set(gx, 0.17, gz);
world.add(stem);
var petal = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), flowerMats[i % flowerMats.length]);
petal.position.set(gx, 0.4, gz);
petal.scale.y = 0.8;
world.add(petal);
}
[[fx - 5.7, fz - 5.9], [fx + 5.7, fz - 5.9]].forEach(function (p) {
var bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x49b266, roughness: 0.95, flatShading: true }));
bush.position.set(p[0], 0.5, p[1]);
bush.castShadow = true;
world.add(bush);
walkBoxes.push({ x0: p[0] - 0.5, x1: p[0] + 0.5, z0: p[1] - 0.5, z1: p[1] + 0.5 });
});
})();
/* ---- 2. 하늘색 카페 (공원 북쪽) ---- */
var CAFE = makeBuilding({
x: -10.5, z: -49.5, w: 13, d: 10, H: 3.9,
name: '카페',
door: 'N', doorU: 2.0, doorW: 2.9, doorH: 2.55,
wallMat: new THREE.MeshStandardMaterial({ color: 0xe8f5fc, roughness: 0.8 }),
floorMat: matWoodFloor,
roofMat: new THREE.MeshStandardMaterial({ color: 0x7fd4f2, roughness: 0.7 }),
doorMat: new THREE.MeshStandardMaterial({ color: 0x8fd6f0, roughness: 0.55 }),
roof: 'flat', glassFront: true,
sign: 'CAFE', signSub: 'SKY BLUE', signBg: '#2f9fd8', signW: 3.0, signH: 0.9,
lightColor: 0xffeccd, lightPower: 0.7,
interior: function (cx, cz, hw, hd, H) {
// 카운터 (남쪽)
furn(5.4, 1.02, 0.85, matFrameWhite, cx - 1.2, 0.16, cz + 3.6);
furn(5.6, 0.1, 0.95, matCounterTop, cx - 1.2, 1.18, cz + 3.6);
// 커피 머신 · 케이크 진열
furn(0.75, 0.62, 0.6, matShelfMetal, cx - 2.9, 1.28, cz + 3.65);
var caseG = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.62), matGlassClear);
caseG.position.set(cx - 0.4, 1.5, cz + 3.65); world.add(caseG);
furn(1.4, 0.06, 0.55, matCushion, cx - 0.4, 1.3, cz + 3.65, false);
// 테이블 3개 + 의자
var tPos = [[cx - 3.6, cz - 1.6], [cx + 0.4, cz - 2.4], [cx + 3.9, cz - 1.0]];
tPos.forEach(function (p) {
var top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.09, 20), matCounterTop);
top.position.set(p[0], 0.78, p[1]); top.castShadow = true; world.add(top);
var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.74, 10), matDarkMetal);
leg.position.set(p[0], 0.37, p[1]); world.add(leg);
walkBoxes.push({ x0: p[0] - 0.62, x1: p[0] + 0.62, z0: p[1] - 0.62, z1: p[1] + 0.62 });
[[0.95, 0], [-0.95, 0], [0, 0.95], [0, -0.95]].forEach(function (o) {
var st = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.44, 12), matSofa);
st.position.set(p[0] + o[0], 0.22, p[1] + o[1]); st.castShadow = true; world.add(st);
});
});
// 메뉴판
furn(0.12, 1.5, 1.9, matScreen, cx - 5.9, 0.9, cz + 0.6);
// 화분 · 펜던트
var pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 12), matFrameWhite);
pot2.position.set(cx + 5.4, 0.35, cz - 4.0); world.add(pot2);
var leaf2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), matPlant);
leaf2.position.set(cx + 5.4, 1.15, cz - 4.0); world.add(leaf2);
walkBoxes.push({ x0: cx + 5.0, x1: cx + 5.8, z0: cz - 4.4, z1: cz - 3.6 });
[-2.2, 2.2].forEach(function (dx) {
var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), matDarkMetal);
cord.position.set(cx + dx, H - 0.5, cz - 0.8); world.add(cord);
var sh = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.32, 12, 1, true), matFrameWhite);
sh.position.set(cx + dx, H - 1.05, cz - 0.8); world.add(sh);
var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffe6a8, emissiveIntensity: 1.5, roughness: 0.4 }));
bulb.position.set(cx + dx, H - 1.18, cz - 0.8); world.add(bulb);
});
}
});
/* ---- 3. 편의점 · 마트 (공원 동쪽) ---- */
var MART = makeBuilding({
x: 49.5, z: -10.5, w: 14, d: 10, H: 3.75,
name: '마트',
door: 'W', doorU: 0, doorW: 3.0, doorH: 2.6,
wallMat: new THREE.MeshStandardMaterial({ color: 0xf0f9fd, roughness: 0.8 }),
floorMat: matTileFloor,
roofMat: new THREE.MeshStandardMaterial({ color: 0x6fcdf0, roughness: 0.7 }),
doorMat: new THREE.MeshStandardMaterial({ color: 0xa7e6fb, roughness: 0.5 }),
roof: 'flat', glassFront: true,
sign: 'MART', signSub: '24 HOURS', signBg: '#2f9fd8', signW: 3.2, signH: 0.9,
lightColor: 0xf2fbff, lightPower: 0.8,
interior: function (cx, cz, hw, hd) {
var cols = [0xff9f9f, 0xffd166, 0x9ad8f2, 0xbfe9d8, 0xd9d2f7, 0xffffff, 0xffb3e0, 0xffc48a];
var prodMats = cols.map(function (c) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }); });
var boardMat = new THREE.MeshStandardMaterial({ color: 0xe6f3fb, roughness: 0.7 });
// 진열대 두 줄 (3단)
[-1.0, 2.7].forEach(function (dz) {
furn(6.4, 0.1, 0.92, boardMat, cx + 1.4, 1.92, cz + dz, false);
[0.66, 1.2, 1.74].forEach(function (by) {
furn(6.4, 0.07, 0.9, boardMat, cx + 1.4, by, cz + dz, false);
for (var k = 0; k < 8; k++) {
furn(0.24, 0.22 + (k % 3) * 0.07, 0.28, pick(prodMats),
cx - 1.5 + k * 0.76, by + 0.07, cz + dz + ((k % 2) ? 0.16 : -0.16), false);
}
});
[-3.1, 3.1].forEach(function (dx) {
furn(0.16, 1.98, 0.9, matShelfMetal, cx + 1.4 + dx, 0.16, cz + dz, false);
});
walkBoxes.push({ x0: cx + 1.4 - 3.3, x1: cx + 1.4 + 3.3, z0: cz + dz - 0.48, z1: cz + dz + 0.48 });
});
// 음료 냉장고 (동쪽 벽, 유리 앞문)
var frMat = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.6 });
furn(0.12, 2.3, 4.0, frMat, cx + 6.34, 0.16, cz - 1.4, false);          // 뒤판
furn(0.95, 0.12, 4.0, frMat, cx + 5.9, 0.16, cz - 1.4, false);           // 바닥
furn(0.95, 0.12, 4.0, frMat, cx + 5.9, 2.34, cz - 1.4, false);           // 천장
furn(0.95, 2.3, 0.12, frMat, cx + 5.9, 0.16, cz - 3.34, false);          // 옆판
furn(0.95, 2.3, 0.12, frMat, cx + 5.9, 0.16, cz + 0.54, false);          // 옆판
[0.86, 1.46, 2.06].forEach(function (y) { furn(0.9, 0.08, 3.8, frMat, cx + 5.9, y, cz - 1.4, false); });
var fg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 3.7), matGlassClear);
fg.position.set(cx + 5.42, 1.28, cz - 1.4); world.add(fg);
for (var i = 0; i < 15; i++) {
furn(0.16, 0.3, 0.16, pick(prodMats), cx + 5.72, 0.25 + (i % 3) * 0.6, cz - 3.05 + Math.floor(i / 3) * 0.86, false);
}
walkBoxes.push({ x0: cx + 5.35, x1: cx + 6.45, z0: cz - 3.45, z1: cz + 0.65 });
// 계산대
furn(3.0, 1.0, 0.9, matFrameWhite, cx - 4.6, 0.16, cz - 3.0);
furn(3.2, 0.1, 1.0, matCounterTop, cx - 4.6, 1.16, cz - 3.0);
furn(0.4, 0.35, 0.3, matDarkMetal, cx - 4.0, 1.26, cz - 3.0, false);
// 카트 두 대
furn(0.55, 0.75, 0.9, matShelfMetal, cx + 5.2, 0.16, cz + 3.2);
furn(0.55, 0.75, 0.9, matShelfMetal, cx + 5.2, 0.16, cz + 4.1);
// 입구 하늘색 러그
furn(2.6, 0.02, 2.2, matRug, cx - 4.6, 0.17, cz + 3.4, false);
}
});
/* ---- 4. 자동차 차고 · 쇼룸 (공원 남쪽) ---- */
var GARAGE = makeBuilding({
x: 10.5, z: 49.5, w: 16, d: 12, H: 5.0,
name: '자동차 쇼룸',
door: 'S', doorU: 0, doorW: 4.4, doorH: 3.5,
wallMat: new THREE.MeshStandardMaterial({ color: 0xe9f6fc, roughness: 0.75 }),
floorMat: matGarageFloor,
roofMat: new THREE.MeshStandardMaterial({ color: 0x5cbde4, roughness: 0.7 }),
doorMat: new THREE.MeshStandardMaterial({ color: 0x9fe2fa, roughness: 0.45, metalness: 0.2 }),
roof: 'flat', glassFront: true,
sign: 'GARAGE', signSub: 'CAR SHOWROOM', signBg: '#2f9fd8', signW: 4.4, signH: 1.05,
lightColor: 0xeaf7ff, lightPower: 0.85,
interior: function (cx, cz, hw, hd) {
// 전시 차량
var show = createCar(0x9be3ff, true);
show.position.set(cx + 1.2, 0.02, cz + 0.6);
show.rotation.y = 0.9;
show.traverse(function (o) {
if (o.isMesh && o.material && !o.material.transparent && o.material.metalness > 0.4) {
o.material.metalness = 0.12;
o.material.roughness = 0.45;
}
});
world.add(show);
walkBoxes.push({ x0: cx + 1.2 - 2.6, x1: cx + 1.2 + 2.6, z0: cz + 0.6 - 2.6, z1: cz + 0.6 + 2.6 });
// 차 밑 원형 표시
var disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.04, 32), new THREE.MeshStandardMaterial({ color: 0x8fd6f2, roughness: 0.8 }));
disc.position.set(cx + 1.2, 0.19, cz + 0.6); world.add(disc);
// 안내 데스크
furn(3.4, 1.0, 1.0, matFrameWhite, cx - 5.6, 0.16, cz - 3.6);
furn(3.6, 0.1, 1.1, matCounterTop, cx - 5.6, 1.16, cz - 3.6);
// 공구 선반 (동쪽 벽)
furn(0.7, 2.2, 4.0, matShelfMetal, cx + 7.4, 0.16, cz - 2.6);
// 타이어 더미
for (var i = 0; i < 3; i++) {
var tyre = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 8, 16), new THREE.MeshStandardMaterial({ color: 0x1a2228, roughness: 1 }));
tyre.position.set(cx - 6.4, 0.24 + i * 0.34, cz + 3.6);
tyre.rotation.x = Math.PI / 2;
world.add(tyre);
}
walkBoxes.push({ x0: cx - 7.0, x1: cx - 5.8, z0: cz + 3.0, z1: cz + 4.2 });
// 바닥 하늘색 라인
furn(0.5, 0.02, 9.5, new THREE.MeshStandardMaterial({ color: 0x6fd2ff, roughness: 0.6 }), cx - 1.8, 0.17, cz, false);
}
});
/* ---- 5. 서우의 개인 차고 (집 바로 옆, 양쪽으로 열리는 큰 차고 문) ---- */
var MYGARAGE = makeBuilding({
x: -60.8, z: 49.5, w: 8.4, d: 8, H: 4.4,
name: '서우의 차고',
door: 'S', doorU: 0, doorW: 4.6, doorH: 3.3, doorType: 'double',
wallMat: new THREE.MeshStandardMaterial({ color: 0xcfe9f8, roughness: 0.8 }),
floorMat: matGarageFloor,
roofMat: new THREE.MeshStandardMaterial({ color: 0x2f9fd8, roughness: 0.7 }),
doorMat: new THREE.MeshStandardMaterial({ color: 0xa9e6fb, roughness: 0.5, metalness: 0.15 }),
roof: 'flat',
sign: 'MY GARAGE', signSub: 'SEO WOO PARKING', signBg: '#2f9fd8', signW: 3.2, signH: 0.72, signY: 3.88,
lightColor: 0xeaf7ff, lightPower: 0.85,
interior: function (cx, cz, hw, hd) {
// 신발장 · 공구 선반 (동쪽 벽)
furn(0.55, 1.7, 2.6, matShelfMetal, cx + 3.5, 0.16, cz + 0.4);
// 작업대 (서쪽 벽)
furn(0.7, 0.9, 2.0, matWoodDark, cx - 3.5, 0.16, cz - 1.6);
furn(0.8, 0.08, 2.1, matCounterTop, cx - 3.5, 1.06, cz - 1.6);
// 타이어 3개 (북서 코너)
for (var i = 0; i < 3; i++) {
var tyre = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 8, 14), new THREE.MeshStandardMaterial({ color: 0x1a2228, roughness: 1 }));
tyre.position.set(cx - 3.1, 0.34 + i * 0.3, cz + 3.2);
tyre.rotation.x = Math.PI / 2;
world.add(tyre);
}
walkBoxes.push({ x0: cx - 3.6, x1: cx - 2.6, z0: cz + 2.8, z1: cz + 3.6 });
// 바닥 주차 라인
furn(0.1, 0.02, 6.4, new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.7 }), cx - 1.9, 0.17, cz, false);
furn(0.1, 0.02, 6.4, new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.7 }), cx + 1.9, 0.17, cz, false);
// 천장 조명
var gl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff4ff, emissiveIntensity: 1.6, roughness: 0.4 }));
gl.position.set(cx, 4.1, cz);
world.add(gl);
}
});
/* 차고 앞 드라이브웨이 */
(function driveway() {
var pad = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 8.2), new THREE.MeshStandardMaterial({ color: 0xd3dee6, roughness: 0.92 }));
pad.rotation.x = -Math.PI / 2;
pad.position.set(-60.8, 0.045, 41.6);
pad.receiveShadow = true;
world.add(pad);
})();
/* ---- 6~10. 이웃집 5채 (사람마다 자기 집) ---- */
function houseLamp(cx, cz, y) {
var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe9b8, emissiveIntensity: 1.3, roughness: 0.4 }));
lamp.position.set(cx, y, cz);
world.add(lamp);
}
function neighborHouse(c) {
return makeBuilding({
x: c.x, z: c.z, w: 9, d: 8, H: 3.2,
name: c.name + '의 집',
door: c.door, doorU: 0, doorW: 2.3, doorH: 2.25,
wallMat: new THREE.MeshStandardMaterial({ color: c.wall, roughness: 0.85 }),
floorMat: matWoodFloor,
roofMat: new THREE.MeshStandardMaterial({ color: c.roof, roughness: 0.62 }),
doorMat: new THREE.MeshStandardMaterial({ color: c.doorCol, roughness: 0.6 }),
roof: 'gable', roofH: 2.3,
sign: c.name, signSub: 'MY HOUSE', signBg: c.signBg, signW: 1.9, signH: 0.54, signY: 2.86,
plate: c.name,
windows: [[-2.5, 1.2, 1.72, 1.0]],
lightColor: 0xfff3da, lightPower: 0.6,
interior: c.interior
});
}
var NB1 = neighborHouse({
x: -70.5, z: 49.5, door: 'S',
name: '민준', wall: 0xfff0f5, roof: 0xf7a8c0, doorCol: 0xffc2d4, signBg: '#e2749a',
interior: function (cx, cz) {
furn(1.05, 0.42, 2.5, matWoodDark, cx - 2.9, 0.16, cz + 1.1);
furn(1.0, 0.26, 2.4, matBedSheet, cx - 2.9, 0.58, cz + 1.1);
furn(1.0, 0.14, 1.1, matBlanket, cx - 2.9, 0.84, cz + 0.5);
furn(1.5, 0.72, 0.7, matWoodDark, cx + 2.5, 0.16, cz + 3.0);
furn(0.55, 0.55, 0.55, matSofa, cx + 2.5, 0.16, cz + 2.1, false);
furn(2.2, 0.03, 1.8, matRug, cx + 0.4, 0.2, cz - 1.4, false);
var p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.38, 12), matFrameWhite);
p.position.set(cx + 3.3, 0.35, cz - 3.1); world.add(p);
var lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), matPlant);
lf.position.set(cx + 3.3, 0.9, cz - 3.1); world.add(lf);
houseLamp(cx - 0.4, cz - 0.4, 2.85);
}
});
var NB2 = neighborHouse({
x: -70.5, z: 70.5, door: 'W',
name: '하늘', wall: 0xf0fff8, roof: 0x8fd8b8, doorCol: 0xb9ecd4, signBg: '#4aa98a',
interior: function (cx, cz) {
furn(0.95, 0.42, 2.2, matSofa, cx + 2.8, 0.16, cz - 0.2);
furn(0.3, 0.9, 2.2, matSofa, cx + 3.2, 0.16, cz - 0.2);
furn(1.4, 0.4, 0.75, matWoodDark, cx + 0.9, 0.16, cz - 0.2);
furn(0.2, 1.1, 1.5, matScreen, cx - 3.3, 0.5, cz - 0.2);
furn(0.5, 0.45, 1.6, matWoodDark, cx - 3.2, 0.16, cz - 0.2);
furn(2.6, 0.03, 2.2, matRug, cx + 1.3, 0.2, cz - 0.2, false);
houseLamp(cx, cz + 2.4, 2.85);
}
});
var NB3 = neighborHouse({
x: -49.5, z: 70.5, door: 'N',
name: '지우', wall: 0xfff9ec, roof: 0xf7dd8a, doorCol: 0xffeaa8, signBg: '#c9a227',
interior: function (cx, cz) {
furn(3.2, 1.0, 0.75, matFrameWhite, cx + 1.0, 0.16, cz + 3.2);
furn(3.3, 0.08, 0.85, matCounterTop, cx + 1.0, 1.16, cz + 3.2);
furn(0.7, 0.5, 0.5, matShelfMetal, cx + 1.6, 1.24, cz + 3.2, false);
furn(0.75, 2.0, 0.62, matShelfMetal, cx - 3.3, 0.16, cz + 2.3);
furn(1.5, 0.72, 1.1, matWoodDark, cx - 1.2, 0.16, cz - 0.8);
furn(0.5, 0.45, 0.5, matSofa, cx - 2.4, 0.16, cz - 0.8, false);
furn(0.5, 0.45, 0.5, matSofa, cx, 0.16, cz - 0.8, false);
houseLamp(cx, cz + 0.4, 2.85);
}
});
var NB4 = neighborHouse({
x: -49.5, z: 10.5, door: 'N',
name: '수빈', wall: 0xf7f2ff, roof: 0xc4aeea, doorCol: 0xdccbf7, signBg: '#8a6fc4',
interior: function (cx, cz) {
furn(0.55, 2.0, 2.6, matWoodDark, cx - 3.4, 0.16, cz + 0.5);
furn(1.05, 0.42, 2.4, matWoodDark, cx + 2.8, 0.16, cz + 0.7);
furn(1.0, 0.26, 2.3, matBedSheet, cx + 2.8, 0.58, cz + 0.7);
furn(1.4, 0.72, 0.65, matWoodDark, cx + 0.4, 0.16, cz - 3.0);
furn(0.5, 0.5, 0.5, matSofa, cx + 0.4, 0.16, cz - 2.1, false);
houseLamp(cx, cz + 0.2, 2.85);
}
});
var NB5 = neighborHouse({
x: -70.5, z: 10.5, door: 'N',
name: '도윤', wall: 0xfff4ea, roof: 0xf8c39a, doorCol: 0xffd8b8, signBg: '#d08154',
interior: function (cx, cz) {
furn(1.9, 0.42, 2.2, matWoodDark, cx - 1.4, 0.16, cz + 2.3);
furn(1.86, 0.26, 2.1, matBedSheet, cx - 1.4, 0.58, cz + 2.3);
furn(1.86, 0.14, 1.0, matBlanket, cx - 1.4, 0.84, cz + 1.8);
furn(1.7, 1.4, 0.55, matWoodDark, cx + 3.0, 0.16, cz - 1.6);
furn(1.1, 0.42, 1.6, matSofa, cx + 0.9, 0.16, cz - 2.6);
furn(2.0, 0.03, 1.6, matRug, cx + 1.4, 0.2, cz - 0.4, false);
houseLamp(cx + 0.4, cz - 0.2, 2.85);
}
});
/* ============================================================
걸어 다니는 캐릭터 (하늘색)
============================================================ */
function createPlayer() {
var g = new THREE.Group();
var body = new THREE.Group();
g.add(body);
var matSky = new THREE.MeshStandardMaterial({ color: 0x63ccf7, roughness: 0.55, metalness: 0.05 });
var matSkyDeep = new THREE.MeshStandardMaterial({ color: 0x2e9fd8, roughness: 0.6 });
var matSkin = new THREE.MeshStandardMaterial({ color: 0xfff0e4, roughness: 0.85 });
var matEye = new THREE.MeshStandardMaterial({ color: 0x123244, roughness: 0.45 });
var matCheek = new THREE.MeshStandardMaterial({ color: 0xffb4c8, roughness: 0.9 });
var matShoe = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.58, 18), matSky);
torso.position.y = 0.79; torso.castShadow = true; body.add(torso);
var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 12), matSkin);
neck.position.y = 1.1; body.add(neck);
for (var bi = 0; bi < 2; bi++) {
var bt = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
bt.position.set(0, 0.93 - bi * 0.15, 0.275 - bi * 0.018);
body.add(bt);
}
var head = new THREE.Mesh(new THREE.SphereGeometry(0.305, 20, 16), matSkin);
head.position.y = 1.4; head.castShadow = true; body.add(head);
var hair = new THREE.Mesh(new THREE.SphereGeometry(0.322, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), matSkyDeep);
hair.position.y = 1.42; body.add(hair);
var bang = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), matSkyDeep);
bang.position.set(0, 1.53, 0.2); bang.scale.set(1.25, 0.5, 0.6); body.add(bang);
[-1, 1].forEach(function (s) {
var tail = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), matSkyDeep);
tail.position.set(s * 0.27, 1.35, -0.05);
tail.scale.set(1, 1.4, 1);
body.add(tail);
});
[-1, 1].forEach(function (s) {
var eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), matEye);
eye.position.set(s * 0.105, 1.42, 0.27); eye.scale.set(1, 1.3, 0.75); body.add(eye);
var ck = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), matCheek);
ck.position.set(s * 0.175, 1.33, 0.255); ck.scale.set(1, 0.6, 0.45); body.add(ck);
});
var mouth = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 6, 12, Math.PI), matEye);
mouth.position.set(0, 1.33, 0.285); mouth.rotation.z = Math.PI; body.add(mouth);
var arms = [];
[-1, 1].forEach(function (s) {
var pivot = new THREE.Group();
pivot.position.set(s * 0.27, 1.02, 0);
var up = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.36, 10), matSky);
up.position.y = -0.18; up.castShadow = true; pivot.add(up);
var hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), matSkin);
hand.position.y = -0.38; pivot.add(hand);
pivot.rotation.z = s * 0.2;
body.add(pivot);
arms.push(pivot);
});
var legs = [];
[-1, 1].forEach(function (s) {
var pivot = new THREE.Group();
pivot.position.set(s * 0.115, 0.52, 0);
var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.44, 10), matSkyDeep);
leg.position.y = -0.22; leg.castShadow = true; pivot.add(leg);
var shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.24), matShoe);
shoe.position.set(0, -0.45, 0.05); shoe.castShadow = true; pivot.add(shoe);
body.add(pivot);
legs.push(pivot);
});
g.userData = { body: body, arms: arms, legs: legs, head: head };
return g;
}
var playerGroup = createPlayer();
playerGroup.visible = true;
playerGroup.position.set(START.x, 0, START.z);
scene.add(playerGroup);
var player = { x: START.x, z: START.z, y: 0, vy: 0, heading: START.heading, speed: 0, onGround: true, phase: 0 };
var mode = 'walk';
var ENTER_DIST = 3.7;
var WALK_MAX = 5.6, WALK_ACCEL = 26, WALK_DECEL = 20, TURN_RATE = 2.9, GRAVITY = 20, JUMP_V = 6.4;
var jumpLatch = false;
/* ============================================================
사람들 (NPC 보행자) — 집을 오가고 신호등을 지킨다
============================================================ */
var PED_SKIN = [0xffe9dc, 0xffdcc2, 0xf6cba4, 0xe8b98f];
var PED_HAIR = [0x33241c, 0x4d3220, 0x26252c, 0x6b4326, 0xc7a06a, 0x2f4a63, 0x6d3450, 0x8a2f3a];
var PED_TOP = [0x8fd6f2, 0xffb3c7, 0xffe08a, 0xb7e6c4, 0xc9b8f0, 0xffd0a8, 0x9fe2d6, 0xf7fbff, 0x7fb8e8, 0xff9f9f, 0xa8d8a0, 0xd7c0a8, 0x5fc6ef];
var PED_BOT = [0x35506b, 0x6d7f8c, 0x4a5b6e, 0xa9755b, 0x2f3d4a, 0x5b6b7a, 0x445a86];
var PED_SHOE = [0xffffff, 0x2b3642, 0xe8eef4, 0x7a6a5a];
function createPerson(o) {
o = o || {};
var g = new THREE.Group();
var body = new THREE.Group();
g.add(body);
var matTop = new THREE.MeshStandardMaterial({ color: o.top || 0x8fd6f2, roughness: 0.78 });
var matBot = new THREE.MeshStandardMaterial({ color: o.bottom || 0x35506b, roughness: 0.82 });
var matSkin = new THREE.MeshStandardMaterial({ color: o.skin || 0xffe6d5, roughness: 0.85 });
var matHair = new THREE.MeshStandardMaterial({ color: o.hair || 0x33241c, roughness: 0.8 });
var matShoe = new THREE.MeshStandardMaterial({ color: o.shoe || 0xffffff, roughness: 0.7 });
var matEye = new THREE.MeshStandardMaterial({ color: 0x1b2b36, roughness: 0.5 });
var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.56, 12), matTop);
torso.position.y = 0.78; torso.castShadow = true; body.add(torso);
var head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), matSkin);
head.position.y = 1.34; head.castShadow = true; body.add(head);
var hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair);
hair.position.y = 1.36; body.add(hair);
if (o.longHair) {
var tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matHair);
tail.position.set(0, 1.2, -0.2); tail.scale.set(1.1, 1.7, 0.8); body.add(tail);
}
[-1, 1].forEach(function (s) {
var eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), matEye);
eye.position.set(s * 0.09, 1.36, 0.24); body.add(eye);
});
var arms = [];
[-1, 1].forEach(function (s) {
var pivot = new THREE.Group();
pivot.position.set(s * 0.25, 0.99, 0);
var up = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.36, 8), matTop);
up.position.y = -0.18; up.castShadow = true; pivot.add(up);
var hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), matSkin);
hand.position.y = -0.38; pivot.add(hand);
pivot.rotation.z = s * 0.12;
body.add(pivot); arms.push(pivot);
});
var legs = [];
[-1, 1].forEach(function (s) {
var pivot = new THREE.Group();
pivot.position.set(s * 0.1, 0.52, 0);
var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.46, 8), matBot);
leg.position.y = -0.23; leg.castShadow = true; pivot.add(leg);
var shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.22), matShoe);
shoe.position.set(0, -0.46, 0.04); pivot.add(shoe);
body.add(pivot); legs.push(pivot);
});
g.scale.setScalar(o.scale || 1);
g.userData = { body: body, arms: arms, legs: legs };
return g;
}
var peds = [];
function pedCrossOf(a, b) {
var dx = b[0] - a[0], dz = b[1] - a[1];
var i, R;
if (Math.abs(dx) >= Math.abs(dz)) {
for (i = 0; i < ROADS.length; i++) {
R = ROADS[i];
if ((a[0] - R) * (b[0] - R) < 0) return { axis: 'x', coord: R };
}
} else {
for (i = 0; i < ROADS.length; i++) {
R = ROADS[i];
if ((a[1] - R) * (b[1] - R) < 0) return { axis: 'z', coord: R };
}
}
return null;
}
function pedRoute(pts, pauses) {
var legs = [];
for (var i = 1; i < pts.length; i++) {
legs.push({
x: pts[i][0], z: pts[i][1],
cross: pedCrossOf(pts[i - 1], pts[i]),
pause: (pauses && pauses[i - 1]) || 0
});
}
return legs;
}
function addPed(pts, o) {
o = o || {};
var g = createPerson({
top: pick(PED_TOP), bottom: pick(PED_BOT), skin: pick(PED_SKIN),
hair: pick(PED_HAIR), shoe: pick(PED_SHOE),
scale: rr(0.92, 1.06), longHair: rnd() > 0.55
});
var sx = pts[0][0], sz = pts[0][1];
g.position.set(sx, 0, sz);
scene.add(g);
var p = {
group: g, x: sx, z: sz, heading: 0, wi: 0,
route: pedRoute(pts, o.pauses),
speed: o.speed || rr(1.05, 1.62),
pause: rr(0, 2.5), waiting: false, phase: rr(0, 6.28),
home: o.home || '', name: o.name || ''
};
if (p.route.length) p.heading = Math.atan2(p.route[0].x - sx, p.route[0].z - sz);
g.rotation.y = p.heading;
peds.push(p);
return p;
}
/* --- 이웃집 사람들: 자기 집 앞에서 시작해 동네 보도를 걷고 다시 집 앞으로 --- */
(function villageWalkers() {
var S = 38.2, N = 81.8, W = -81.8, E = -38.2;
// 민준 (집 앞 남쪽 보도)
addPed([[-70.5, 42.6], [-70.5, S], [-45.0, S], [-70.5, S], [-70.5, 42.6]],
{ pauses: [5.0, 0, 1.4, 0, 0], home: '민준', name: '민준' });
addPed([[-70.5, 42.6], [-70.5, S], [W, S], [W, 60], [W, S], [-70.5, S], [-70.5, 42.6]],
{ pauses: [3.2, 0, 0, 2.2, 0, 0, 0], home: '민준', name: '민준 가족' });
// 하늘 (서쪽 문)
addPed([[-77.4, 70.5], [W, 70.5], [W, N], [-45.0, N], [W, N], [W, 70.5], [-77.4, 70.5]],
{ pauses: [4.4, 0, 0, 1.8, 0, 0, 0], home: '하늘', name: '하늘' });
addPed([[-77.4, 70.5], [W, 70.5], [W, 49.5], [W, 70.5], [-77.4, 70.5]],
{ pauses: [2.6, 0, 2.0, 0, 0], home: '하늘', name: '하늘 가족' });
// 지우 (북쪽 문)
addPed([[-49.5, 77.2], [-49.5, N], [E, N], [E, 60], [E, N], [-49.5, N], [-49.5, 77.2]],
{ pauses: [4.6, 0, 0, 2.0, 0, 0, 0], home: '지우', name: '지우' });
addPed([[-49.5, 77.2], [-49.5, N], [-75.0, N], [-49.5, N], [-49.5, 77.2]],
{ pauses: [2.4, 0, 1.6, 0, 0], home: '지우', name: '지우 가족' });
// 수빈 (길 건너)
addPed([[-49.5, 17.2], [-49.5, 21.6], [-38.2, 21.6], [-49.5, 21.6], [-49.5, 17.2]],
{ pauses: [4.0, 0, 2.4, 0, 0], home: '수빈', name: '수빈' });
addPed([[-49.5, 17.2], [-49.5, 21.6], [-80.0, 21.6], [-49.5, 21.6], [-49.5, 17.2]],
{ pauses: [2.8, 0, 1.8, 0, 0], home: '수빈', name: '수빈 가족' });
// 도윤 (길 건너)
addPed([[-70.5, 17.2], [-70.5, 21.6], [-80.0, 21.6], [-70.5, 21.6], [-70.5, 17.2]],
{ pauses: [4.2, 0, 1.5, 0, 0], home: '도윤', name: '도윤' });
addPed([[-70.5, 17.2], [-70.5, 21.6], [-46.0, 21.6], [-70.5, 21.6], [-70.5, 17.2]],
{ pauses: [2.2, 0, 1.2, 0, 0], home: '도윤', name: '도윤 가족' });
})();
/* --- 공원 산책하는 사람들 --- */
(function parkWalkers() {
var ring = [[11, 0], [7.8, 7.8], [0, 11], [-7.8, 7.8], [-11, 0], [-7.8, -7.8], [0, -11], [7.8, -7.8]];
for (var k = 0; k < 4; k++) {
var pts = [];
for (var i = 0; i < ring.length; i++) pts.push(ring[(i + k * 2) % ring.length]);
pts.push(pts[0]);
addPed(pts, { pauses: [1.6, 0, 2.6, 0, 1.6, 0, 2.6, 0], speed: rr(0.95, 1.35) });
}
})();
/* --- 횡단보도를 건너는 사람들 (신호를 지킴) --- */
(function crossers() {
addPed([[-76, 37.5], [-104, 37.5], [-104, 45], [-104, 37.5], [-76, 37.5]],
{ pauses: [0, 0, 3.0, 0, 0], home: '', name: '건너는 사람' });
addPed([[-104, 18], [-97.5, 18], [-97.5, 42], [-97.5, 18], [-104, 18]],
{ pauses: [0, 0, 3.0, 0, 0], home: '', name: '건너는 사람' });
addPed([[-16, 37.5], [-44, 37.5], [-16, 37.5]],
{ pauses: [0, 0, 0], home: '', name: '건너는 사람' });
addPed([[-44, 18], [-37.5, 18], [-37.5, 42], [-37.5, 18], [-44, 18]],
{ pauses: [0, 0, 3.0, 0, 0], home: '', name: '건너는 사람' });
})();
function updatePeds(dt) {
for (var i = 0; i < peds.length; i++) {
var p = peds[i];
var moving = false;
if (p.pause > 0) {
p.pause -= dt;
} else {
var leg = p.route[p.wi];
if (!leg) { p.wi = 0; continue; }
var dx = leg.x - p.x, dz = leg.z - p.z;
var dist = Math.sqrt(dx * dx + dz * dz);
if (dist < 0.24) {
p.wi = (p.wi + 1) % p.route.length;
p.pause = leg.pause || 0;
} else {
var dirx = dx / dist, dirz = dz / dist;
var step = p.speed * dt;
p.waiting = false;
if (leg.cross) {
var green = leg.cross.axis === 'x' ? sigState.pedEW : sigState.pedNS;
if (!green) {
var sgn, remain;
if (leg.cross.axis === 'x') {
sgn = dirx > 0 ? 1 : -1;
remain = (leg.cross.coord - sgn * (ROAD_W / 2 + 1.3) - p.x) * sgn;
} else {
sgn = dirz > 0 ? 1 : -1;
remain = (leg.cross.coord - sgn * (ROAD_W / 2 + 1.3) - p.z) * sgn;
}
if (remain <= 0.04) { step = 0; p.waiting = true; }
else if (step > remain) step = remain;
}
}
if (step > 0.0001) {
p.x += dirx * step;
p.z += dirz * step;
moving = true;
var want = Math.atan2(dirx, dirz);
var da = ((want - p.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
p.heading += da * Math.min(1, dt * 7);
}
}
}
p.group.position.set(p.x, 0, p.z);
p.group.rotation.y = p.heading;
var ud = p.group.userData;
if (moving) p.phase += dt * (4.2 + p.speed * 1.9);
var s = Math.sin(p.phase);
var swing = moving ? Math.min(1, p.speed / 1.4) : 0;
ud.legs[0].rotation.x = s * 0.62 * swing;
ud.legs[1].rotation.x = -s * 0.62 * swing;
ud.arms[0].rotation.x = -s * 0.55 * swing;
ud.arms[1].rotation.x = s * 0.55 * swing;
ud.body.position.y = Math.abs(s) * 0.045 * swing + (moving ? 0 : Math.sin(elapsed * 1.7 + i) * 0.012);
ud.body.rotation.x = swing * 0.04;
}
}
/* ---- 걷기 충돌 ---- */
function carBoxHit(cx, cz, h, px, pz) {
var dx = px - cx, dz = pz - cz;
var s = Math.sin(h), c = Math.cos(h);
var lx = dx * c - dz * s;
var lz = dx * s + dz * c;
return Math.abs(lx) < 1.35 && Math.abs(lz) < 2.9;
}
function walkBlocked(x, z) {
var R = 0.4, i, b;
for (i = 0; i < obstacles.length; i++) {
b = obstacles[i];
if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
}
for (i = 0; i < walkBoxes.length; i++) {
b = walkBoxes[i];
if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
}
for (i = 0; i < doors.length; i++) {
if (doors[i].amt > 0.5) continue;
b = doors[i].closedBox;
if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
}
if (carBoxHit(car.x, car.z, car.heading, x, z)) return true;
for (i = 0; i < npcs.length; i++) {
var gg = npcs[i].group;
if (carBoxHit(gg.position.x, gg.position.z, gg.rotation.y, x, z)) return true;
}
return false;
}
function resolveOverlap(cx, cz, h) {
var dx = player.x - cx, dz = player.z - cz;
var s = Math.sin(h), c = Math.cos(h);
var lx = dx * c - dz * s;
var lz = dx * s + dz * c;
var hx = 1.35, hz = 2.9;
if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return;
var ox = hx - Math.abs(lx), oz = hz - Math.abs(lz);
if (ox < oz) lx = (lx < 0 ? -hx : hx);
else lz = (lz < 0 ? -hz : hz);
var wx = cx + lx * c + lz * s;
var wz = cz - lx * s + lz * c;
if (!walkBlocked(wx, wz)) { player.x = wx; player.z = wz; }
}
function doJump() {
if (mode !== 'walk' || !player.onGround) return;
player.vy = JUMP_V;
player.onGround = false;
player.y = Math.max(player.y, 0.02);
}
/* ---- 승하차 ---- */
function clearInputAll() {
input.accel = input.brake = input.left = input.right = input.boost = false;
boostHeld = false;
var ons = document.querySelectorAll('.pad.on');
for (var i = 0; i < ons.length; i++) ons[i].classList.remove('on');
}
function exitCar() {
if (mode === 'walk') return;
car.speed = 0;
clearInputAll();
var h = car.heading;
var fx = Math.sin(h), fz = Math.cos(h);
var rx = Math.cos(h), rz = -Math.sin(h);
var tries = [
[-rx * 2.2, -rz * 2.2],
[rx * 2.2, rz * 2.2],
[-fx * 3.9, -fz * 3.9],
[fx * 4.3, fz * 4.3]
];
var px = car.x - rx * 2.2, pz = car.z - rz * 2.2;
for (var i = 0; i < tries.length; i++) {
var tx = car.x + tries[i][0], tz = car.z + tries[i][1];
if (Math.abs(tx) < EDGE - 2.2 && Math.abs(tz) < EDGE - 2.2 && !walkBlocked(tx, tz)) { px = tx; pz = tz; break; }
}
player.x = px; player.z = pz; player.y = 0; player.vy = 0;
player.heading = h; player.speed = 0; player.onGround = true; player.phase = 0;
playerGroup.visible = true;
playerGroup.position.set(player.x, 0, player.z);
playerGroup.rotation.y = player.heading;
mode = 'walk';
displaySpeed = 0; lastSpd = -1;
jumpLatch = false;
updateModeButton();
snapWalkCamera();
}
function enterCar() {
if (mode !== 'walk') return;
var d = Math.hypot(player.x - car.x, player.z - car.z);
if (d > ENTER_DIST) { flashTip('차 가까이 가야 탈 수 있어요'); return; }
mode = 'drive';
playerGroup.visible = false;
clearInputAll();
car.speed = 0;
lastGear = ''; lastSpd = -1; lastBar = -1;
jumpLatch = false;
updateModeButton();
var portrait = camera.aspect < 0.85;
var fx = Math.sin(car.heading), fz = Math.cos(car.heading);
camLook.set(car.x + fx * 3.4, 1.45, car.z + fz * 3.4);
camera.position.set(
car.x - fx * 8.2 * (portrait ? 1.5 : 1),
3.5 * (portrait ? 1.28 : 1),
car.z - fz * 8.2 * (portrait ? 1.5 : 1)
);
camera.fov = 62; camera.updateProjectionMatrix();
camera.lookAt(camLook);
}
/* ---- 도보 이동 ---- */
function updateWalk(dt) {
var throttle = (input.accel ? 1 : 0) - (input.brake ? 1 : 0);
if (throttle !== 0) {
player.speed += throttle * WALK_ACCEL * dt;
} else {
var drop = WALK_DECEL * dt;
if (Math.abs(player.speed) <= drop) player.speed = 0;
else player.speed -= Math.sign(player.speed) * drop;
}
var maxF = throttle < 0 ? WALK_MAX * 0.55 : WALK_MAX;
if (player.speed > maxF) player.speed = maxF;
if (player.speed < -maxF) player.speed = -maxF;
var turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
if (turn) {
player.heading += turn * TURN_RATE * (0.6 + 0.4 * Math.min(1, Math.abs(player.speed) / 3.2)) * dt;
}
if (input.boost) { if (!jumpLatch) { doJump(); jumpLatch = true; } }
else jumpLatch = false;
var fx = Math.sin(player.heading), fz = Math.cos(player.heading);
var nx = player.x + fx * player.speed * dt;
if (!walkBlocked(nx, player.z)) player.x = nx; else player.speed *= 0.15;
var nz = player.z + fz * player.speed * dt;
if (!walkBlocked(player.x, nz)) player.z = nz; else player.speed *= 0.15;
var lim = EDGE - 1.4;
if (player.x > lim) player.x = lim;
if (player.x < -lim) player.x = -lim;
if (player.z > lim) player.z = lim;
if (player.z < -lim) player.z = -lim;
for (var i = 0; i < npcs.length; i++) {
var gg = npcs[i].group;
resolveOverlap(gg.position.x, gg.position.z, gg.rotation.y);
}
var gy = groundAt(player.x, player.z);
player.vy -= GRAVITY * dt;
player.y += player.vy * dt;
if (player.y <= gy) { player.y = gy; player.vy = 0; player.onGround = true; }
playerGroup.position.set(player.x, player.y, player.z);
playerGroup.rotation.y = player.heading;
displaySpeed += (Math.abs(player.speed) * 3.6 - displaySpeed) * Math.min(1, dt * 12);
var shown = Math.round(displaySpeed);
if (shown !== lastSpd) { spdEl.textContent = shown; lastSpd = shown; }
var pct = Math.round(Math.min(1, Math.abs(player.speed) / WALK_MAX) * 100);
if (pct !== lastBar) { barEl.style.width = pct + '%'; lastBar = pct; }
}
/* ---- 걷기 애니메이션 ---- */
function animatePlayer(dt) {
if (mode !== 'walk') return;
var ud = playerGroup.userData;
var sp = Math.abs(player.speed);
var swing = Math.min(1, sp / 3.4);
if (sp > 0.15 && player.onGround) player.phase += dt * (4.4 + sp * 1.8);
var s = Math.sin(player.phase);
if (!player.onGround) {
ud.legs[0].rotation.x = 0.5; ud.legs[1].rotation.x = -0.3;
ud.arms[0].rotation.x = -2.0; ud.arms[1].rotation.x = -2.0;
ud.body.position.y = 0;
ud.body.rotation.z = 0;
} else {
ud.legs[0].rotation.x = s * 0.66 * swing;
ud.legs[1].rotation.x = -s * 0.66 * swing;
ud.arms[0].rotation.x = -s * 0.6 * swing;
ud.arms[1].rotation.x = s * 0.6 * swing;
ud.body.position.y = Math.abs(s) * 0.05 * swing + (swing < 0.05 ? Math.sin(elapsed * 2.2) * 0.014 : 0);
ud.body.rotation.z = -s * 0.035 * swing;
}
ud.body.rotation.x = swing * 0.05;
}
/* ---- 실내 바닥 높이 ---- */
function groundAt(x, z) {
for (var i = 0; i < ENTERABLE.length; i++) {
var b = ENTERABLE[i];
if (Math.abs(x - b.x) < b.w / 2 - 0.25 && Math.abs(z - b.z) < b.d / 2 - 0.25) return 0.16;
}
return 0;
}
/* ---- 도보 카메라 (벽에 가리면 당겨짐) ---- */
var camRaycaster = new THREE.Raycaster();
var camHead = new THREE.Vector3();
var camDir = new THREE.Vector3();
function clampCameraByWalls(from, to) {
camHead.copy(from);
camDir.copy(to).sub(camHead);
var dist = camDir.length();
if (dist < 0.1 || !wallMeshes.length) return to;
camDir.normalize();
camRaycaster.set(camHead, camDir);
camRaycaster.far = dist;
var hits = camRaycaster.intersectObjects(wallMeshes, false);
if (hits.length && hits[0].distance < dist) {
var d = Math.max(0.7, hits[0].distance - 0.18);
return camHead.clone().addScaledVector(camDir, d);
}
return to;
}
function walkCamTargets() {
var portrait = camera.aspect < 0.85;
var dist = 4.7 * (portrait ? 1.32 : 1);
var height = 2.3 * (portrait ? 1.1 : 1);
var fx = Math.sin(player.heading), fz = Math.cos(player.heading);
return {
head: new THREE.Vector3(player.x, player.y + 1.45, player.z),
pos: new THREE.Vector3(player.x - fx * dist, player.y + height, player.z - fz * dist),
look: new THREE.Vector3(player.x + fx * 1.3, player.y + 1.2, player.z + fz * 1.3)
};
}
function ceilAt(x, z) {
for (var i = 0; i < ENTERABLE.length; i++) {
var b = ENTERABLE[i];
if (Math.abs(x - b.x) < b.w / 2 - 0.2 && Math.abs(z - b.z) < b.d / 2 - 0.2) return b.h || 3.4;
}
return 60;
}
function solveWalkCam(t) {
var pos = clampCameraByWalls(t.head, t.pos);
var want = t.pos.distanceTo(t.head);
var got = pos.distanceTo(t.head);
if (got < want - 0.08) {
var k = Math.min(1, (want - got) / Math.max(0.6, want * 0.55));
pos.y = Math.min(ceilAt(pos.x, pos.z) - 0.34, pos.y + 1.3 * k);
}
return pos;
}
function updateWalkCamera(dt) {
if (photoMode) return;
var t = walkCamTargets();
camera.position.lerp(t.pos, 1 - Math.exp(-dt * 5.5));
camera.position.copy(solveWalkCam(t));
camLook.lerp(t.look, 1 - Math.exp(-dt * 8));
camera.lookAt(camLook);
if (Math.abs(camera.fov - 64) > 0.05) { camera.fov = 64; camera.updateProjectionMatrix(); }
}
function snapWalkCamera() {
var t = walkCamTargets();
camLook.copy(t.look);
camera.position.copy(solveWalkCam(t));
camera.fov = 64; camera.updateProjectionMatrix();
camera.lookAt(camLook);
}
/* ---- 승하차 UI ---- */
var modeBtn = document.getElementById('modeBtn');
var modeTip = document.getElementById('modeTip');
var modeIco = modeBtn ? modeBtn.querySelector('.ico') : null;
var modeLbl = modeBtn ? modeBtn.querySelector('.lbl') : null;
var hintEl = document.getElementById('hint');
var hintTimer = null;
var tipTimer = null;
var nearState = null;
function showHint(t) {
if (!hintEl) return;
hintEl.textContent = t;
hintEl.classList.remove('hide');
if (hintTimer) clearTimeout(hintTimer);
hintTimer = setTimeout(function () { hintEl.classList.add('hide'); }, 4600);
}
function flashTip(msg) {
if (!modeTip) return;
modeTip.textContent = msg;
modeTip.classList.add('show');
if (tipTimer) clearTimeout(tipTimer);
tipTimer = setTimeout(function () { tipTimer = null; updateModeState(true); }, 2200);
}
function updateModeButton() {
var walking = (mode === 'walk');
if (modeIco) modeIco.textContent = walking ? '🚗' : '🚶';
if (modeLbl) modeLbl.textContent = walking ? '타기' : '내리기';
if (modeBtn) {
modeBtn.classList.toggle('walk', walking);
modeBtn.setAttribute('aria-label', walking ? '차에 타기' : '차에서 내리기');
}
if (walking && gearEl) {
gearEl.textContent = '🚶';
gearEl.style.background = 'linear-gradient(160deg,#a9e9ff,#5fc6ef)';
} else lastGear = '';
btnAcc.setAttribute('aria-label', walking ? '앞으로 걷기' : '액셀');
btnBrake.setAttribute('aria-label', walking ? '뒤로 걷기' : '브레이크');
btnLeft.setAttribute('aria-label', walking ? '왼쪽으로 돌기' : '좌회전');
btnRight.setAttribute('aria-label', walking ? '오른쪽으로 돌기' : '우회전');
btnBoost.setAttribute('aria-label', walking ? '점프' : '부스터');
btnBoost.classList.toggle('jump', walking);
showHint(walking
? '걸어 다니기 · ▲▼ 이동 ◀▶ 회전 ⚡ 점프 · 문 앞에서 🚪 문 열기(G) · 🏠 집(H)'
: '운전! · PC: WASD / Space / Shift / C · 내리기 E · 문 열기 G · 집 H');
updateModeState(true);
}
function updateModeState(force) {
if (!modeBtn) return;
if (mode !== 'walk') {
if (nearState !== 'drive' || force) {
nearState = 'drive';
modeBtn.classList.remove('far');
if (!tipTimer && modeTip) modeTip.classList.remove('show');
}
return;
}
var d = Math.hypot(player.x - car.x, player.z - car.z);
var near = d <= ENTER_DIST;
if (near !== nearState || force) {
nearState = near;
modeBtn.classList.toggle('far', !near);
}
if (!tipTimer && modeTip) {
if (near) modeTip.classList.remove('show');
else {
modeTip.textContent = '차 가까이 가기 · ' + Math.round(d) + 'm';
modeTip.classList.add('show');
}
}
}
/* ============================================================
문 열기 / 닫기
============================================================ */
var doorBtn = document.getElementById('doorBtn');
var doorLbl = doorBtn ? doorBtn.querySelector('.lbl') : null;
var nearestDoor = null;
function focusPoint() {
return mode === 'walk' ? { x: player.x, z: player.z } : { x: car.x, z: car.z };
}
function inDoorway(d, x, z, pad) {
var b = d.closedBox;
return x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad;
}
function updateDoorUI() {
var p = focusPoint();
var reach = mode === 'walk' ? 4.8 : 7.5;
var best = null, bd = 1e9;
for (var i = 0; i < doors.length; i++) {
var d = doors[i];
var dd = Math.sqrt((p.x - d.centerX) * (p.x - d.centerX) + (p.z - d.centerZ) * (p.z - d.centerZ));
if (dd < reach && dd < bd) { bd = dd; best = d; }
}
nearestDoor = best;
if (!doorBtn) return;
if (best) {
doorBtn.classList.add('show');
doorBtn.classList.toggle('closing', best.amt > 0.5);
if (doorLbl) doorLbl.textContent = best.amt > 0.5 ? '문 닫기' : '문 열기';
doorBtn.setAttribute('aria-label', best.name + ' ' + (best.amt > 0.5 ? '문 닫기' : '문 열기'));
} else {
doorBtn.classList.remove('show');
}
}
function toggleNearestDoor() {
var d = nearestDoor;
if (!d) { flashTip('문 가까이 가야 열고 닫을 수 있어요'); return; }
if (d.amt > 0.5) {
var p = focusPoint();
if (inDoorway(d, p.x, p.z, mode === 'walk' ? 0.5 : 1.6)) {
flashTip('문 앞에 있어서 닫을 수 없어요');
return;
}
d.want = 0;
} else {
d.want = 1;
}
}
function updateDoors(dt) {
for (var i = 0; i < doors.length; i++) {
var d = doors[i];
if (d.amt !== d.want) {
var sp = dt * 3.0;
if (Math.abs(d.want - d.amt) <= sp) d.amt = d.want;
else d.amt += (d.want > d.amt ? 1 : -1) * sp;
}
var a = d.amt, eased = a * a * (3 - 2 * a);
for (var k = 0; k < d.swings.length; k++) {
d.swings[k].g.rotation.y = d.swings[k].s * eased * (Math.PI / 2);
}
}
}
/* ============================================================
입력
============================================================ */
var input = { accel: false, brake: false, left: false, right: false, boost: false };
var boostHeld = false;
function setHold(el, key) {
var pointers = new Set();
function press(e) {
e.preventDefault();
pointers.add(e.pointerId);
input[key] = true;
el.classList.add('on');
try { el.setPointerCapture(e.pointerId); } catch (err) { }
}
function release(e) {
if (pointers.has(e.pointerId)) pointers.delete(e.pointerId);
if (pointers.size === 0) {
input[key] = false;
el.classList.remove('on');
}
}
el.addEventListener('pointerdown', press, { passive: false });
el.addEventListener('pointerup', release);
el.addEventListener('pointercancel', release);
el.addEventListener('pointerleave', function (e) { if (e.buttons === 0) release(e); });
el.addEventListener('lostpointercapture', function () {
pointers.clear(); input[key] = false; el.classList.remove('on');
});
el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}
var btnLeft = document.getElementById('btnLeft');
var btnRight = document.getElementById('btnRight');
var btnAcc = document.getElementById('btnAcc');
var btnBrake = document.getElementById('btnBrake');
var btnBoost = document.getElementById('btnBoost');
setHold(btnLeft, 'left');
setHold(btnRight, 'right');
setHold(btnAcc, 'accel');
setHold(btnBrake, 'brake');
setHold(btnBoost, 'boost');
// 승하차 버튼
if (modeBtn) {
modeBtn.addEventListener('click', function (e) {
e.preventDefault();
if (mode === 'walk') enterCar(); else exitCar();
});
}
// 문 열기/닫기 버튼
if (doorBtn) doorBtn.addEventListener('click', function (e) { e.preventDefault(); toggleNearestDoor(); });
// 집으로 가기 버튼
var homeBtn = document.getElementById('homeBtn');
if (homeBtn) homeBtn.addEventListener('click', function (e) { e.preventDefault(); goHome(); });
// PointerEvent 미지원 브라우저용 터치 폴백
if (!window.PointerEvent) {
[[btnLeft, 'left'], [btnRight, 'right'], [btnAcc, 'accel'], [btnBrake, 'brake'], [btnBoost, 'boost']].forEach(function (pair) {
var el = pair[0], key = pair[1];
el.addEventListener('touchstart', function (e) { e.preventDefault(); input[key] = true; el.classList.add('on'); }, { passive: false });
el.addEventListener('touchend', function (e) { e.preventDefault(); input[key] = false; el.classList.remove('on'); }, { passive: false });
el.addEventListener('touchcancel', function () { input[key] = false; el.classList.remove('on'); });
});
}
// 키보드
var KEYMAP = {
ArrowUp: 'accel', w: 'accel', W: 'accel',
ArrowDown: 'brake', s: 'brake', S: 'brake',
ArrowLeft: 'left', a: 'left', A: 'left',
ArrowRight: 'right', d: 'right', D: 'right',
' ': 'brake', Shift: 'boost'
};
window.addEventListener('keydown', function (e) {
var k = e.key;
if (window.TicketGate && window.TicketGate.locked()) return;   // 잠금 중에는 조작 금지
if (k === 'e' || k === 'E' || k === 'f' || k === 'F') {
if (mode === 'walk') enterCar(); else exitCar();
e.preventDefault(); return;
}
if (k === 'g' || k === 'G') { toggleNearestDoor(); e.preventDefault(); return; }
if (k === 'h' || k === 'H') { goHome(); e.preventDefault(); return; }
if ((k === ' ' || k === 'Spacebar') && mode === 'walk') { doJump(); e.preventDefault(); return; }
if (k === 'c' || k === 'C') { cycleCamera(); e.preventDefault(); return; }
if (k === 'r' || k === 'R') { resetCar(); e.preventDefault(); return; }
var mapped = KEYMAP[k];
if (mapped) {
input[mapped] = true;
if (k === 'Shift') boostHeld = true;
e.preventDefault();
}
}, { passive: false });
window.addEventListener('keyup', function (e) {
var mapped = KEYMAP[e.key];
if (mapped) {
input[mapped] = false;
if (e.key === 'Shift') boostHeld = false;
e.preventDefault();
}
}, { passive: false });
window.addEventListener('blur', function () {
input.accel = input.brake = input.left = input.right = input.boost = false;
});
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
/* ============================================================
경적 (Web Audio)
============================================================ */
var actx = null;
var hornBtn = document.getElementById('hornBtn');
function playHorn() {
try {
var AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return;
if (!actx) actx = new AC();
if (actx.state === 'suspended' && actx.resume) actx.resume();
var t0 = actx.currentTime + 0.005;
var master = actx.createGain();
master.gain.setValueAtTime(0.0001, t0);
master.gain.exponentialRampToValueAtTime(0.16, t0 + 0.03);
master.gain.setValueAtTime(0.16, t0 + 0.3);
master.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.46);
master.connect(actx.destination);
[392, 494].forEach(function (f, i) {
var osc = actx.createOscillator();
osc.type = 'sawtooth';
osc.frequency.setValueAtTime(f, t0);
var g = actx.createGain();
g.gain.value = i ? 0.45 : 0.7;
var lp = actx.createBiquadFilter();
lp.type = 'lowpass';
lp.frequency.value = 1800;
osc.connect(g); g.connect(lp); lp.connect(master);
osc.start(t0); osc.stop(t0 + 0.5);
});
hornBtn.classList.add('on');
setTimeout(function () { hornBtn.classList.remove('on'); }, 240);
} catch (err) { /* 소리는 없어도 게임은 계속 */ }
}
hornBtn.addEventListener('click', function (e) { e.preventDefault(); playHorn(); });
/* ============================================================
카메라
============================================================ */
var CAM_NAMES = ['3인칭', '보닛', '탑뷰'];
var camMode = 0;
var camPos = new THREE.Vector3();
var camLook = new THREE.Vector3();
var camLbl = document.getElementById('camLbl');
var camBtn = document.getElementById('camBtn');
function cycleCamera() {
camMode = (camMode + 1) % 3;
camLbl.textContent = CAM_NAMES[camMode];
}
camBtn.addEventListener('click', function (e) { e.preventDefault(); cycleCamera(); });
var tmpV = new THREE.Vector3();
var photoMode = false;
function updateCamera(dt) {
if (photoMode) return;
var fwd = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
var speedRatio = Math.min(1, Math.abs(car.speed) / 46);
if (camMode === 0) {
var portrait = camera.aspect < 0.85;
var dist = 8.2 * (portrait ? 1.5 : 1);
var height = 3.5 * (portrait ? 1.28 : 1);
var target = new THREE.Vector3(
car.x - fwd.x * dist,
height,
car.z - fwd.z * dist
);
camera.position.lerp(target, 1 - Math.exp(-dt * 6));
tmpV.set(car.x + fwd.x * 3.4, 1.45, car.z + fwd.z * 3.4);
camLook.lerp(tmpV, 1 - Math.exp(-dt * 8));
camera.lookAt(camLook);
var fov = 62 + speedRatio * 7;
if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
} else if (camMode === 1) {
camera.position.set(car.x + fwd.x * 1.05, 1.58, car.z + fwd.z * 1.05);
camera.lookAt(car.x + fwd.x * 26, 1.08, car.z + fwd.z * 26);
var fov2 = 66 + speedRatio * 10;
if (Math.abs(camera.fov - fov2) > 0.05) { camera.fov = fov2; camera.updateProjectionMatrix(); }
camLook.set(car.x + fwd.x * 26, 1.08, car.z + fwd.z * 26);
} else {
var tp = new THREE.Vector3(car.x - fwd.x * 3.0, 33, car.z - fwd.z * 3.0);
camera.position.lerp(tp, 1 - Math.exp(-dt * 6));
camera.lookAt(car.x + fwd.x * 0.4, 0, car.z + fwd.z * 0.4);
if (Math.abs(camera.fov - 58) > 0.05) { camera.fov = 58; camera.updateProjectionMatrix(); }
camLook.set(car.x, 0, car.z);
}
}
function followSun(x, z) {
sun.position.set(x + 55, 92, z + 42);
sun.target.position.set(x, 0, z);
sun.target.updateMatrixWorld();
}
/* ============================================================
주행 물리
============================================================ */
var MAX_SPEED = 31, MAX_BOOST = 46, MAX_REVERSE = 11;
var ACCEL = 13.5, REVERSE_ACCEL = 9.0, BRAKE_POWER = 32, ROLL_RES = 3.4;
function blocked(x, z) {
var R = 1.05;
var i, b;
for (i = 0; i < obstacles.length; i++) {
b = obstacles[i];
if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
}
for (i = 0; i < carOnly.length; i++) {
b = carOnly[i];
if (b.door && b.door.amt > 0.5) continue;
if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
}
return false;
}
function placeCarAtPark() {
car.x = PARK.x; car.z = PARK.z; car.heading = PARK.heading;
car.speed = 0; car.steer = 0; car.wheelSpin = 0;
carGroup.position.set(car.x, 0, car.z);
carGroup.rotation.y = car.heading;
}
function putPlayerAtHome() {
player.x = START.x; player.z = START.z; player.heading = START.heading;
player.y = 0; player.vy = 0; player.speed = 0; player.onGround = true; player.phase = 0;
playerGroup.visible = true;
playerGroup.position.set(player.x, player.y, player.z);
playerGroup.rotation.y = player.heading;
mode = 'walk';
}
function goHome(quiet) {
placeCarAtPark();
putPlayerAtHome();
clearInputAll();
displaySpeed = 0; lastSpd = -1; lastBar = -1; lastGear = ''; jumpLatch = false;
if (spdEl) spdEl.textContent = '0';
if (barEl) barEl.style.width = '0%';
updateModeButton();
updateDoorUI();
snapWalkCamera();
if (!quiet) flashTip('집으로 왔어요 🏠');
}
// 리셋 = 집 안에서 다시 시작
function resetCar() {
goHome(true);
showHint('리셋! 서우의 집 안에서 다시 시작해요 · 문 앞에서 🚪 문 열기(G)');
}
var gear = 'P';
var displaySpeed = 0;
var spdEl = document.getElementById('spd');
var gearEl = document.getElementById('gear');
var barEl = document.getElementById('barFill');
var lastSpd = -1, lastGear = '', lastBar = -1;
function updateCar(dt) {
var throttle = input.accel ? 1 : 0;
var braking = input.brake ? 1 : 0;
var boosting = input.boost;
var maxF = boosting ? MAX_BOOST : MAX_SPEED;
if (throttle) {
car.speed += (boosting ? ACCEL * 1.85 : ACCEL) * dt;
}
if (braking) {
if (car.speed > 0.6) car.speed -= BRAKE_POWER * dt;
else car.speed -= REVERSE_ACCEL * dt;
}
if (!throttle && !braking) {
var drop = ROLL_RES * dt;
if (Math.abs(car.speed) <= drop) car.speed = 0;
else car.speed -= Math.sign(car.speed) * drop;
}
// 공기 저항
car.speed -= car.speed * 0.22 * dt;
if (car.speed > maxF) car.speed -= (car.speed - maxF) * Math.min(1, dt * 2.2);
if (car.speed < -MAX_REVERSE) car.speed = -MAX_REVERSE;
// 조향
var steerTarget = (input.left ? 1 : 0) - (input.right ? 1 : 0);
car.steer += (steerTarget - car.steer) * Math.min(1, dt * 11);
if (Math.abs(car.speed) > 0.15) {
var grip = Math.min(1, Math.abs(car.speed) / 9);
var rate = 2.05 * (1 - Math.min(0.62, Math.abs(car.speed) / 62));
car.heading += car.steer * rate * grip * Math.sign(car.speed) * dt;
}
var fx = Math.sin(car.heading), fz = Math.cos(car.heading);
var dx = fx * car.speed * dt, dz = fz * car.speed * dt;
var nx = car.x + dx;
if (!blocked(nx, car.z)) car.x = nx; else car.speed *= 0.25;
var nz = car.z + dz;
if (!blocked(car.x, nz)) car.z = nz; else car.speed *= 0.25;
var lim = EDGE - 4.2;
if (car.x > lim) { car.x = lim; car.speed *= 0.2; }
if (car.x < -lim) { car.x = -lim; car.speed *= 0.2; }
if (car.z > lim) { car.z = lim; car.speed *= 0.2; }
if (car.z < -lim) { car.z = -lim; car.speed *= 0.2; }
// 차체 반영
carGroup.position.set(car.x, 0, car.z);
carGroup.rotation.y = car.heading;
var ud = carGroup.userData;
var speedRatio = Math.min(1, Math.abs(car.speed) / MAX_SPEED);
ud.body.rotation.z = -car.steer * 0.055 * speedRatio;
ud.body.rotation.x = (throttle ? -0.018 : 0) + (braking ? 0.03 : 0);
car.wheelSpin += (car.speed / 0.38) * dt;
for (var i = 0; i < ud.wheels.length; i++) {
var w = ud.wheels[i];
w.spin.rotation.x = car.wheelSpin;
if (w.steer) w.pivot.rotation.y = car.steer * 0.42;
}
// 브레이크등
var brakeOn = braking || car.speed < -0.3;
ud.brakeMat.emissiveIntensity = brakeOn ? 1.9 : 0.55;
// 계기판
displaySpeed += (Math.abs(car.speed) * 3.6 - displaySpeed) * Math.min(1, dt * 12);
var shown = Math.round(displaySpeed);
if (shown !== lastSpd) { spdEl.textContent = shown; lastSpd = shown; }
gear = car.speed > 0.4 ? 'D' : (car.speed < -0.4 ? 'R' : 'P');
if (gear !== lastGear) {
gearEl.textContent = gear;
gearEl.style.background = gear === 'R'
? 'linear-gradient(160deg,#ffb199,#ea6c55)'
: 'linear-gradient(160deg,#6fd2ff,#2f9fd8)';
lastGear = gear;
}
var pct = Math.round(Math.min(1, Math.abs(car.speed) / MAX_BOOST) * 100);
if (pct !== lastBar) { barEl.style.width = pct + '%'; lastBar = pct; }
}
/* ---- NPC 업데이트 (신호·앞차·사람 지킴) ---- */
function npcGreen(n) {
return n.axis === 'x' ? (sigState.ew === 2) : (sigState.ns === 2);
}
function npcStopDistance(n) {
var best = Infinity;
for (var i = 0; i < ROADS.length; i++) {
var d = (ROADS[i] - n.pos) * n.dir;
if (d < ROAD_W / 2 + 2.9) continue;         // 이미 정지선을 지났거나 교차로 안
var g = d - (ROAD_W / 2 + 2.9);
if (g < best) best = g;
}
return best;
}
function npcAheadGap(n) {
var gap = Infinity;
for (var i = 0; i < npcs.length; i++) {
var o = npcs[i];
if (o === n || o.axis !== n.axis || o.dir !== n.dir) continue;
if (Math.abs(o.coord - n.coord) > 2.2) continue;
var dd = (o.pos - n.pos) * n.dir;
if (dd > 0 && dd < gap) gap = dd;
}
var px = n.axis === 'x' ? car.x : car.z;
var pc = n.axis === 'x' ? car.z : car.x;
if (Math.abs(pc - n.coord) < 2.1) {
var dp = (px - n.pos) * n.dir;
if (dp > 0 && dp < gap) gap = dp;
}
for (var j = 0; j < peds.length; j++) {
var p = peds[j];
var along = n.axis === 'x' ? p.x : p.z;
var across = n.axis === 'x' ? p.z : p.x;
if (Math.abs(across - n.coord) > 2.6) continue;
var d2 = (along - n.pos) * n.dir;
if (d2 > 0.3 && d2 < 9) gap = Math.min(gap, d2);
}
return gap;
}
function updateNPC(dt) {
for (var i = 0; i < npcs.length; i++) {
var n = npcs[i];
var target = n.base;
if (!npcGreen(n)) {
var g = npcStopDistance(n);
target = Math.min(target, Math.sqrt(2 * 5.5 * Math.max(0, g - 0.4)));
}
var gapAhead = npcAheadGap(n);
if (gapAhead < 24) target = Math.min(target, Math.max(0, (gapAhead - 6.2) * 0.85));
if (!(target >= 0)) target = 0;
if (target > n.base) target = n.base;
var dv = target - n.spd;
var rate = dv > 0 ? 6.5 : 26;
n.spd += Math.max(-rate * dt, Math.min(rate * dt, dv));
if (n.spd < 0.03) n.spd = 0;
n.speed = n.spd;
n.pos += n.dir * n.spd * dt;
if (n.pos > EDGE - 5) n.pos = -EDGE + 5;
if (n.pos < -EDGE + 5) n.pos = EDGE - 5;
if (n.axis === 'x') {
n.group.position.set(n.pos, 0, n.coord);
n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
} else {
n.group.position.set(n.coord, 0, n.pos);
n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
}
var ud = n.group.userData;
for (var k = 0; k < ud.wheels.length; k++) {
ud.wheels[k].spin.rotation.x += (n.spd / 0.38) * dt;
}
ud.brakeMat.emissiveIntensity = (n.spd < 0.5 || target < n.spd - 0.8) ? 2.0 : 0.55;
}
}
/* ---- 구름 ---- */
function updateClouds(dt) {
for (var i = 0; i < clouds.length; i++) {
clouds[i].position.x += clouds[i].userData.speed * dt;
if (clouds[i].position.x > 320) clouds[i].position.x = -320;
}
}
/* ---- 분수 ---- */
var fountainTime = 0;
function updateFountain(dt) {
fountainTime += dt;
if (fountainJet) {
var s = 1 + Math.sin(fountainTime * 3.1) * 0.12;
fountainJet.scale.set(s, 1 + Math.sin(fountainTime * 2.2) * 0.14, s);
fountainJet.rotation.y += dt * 0.6;
}
}
/* ============================================================
리셋 버튼 / HUD 이벤트
============================================================ */
document.getElementById('resetBtn').addEventListener('click', function (e) { e.preventDefault(); resetCar(); });
setTimeout(function () {
var hint = document.getElementById('hint');
if (hint) hint.classList.add('hide');
}, 7000);
/* ============================================================
리사이즈
============================================================ */
function onResize() {
var w = window.innerWidth, h = window.innerHeight;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(w, h, false);
camera.aspect = w / h;
camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', function () { setTimeout(onResize, 250); });
/* ============================================================
메인 루프
============================================================ */
var clock = new THREE.Clock();
var started = false;
var elapsed = 0;
function frame() {
requestAnimationFrame(frame);
var dt = Math.min(clock.getDelta(), 0.05);
/* 이용권 잠금 중에는 화면만 그대로 그리고 게임은 멈춘다 */
if (window.TicketGate && window.TicketGate.locked()) { renderer.render(scene, camera); return; }
elapsed += dt;
if (mode === 'walk') {
updateWalk(dt);
updateWalkCamera(dt);
followSun(player.x, player.z);
} else {
updateCar(dt);
updateCamera(dt);
followSun(car.x, car.z);
}
updateNPC(dt);
updatePeds(dt);
updateDoors(dt);
animatePlayer(dt);
updateModeState();
updateDoorUI();
updateSignals(elapsed);
updateClouds(dt);
updateFountain(dt);
renderer.render(scene, camera);
if (!started) {
started = true;
window.__ready = true;
}
}
// 초기 시점 (서우의 집 안에서 도보로)
placeCarAtPark();
playerGroup.position.set(player.x, player.y, player.z);
playerGroup.rotation.y = player.heading;
updateModeButton();
updateDoorUI();
snapWalkCamera();
frame();
/* ============================================================
디버그/검증용 API
============================================================ */
window.__game = {
probe: function () {
return [typeof snapWalkCamera, typeof solveWalkCam, typeof updateWalkCamera, typeof ceilAt, typeof walkCamTargets, typeof exitCar].join(',');
},
state: function () {
return {
x: car.x, z: car.z, heading: car.heading, speed: car.speed,
kmh: Math.abs(car.speed) * 3.6, gear: gear, cam: camMode, camName: CAM_NAMES[camMode],
input: { accel: input.accel, brake: input.brake, left: input.left, right: input.right, boost: input.boost },
camPos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
calls: renderer.info.render.calls, tris: renderer.info.render.triangles
};
},
setInput: function (k, v) { if (k in input) input[k] = !!v; },
clearInput: function () { input.accel = input.brake = input.left = input.right = input.boost = false; },
reset: function () { resetCar(); },
snapCam: function () { if (mode === 'walk') snapWalkCamera(); },
tick: function (n, step) {
var st = step || 0.016;
for (var i = 0; i < (n || 1); i++) {
if (mode === 'walk') { updateWalk(st); updateWalkCamera(st); }
else { updateCar(st); updateCamera(st); }
}
},
mode: function () { return mode; },
player: function () {
return {
x: player.x, y: player.y, z: player.z, heading: player.heading,
speed: player.speed, onGround: player.onGround,
near: Math.hypot(player.x - car.x, player.z - car.z) <= ENTER_DIST,
dist: Math.hypot(player.x - car.x, player.z - car.z),
visible: playerGroup.visible
};
},
exitCar: function () { exitCar(); },
enterCar: function () { enterCar(); },
jump: function () { doJump(); },
setPlayer: function (x, z, h) {
player.x = x; player.z = z;
if (typeof h === 'number') player.heading = h;
player.y = 0; player.vy = 0; player.onGround = true;
playerGroup.position.set(x, 0, z);
playerGroup.rotation.y = player.heading;
},
buildings: function () {
return ENTERABLE.map(function (b) { return { x: b.x, z: b.z, w: b.w, d: b.d }; });
},
inside: function () {
for (var i = 0; i < ENTERABLE.length; i++) {
var b = ENTERABLE[i];
if (Math.abs(player.x - b.x) < b.w / 2 - 0.4 && Math.abs(player.z - b.z) < b.d / 2 - 0.4) return i;
}
return -1;
},
setCam: function (i) { camMode = i % 3; camLbl.textContent = CAM_NAMES[camMode]; },
teleport: function (x, z, h) {
car.x = x; car.z = z;
if (typeof h === 'number') car.heading = h;
car.speed = 0;
carGroup.position.set(x, 0, z);
carGroup.rotation.y = car.heading;
},
horn: function () { playHorn(); },
photoCam: function (on, px, py, pz, tx, ty, tz, fov) {
photoMode = !!on;
if (on) {
camera.fov = fov || 45;
camera.updateProjectionMatrix();
camera.position.set(px, py, pz);
camera.lookAt(tx, ty, tz);
}
},
lights: function () {
return trafficLights.slice(0, 4).map(function (tl) {
return { axis: tl.axis, on: tl.lamps.map(function (L) { return L.mat.emissiveIntensity > 0.5; }) };
});
},
signals: function () {
return { ns: sigState.ns, ew: sigState.ew, pedNS: sigState.pedNS, pedEW: sigState.pedEW, phase: sigState.phase };
},
setTime: function (t) { elapsed = t; updateSignals(t); },
home: function () { goHome(true); },
doors: function () {
return doors.map(function (d, i) {
return { i: i, name: d.name, x: d.centerX, z: d.centerZ, open: d.amt > 0.5, amt: d.amt, want: d.want };
});
},
nearDoor: function () {
return nearestDoor ? { name: nearestDoor.name, open: nearestDoor.amt > 0.5, amt: nearestDoor.amt } : null;
},
toggleDoor: function () { toggleNearestDoor(); },
setDoor: function (i, v) { if (doors[i]) doors[i].want = v ? 1 : 0; },
peds: function () {
return peds.map(function (p) {
var leg = p.route[p.wi];
return { x: p.x, z: p.z, waiting: p.waiting, home: p.home, name: p.name,
tx: leg ? leg.x : 0, tz: leg ? leg.z : 0 };
});
},
npcCars: function () {
return npcs.map(function (n) { return { axis: n.axis, coord: n.coord, pos: n.pos, spd: n.spd, dir: n.dir }; });
}
};
})();
