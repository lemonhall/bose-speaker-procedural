import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type ComponentRecord = {
  id: string;
  name: string;
  level: 'MACRO' | 'MESO' | 'MICRO';
  material: string;
  confidence: number;
  object: THREE.Object3D;
  basePosition: THREE.Vector3;
  explodeVector: THREE.Vector3;
};

export type SpeakerModel = {
  root: THREE.Group;
  components: ComponentRecord[];
  updateExplode: (amount: number) => void;
};

type RegisterOptions = Omit<ComponentRecord, 'object' | 'basePosition' | 'explodeVector'> & {
  explodeVector: [number, number, number];
};

function roundedBox(width: number, height: number, depth: number, radius: number, segments = 8) {
  return new RoundedBoxGeometry(width, height, depth, segments, radius);
}

function createNoiseTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 118 + Math.random() * 25;
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 2);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGrilleTexture(renderer: THREE.WebGLRenderer) {
  const width = 1600;
  const height = 360;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#414544';
  context.fillRect(0, 0, width, height);

  const pitch = 18;
  const radius = 4.25;
  for (let row = 0; row <= height / pitch + 1; row += 1) {
    const offset = row % 2 === 0 ? 0 : pitch / 2;
    for (let x = -pitch; x < width + pitch; x += pitch) {
      const cx = x + offset;
      const cy = row * pitch - 3;
      context.globalCompositeOperation = 'destination-out';
      context.beginPath();
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.fill();
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = 'rgba(195, 201, 197, 0.22)';
      context.lineWidth = 1.25;
      context.beginPath();
      context.arc(cx - 0.5, cy - 0.5, radius + 0.9, Math.PI * 1.05, Math.PI * 1.85);
      context.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function createLogoTexture(renderer: THREE.WebGLRenderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 224;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.save();
  context.translate(canvas.width / 2, canvas.height / 2 + 5);
  context.transform(1, 0, -0.18, 1, 0, 0);
  context.font = '900 142px Arial Black, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(0, 0, 0, 0.42)';
  context.shadowBlur = 8;
  context.shadowOffsetY = 5;
  context.fillStyle = '#e4e7e3';
  context.fillText('BOSE', 0, 0);
  context.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function createIconTexture(kind: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.strokeStyle = 'rgba(218, 221, 216, 0.78)';
  context.fillStyle = 'rgba(218, 221, 216, 0.78)';
  context.lineWidth = 8;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const c = 64;

  if (kind === 'power') {
    context.beginPath();
    context.arc(c, c + 6, 31, -Math.PI * 0.72, Math.PI * 0.72);
    context.stroke();
    context.beginPath();
    context.moveTo(c, 24);
    context.lineTo(c, 61);
    context.stroke();
  } else if (kind === 'bluetooth') {
    context.beginPath();
    context.moveTo(56, 20);
    context.lineTo(82, 45);
    context.lineTo(47, 78);
    context.lineTo(82, 108);
    context.lineTo(82, 20);
    context.lineTo(47, 53);
    context.stroke();
  } else if (kind === 'play') {
    context.beginPath();
    context.moveTo(48, 35);
    context.lineTo(91, 64);
    context.lineTo(48, 93);
    context.closePath();
    context.fill();
  } else if (kind === 'aux') {
    context.beginPath();
    context.arc(c, c, 25, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(c, c, 6, 0, Math.PI * 2);
    context.fill();
  } else {
    context.font = '500 82px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(kind, c, c - 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function markMeshes(group: THREE.Object3D, record: ComponentRecord) {
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData.component = record;
    }
  });
}

export function createSpeaker(renderer: THREE.WebGLRenderer): SpeakerModel {
  const root = new THREE.Group();
  root.name = 'bose-compact-speaker';
  root.rotation.y = -0.13;
  const components: ComponentRecord[] = [];

  const noise = createNoiseTexture();
  const shellMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x181a19,
    roughness: 0.48,
    metalness: 0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.62,
    bumpMap: noise,
    bumpScale: 0.006,
  });
  const bezelMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x111312,
    roughness: 0.34,
    clearcoat: 0.2,
    clearcoatRoughness: 0.44,
  });
  const rubberMaterial = new THREE.MeshStandardMaterial({ color: 0x292c2b, roughness: 0.76 });
  const metalMaterial = new THREE.MeshPhysicalMaterial({ color: 0x444846, roughness: 0.46, metalness: 0.66 });

  const register = (object: THREE.Object3D, options: RegisterOptions) => {
    object.name = options.id;
    const record: ComponentRecord = {
      ...options,
      object,
      basePosition: object.position.clone(),
      explodeVector: new THREE.Vector3(...options.explodeVector),
    };
    object.userData.component = record;
    markMeshes(object, record);
    components.push(record);
    return object;
  };

  const shellGroup = new THREE.Group();
  const shell = new THREE.Mesh(roundedBox(8.6, 2.3, 2.45, 0.36, 10), shellMaterial);
  shellGroup.add(shell);
  root.add(register(shellGroup, {
    id: 'enclosure-shell', name: 'Rounded enclosure shell', level: 'MACRO', material: 'SATIN POLYMER', confidence: 94,
    explodeVector: [0, 0, -0.34],
  }));

  const frontAssembly = new THREE.Group();
  const outerFrame = new THREE.Mesh(roundedBox(8.32, 2.05, 0.2, 0.25, 10), bezelMaterial.clone());
  outerFrame.position.z = 1.22;
  frontAssembly.add(outerFrame);

  const rimMaterial = bezelMaterial.clone();
  rimMaterial.color.setHex(0x242725);
  rimMaterial.roughness = 0.39;
  const innerRim = new THREE.Mesh(roundedBox(8.08, 1.84, 0.13, 0.19, 9), rimMaterial);
  innerRim.position.z = 1.34;
  frontAssembly.add(innerRim);
  root.add(register(frontAssembly, {
    id: 'front-bezel', name: 'Double-rim front bezel', level: 'MESO', material: 'POLISHED POLYMER', confidence: 96,
    explodeVector: [0, 0, 1.15],
  }));

  const grilleGroup = new THREE.Group();
  const grilleTexture = createGrilleTexture(renderer);
  const grilleMaterial = metalMaterial.clone();
  grilleMaterial.map = grilleTexture;
  grilleMaterial.transparent = true;
  grilleMaterial.alphaTest = 0.24;
  grilleMaterial.side = THREE.DoubleSide;

  const driverMaterial = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0c, roughness: 0.83, metalness: 0.04 });
  const driverRingMaterial = new THREE.MeshStandardMaterial({ color: 0x141615, roughness: 0.78 });
  [-2.42, 0, 2.42].forEach((x, index) => {
    const driver = new THREE.Mesh(new THREE.CylinderGeometry(index === 1 ? 0.69 : 0.72, index === 1 ? 0.69 : 0.72, 0.08, 64), driverMaterial);
    driver.rotation.x = Math.PI / 2;
    driver.position.set(x, 0, 1.385);
    grilleGroup.add(driver);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(index === 1 ? 0.57 : 0.6, 0.055, 12, 64), driverRingMaterial);
    ring.position.set(x, 0, 1.43);
    grilleGroup.add(ring);
  });

  const grille = new THREE.Mesh(roundedBox(7.9, 1.66, 0.06, 0.16, 8), grilleMaterial);
  grille.position.z = 1.47;
  grilleGroup.add(grille);
  root.add(register(grilleGroup, {
    id: 'front-grille', name: 'Perforated metal grille', level: 'MESO', material: 'PAINTED METAL', confidence: 98,
    explodeVector: [0, 0, 2.05],
  }));

  const logoGroup = new THREE.Group();
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.35),
    new THREE.MeshPhysicalMaterial({
      map: createLogoTexture(renderer),
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.2,
      metalness: 0.66,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  logo.position.set(0, 0.01, 1.515);
  logoGroup.add(logo);
  root.add(register(logoGroup, {
    id: 'logo-panel', name: 'BOSE wordmark', level: 'MESO', material: 'PALE SILVER', confidence: 99,
    explodeVector: [0, 0.08, 2.75],
  }));

  const topDeckGroup = new THREE.Group();
  const deck = new THREE.Mesh(roundedBox(4.05, 0.1, 0.72, 0.13, 8), rubberMaterial.clone());
  deck.position.set(0, 1.165, -0.02);
  topDeckGroup.add(deck);
  root.add(register(topDeckGroup, {
    id: 'top-control-deck', name: 'Recessed control deck', level: 'MESO', material: 'MATTE RUBBER', confidence: 86,
    explodeVector: [0, 1.55, -0.1],
  }));

  const buttonKinds = ['power', 'bluetooth', '-', 'play', '+', 'aux'];
  buttonKinds.forEach((kind, index) => {
    const buttonGroup = new THREE.Group();
    const keyWidth = index === 2 || index === 4 ? 0.43 : 0.48;
    const key = new THREE.Mesh(roundedBox(keyWidth, 0.09, 0.42, 0.11, 7), rubberMaterial.clone());
    key.position.y = 1.245;
    buttonGroup.add(key);

    const icon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.22),
      new THREE.MeshBasicMaterial({ map: createIconTexture(kind), transparent: true, depthWrite: false }),
    );
    icon.rotation.x = -Math.PI / 2;
    icon.position.y = 1.298;
    buttonGroup.add(icon);
    buttonGroup.position.set((index - 2.5) * 0.57, 0, -0.02);
    root.add(register(buttonGroup, {
      id: `button-${index + 1}`, name: `${kind === '-' ? 'Volume down' : kind === '+' ? 'Volume up' : kind} button`,
      level: 'MICRO', material: 'MATTE RUBBER', confidence: 82,
      explodeVector: [(index - 2.5) * 0.18, 2.05 + Math.abs(index - 2.5) * 0.08, 0],
    }));
  });

  const rearGroup = new THREE.Group();
  const rearPanel = new THREE.Mesh(roundedBox(2.2, 0.72, 0.045, 0.12, 7), rubberMaterial.clone());
  rearPanel.position.set(0, -0.08, -1.235);
  rearGroup.add(rearPanel);
  root.add(register(rearGroup, {
    id: 'rear-service-panel', name: 'Inferred rear service panel', level: 'MESO', material: 'MATTE RUBBER', confidence: 45,
    explodeVector: [0, 0, -1.7],
  }));

  const feetGroup = new THREE.Group();
  const footMaterial = new THREE.MeshStandardMaterial({ color: 0x171918, roughness: 0.88 });
  [[-3.15, -0.73], [3.15, -0.73], [-3.15, 0.73], [3.15, 0.73]].forEach(([x, z]) => {
    const foot = new THREE.Mesh(roundedBox(0.48, 0.1, 0.36, 0.08, 6), footMaterial);
    foot.position.set(x, -1.19, z);
    feetGroup.add(foot);
  });
  root.add(register(feetGroup, {
    id: 'feet-system', name: 'Four low-profile feet', level: 'MESO', material: 'CONTACT RUBBER', confidence: 55,
    explodeVector: [0, -1.45, 0],
  }));

  root.userData.sculptRuntime = {
    componentIds: components.map(({ id }) => id),
    version: '1.0.0',
    source: 'single-image procedural reconstruction',
  };

  return {
    root,
    components,
    updateExplode(amount: number) {
      for (const component of components) {
        component.object.position.copy(component.basePosition).addScaledVector(component.explodeVector, amount);
      }
    },
  };
}
