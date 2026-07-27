import './style.css';
import * as THREE from 'three';
import { createIcons, Image, Layers3, Mouse, Move3D, Pause, RotateCcw } from 'lucide';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { createSpeaker, type ComponentRecord } from './speaker';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9e9e5);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 8.5;
controls.maxDistance = 42;
controls.maxPolarAngle = Math.PI * 0.82;
controls.target.set(0, 0.05, 0);
controls.autoRotate = true;
controls.autoRotateSpeed = 0.36;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
RectAreaLightUniformsLib.init();

scene.add(new THREE.HemisphereLight(0xffffff, 0x737a75, 1.65));
const key = new THREE.RectAreaLight(0xf7fbff, 7.2, 7, 6);
key.position.set(-4.5, 7.5, 7.5);
key.lookAt(0, 0, 0);
scene.add(key);
const fill = new THREE.RectAreaLight(0xfffbf3, 3.6, 5, 4);
fill.position.set(7, 3, 6);
fill.lookAt(0, 0, 0);
scene.add(fill);
const shadowLight = new THREE.DirectionalLight(0xffffff, 1.7);
shadowLight.position.set(0, 10, 2.5);
shadowLight.castShadow = true;
shadowLight.shadow.mapSize.set(2048, 2048);
shadowLight.shadow.camera.left = -7;
shadowLight.shadow.camera.right = 7;
shadowLight.shadow.camera.top = 5;
shadowLight.shadow.camera.bottom = -5;
shadowLight.shadow.bias = -0.0004;
shadowLight.shadow.radius = 7;
scene.add(shadowLight);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 28), new THREE.ShadowMaterial({ color: 0x515651, opacity: 0.11 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.265;
floor.receiveShadow = true;
floor.name = 'studio-floor';
scene.add(floor);

const speaker = createSpeaker(renderer);
scene.add(speaker.root);

type ViewId = 'reference' | 'front' | 'top' | 'rear';
const views: Record<ViewId, THREE.Vector3> = {
  reference: new THREE.Vector3(9.7, 5.05, 11.4),
  front: new THREE.Vector3(0, 0.35, 15.2),
  top: new THREE.Vector3(0.2, 15.4, 0.7),
  rear: new THREE.Vector3(-7.6, 3.4, -12.5),
};
let activeView: ViewId = 'reference';
let cameraTarget = views.reference.clone();
let isCameraMoving = true;

function responsiveViewPosition(view: ViewId) {
  const aspect = window.innerWidth / window.innerHeight;
  const scale = aspect < 0.7 ? 2 : aspect < 1.1 ? 1.45 : 1;
  return views[view].clone().multiplyScalar(scale);
}

function setView(view: ViewId, immediate = false) {
  activeView = view;
  cameraTarget.copy(responsiveViewPosition(view));
  isCameraMoving = !immediate;
  controls.autoRotate = view === 'reference' && rotateEnabled;
  if (immediate) camera.position.copy(cameraTarget);
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === view);
  });
}

const wideOffset = () => (window.innerWidth > 1080 ? 0.3 : 0);
camera.position.copy(responsiveViewPosition('reference')).add(new THREE.Vector3(wideOffset(), 0, 0));
controls.update();

let rotateEnabled = true;
let explodeTarget = 0;
let explodeAmount = 0;
const rotateButton = document.querySelector<HTMLButtonElement>('#rotate-toggle')!;
const explodeButton = document.querySelector<HTMLButtonElement>('#explode-toggle')!;
const referenceButton = document.querySelector<HTMLButtonElement>('#reference-toggle')!;
const referencePanel = document.querySelector<HTMLElement>('#reference-panel')!;

rotateButton.addEventListener('click', () => {
  rotateEnabled = !rotateEnabled;
  controls.autoRotate = rotateEnabled && activeView === 'reference';
  rotateButton.classList.toggle('active', rotateEnabled);
  rotateButton.title = rotateEnabled ? 'Pause turntable' : 'Play turntable';
  rotateButton.setAttribute('aria-label', rotateButton.title);
});

explodeButton.addEventListener('click', () => {
  explodeTarget = explodeTarget > 0 ? 0 : 1;
  explodeButton.classList.toggle('active', explodeTarget > 0);
});

referenceButton.addEventListener('click', () => {
  const isHidden = referencePanel.classList.toggle('hidden');
  referenceButton.classList.toggle('active', !isHidden);
});

document.querySelector('#reset-view')!.addEventListener('click', () => {
  speaker.root.rotation.set(0, -0.13, 0);
  explodeTarget = 0;
  explodeButton.classList.remove('active');
  setView('reference');
});

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.view as ViewId));
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2);
let pointerDown = new THREE.Vector2();
let selected: ComponentRecord | null = null;
const selectedMeshes: THREE.Mesh[] = [];

function updatePointer(event: PointerEvent) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function clearHighlight() {
  for (const mesh of selectedMeshes) {
    const material = mesh.material;
    if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial) {
      const original = mesh.userData.originalEmissive as number | undefined;
      material.emissive.setHex(original ?? 0x000000);
      material.emissiveIntensity = mesh.userData.originalEmissiveIntensity ?? 1;
    }
  }
  selectedMeshes.length = 0;
}

function selectComponent(record: ComponentRecord | null) {
  clearHighlight();
  selected = record;
  const name = document.querySelector<HTMLElement>('#part-name')!;
  const level = document.querySelector<HTMLElement>('#part-level')!;
  const material = document.querySelector<HTMLElement>('#part-material')!;
  const confidence = document.querySelector<HTMLElement>('#part-confidence')!;

  if (!record) {
    name.textContent = 'Complete assembly';
    level.textContent = 'MACRO';
    material.textContent = 'SATIN POLYMER';
    confidence.textContent = '94% EVIDENCE';
    return;
  }

  name.textContent = record.name;
  level.textContent = record.level;
  material.textContent = record.material;
  confidence.textContent = `${record.confidence}% EVIDENCE`;
  record.object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const childMaterial = child.material;
    if (childMaterial instanceof THREE.MeshStandardMaterial || childMaterial instanceof THREE.MeshPhysicalMaterial) {
      child.userData.originalEmissive = childMaterial.emissive.getHex();
      child.userData.originalEmissiveIntensity = childMaterial.emissiveIntensity;
      childMaterial.emissive.setHex(0x8ba69c);
      childMaterial.emissiveIntensity = 0.22;
      selectedMeshes.push(child);
    }
  });
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerDown.set(event.clientX, event.clientY);
});

renderer.domElement.addEventListener('pointerup', (event) => {
  if (pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(speaker.root.children, true);
  const record = hits.find((hit) => hit.object.userData.component)?.object.userData.component as ComponentRecord | undefined;
  selectComponent(record ?? null);
});

renderer.domElement.addEventListener('pointermove', (event) => {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(speaker.root.children, true).find((item) => item.object.userData.component);
  renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
});

const params = new URLSearchParams(window.location.search);
const initialView = params.get('view');
if (initialView && initialView in views) setView(initialView as ViewId, true);
if (params.get('rotate') === '0') {
  rotateEnabled = false;
  controls.autoRotate = false;
  rotateButton.classList.remove('active');
}
if (params.get('explode') === '1') {
  explodeTarget = 1;
  explodeAmount = 1;
  speaker.updateExplode(1);
  explodeButton.classList.add('active');
}

const clock = new THREE.Clock();
function render() {
  requestAnimationFrame(render);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (isCameraMoving) {
    camera.position.lerp(cameraTarget, 1 - Math.pow(0.0015, delta));
    if (camera.position.distanceTo(cameraTarget) < 0.015) {
      camera.position.copy(cameraTarget);
      isCameraMoving = false;
    }
  }
  explodeAmount = THREE.MathUtils.damp(explodeAmount, explodeTarget, 5.8, delta);
  speaker.updateExplode(explodeAmount);
  controls.update(delta);
  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  cameraTarget.copy(responsiveViewPosition(activeView));
}
window.addEventListener('resize', onResize);

createIcons({ icons: { Image, Layers3, Mouse, Move3D, Pause, RotateCcw } });
selectComponent(null);
render();

Object.assign(window, {
  sculptRuntime: {
    root: speaker.root,
    components: speaker.components,
    setView,
    setExplode(value: number) {
      explodeTarget = THREE.MathUtils.clamp(value, 0, 1);
    },
    selectComponent(id: string) {
      selectComponent(speaker.components.find((component) => component.id === id) ?? null);
    },
    getState() {
      return { activeView, explodeAmount, rotateEnabled, selectedId: selected?.id ?? null };
    },
  },
});

requestAnimationFrame(() => requestAnimationFrame(() => loading.classList.add('done')));
