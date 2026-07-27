import { readFile, writeFile } from 'node:fs/promises';

const path = new URL('../spec/object-sculpt-spec.json', import.meta.url);
const spec = JSON.parse(await readFile(path, 'utf8'));

spec.suitability = 'conditional';
spec.scores = {
  object_isolation: 3,
  silhouette_readability: 3,
  depth_inference: 2,
  primitive_decomposition: 3,
  material_procedurality: 3,
  occlusion_risk: 2,
  interaction_fit: 3,
};
spec.preSpecAssessment.unknownsToResolveBeforeImplementation = [];

const recipe = (dominantAlbedo, secondaryAlbedo, materialClass, confidence) => ({
  dominantAlbedo,
  secondaryAlbedo,
  materialClass,
  materialClassConfidence: confidence,
});

const actionProfile = (role = 'static-part') => ({
  animationRole: role,
  pivot: { mode: 'center', localPosition: [0, 0, 0], axis: [0, 1, 0], confidence: 0.9 },
  transformChannels: {
    translate: true,
    rotate: true,
    scale: true,
    bend: false,
    twist: false,
    detach: true,
    visibility: true,
    materialState: true,
  },
  sockets: [],
  collider: { type: 'box', offset: [0, 0, 0], scale: [1, 1, 1], isTrigger: false },
  constraints: [],
  destruction: {
    breakable: false,
    fractureGroup: 'speaker-static',
    seamRefs: [],
    detachableFragments: [],
    breakImpulse: 0,
    debrisMaterial: 'shell-material',
  },
});

const component = ({
  id,
  name,
  level,
  role,
  parent = null,
  primitive = 'box',
  topologyClass = 'assembled-solid',
  rationale,
  dimensions,
  position = [0, 0, 0],
  material,
  materialClass,
  dominant,
  secondary,
  confidence = 0.9,
  features = [],
  seams = [],
  fidelityTier = 'reference',
}) => ({
  id,
  name,
  level,
  role,
  importance: level === 'macro' ? 0.95 : 0.8,
  confidence,
  primitive,
  topologyClass,
  topologyRationale: rationale,
  colorMaterialRecipe: recipe(dominant, secondary, materialClass, confidence),
  geometryDescriptor: {
    topologyIntent: rationale,
    edgeTreatment: { type: 'rounded bevel', bevelRadius: level === 'macro' ? 0.18 : 0.06, segments: 6 },
    deformationStack: [],
    uvStrategy: 'object-space procedural coordinates',
    normalStrategy: 'analytic vertex normals with procedural micro-normal response',
  },
  parent,
  attachment: null,
  dimensions: { ...dimensions, units: 'world units', confidence },
  transform: { position, rotation: [0, 0, 0], scale: [1, 1, 1] },
  actionProfile: actionProfile(id === 'root' ? 'root' : 'static-part'),
  material,
  materialLayers: [material],
  deformations: [],
  joints: [],
  seams,
  localFeatures: features,
  surfaceDetail: {
    macroRoughness: 0.12,
    microRoughness: 0.06,
    bumpAmplitude: material === 'grille-material' ? 0.018 : 0.006,
    normalPattern: material === 'grille-material' ? 'perforation relief' : 'fine molded grain',
    displacementPattern: 'none',
    occlusionPattern: 'seam and contact darkening',
    edgeWearPattern: 'clean showroom sample',
    notes: 'Object-scale procedural response; geometry carries silhouette-critical relief.',
  },
  evidenceRefs: ['full-object'],
  details: features.map((feature) => feature.id),
  fidelityTier,
});

spec.componentTree = [
  component({
    id: 'root', name: 'Bose compact speaker', level: 'macro', role: 'root',
    rationale: 'Transform root spans the complete speaker and owns stable interaction pivots.',
    dimensions: { width: 8.6, height: 2.3, depth: 2.45 }, material: 'utility-material',
    materialClass: 'unknown', dominant: 'rgba(28, 29, 29, 1)', secondary: 'rgba(54, 55, 54, 1)',
  }),
  component({
    id: 'enclosure-shell', name: 'Continuous rounded enclosure shell', level: 'macro', role: 'body', parent: 'root',
    topologyClass: 'conforming-shell',
    rationale: 'The image shows one continuous satin shell wrapping top, ends, rear, and underside with broad corner radii.',
    dimensions: { width: 8.6, height: 2.3, depth: 2.45 }, material: 'shell-material', materialClass: 'plastic',
    dominant: 'rgba(43, 45, 44, 1)', secondary: 'rgba(75, 77, 74, 1)',
    features: [{ id: 'rounded-rim', type: 'bevel', radius: 0.32, evidenceRef: 'full-object-shell' }],
  }),
  component({
    id: 'front-assembly', name: 'Layered front assembly', level: 'macro', role: 'body', parent: 'root',
    rationale: 'The front face is a separate shallow assembly projected ahead of the enclosure.',
    dimensions: { width: 8.22, height: 1.92, depth: 0.22 }, position: [0, -0.02, 1.2],
    material: 'bezel-material', materialClass: 'plastic', dominant: 'rgba(29, 31, 30, 1)', secondary: 'rgba(64, 66, 64, 1)',
  }),
  component({
    id: 'top-assembly', name: 'Top control assembly', level: 'macro', role: 'body', parent: 'root',
    rationale: 'A centered recessed control island and key row are visibly distinct from the curved top shell.',
    dimensions: { width: 4.05, height: 0.12, depth: 0.72 }, position: [0, 1.14, -0.05],
    material: 'rubber-material', materialClass: 'rubber', dominant: 'rgba(34, 36, 35, 1)', secondary: 'rgba(66, 68, 65, 1)',
  }),
  component({
    id: 'front-bezel', name: 'Double-rim front bezel', level: 'meso', role: 'frame', parent: 'front-assembly',
    rationale: 'Two nested rounded rectangular bands create the visible step and thin highlight around the grille.',
    dimensions: { width: 8.16, height: 1.9, depth: 0.18 }, position: [0, 0, 0.08],
    material: 'bezel-material', materialClass: 'plastic', dominant: 'rgba(31, 33, 32, 1)', secondary: 'rgba(78, 80, 77, 1)',
    features: [{ id: 'double-rim', type: 'ridge', bands: 2, seamOverlap: 0.03 }],
    seams: [{ id: 'bezel-shell-seam', width: 0.025, overlap: 0.03 }],
  }),
  component({
    id: 'front-grille', name: 'Perforated metal grille', level: 'meso', role: 'surface', parent: 'front-assembly',
    rationale: 'The dominant front surface is a shallow rounded metal plate with a dense regular circular hole field.',
    dimensions: { width: 7.86, height: 1.62, depth: 0.08 }, position: [0, 0, 0.2],
    material: 'grille-material', materialClass: 'metal', dominant: 'rgba(43, 46, 45, 1)', secondary: 'rgba(83, 87, 84, 1)',
    features: [{ id: 'perforation-field', type: 'hole', diameter: 0.047, pitch: 0.095, realization: 'procedural texture' }],
  }),
  component({
    id: 'logo-panel', name: 'BOSE wordmark badge', level: 'meso', role: 'decal', parent: 'front-grille', primitive: 'plane-card',
    topologyClass: 'surface-relief', rationale: 'A pale raised BOSE wordmark sits centered slightly ahead of the perforated plane.',
    dimensions: { width: 1.48, height: 0.42, depth: 0.025 }, position: [0, 0.02, 0.27],
    material: 'logo-material', materialClass: 'metal', dominant: 'rgba(207, 211, 207, 1)', secondary: 'rgba(247, 248, 244, 1)',
    features: [{ id: 'front-wordmark', type: 'decal', text: 'BOSE', scale: 1 }],
  }),
  component({
    id: 'top-control-deck', name: 'Recessed top control deck', level: 'meso', role: 'surface', parent: 'top-assembly',
    rationale: 'A long low rounded rectangle interrupts the top-shell highlight and creates a narrow perimeter seam.',
    dimensions: { width: 4.0, height: 0.1, depth: 0.68 }, position: [0, 0.02, 0],
    material: 'rubber-material', materialClass: 'rubber', dominant: 'rgba(33, 35, 34, 1)', secondary: 'rgba(65, 67, 64, 1)',
    features: [{ id: 'recess-seam', type: 'seam', width: 0.025, depth: 0.025 }],
  }),
  component({
    id: 'button-row', name: 'Six-key rubber control row', level: 'meso', role: 'controls', parent: 'top-assembly', primitive: 'instanced-cluster',
    topologyClass: 'surface-relief', rationale: 'Six evenly spaced low rubber keys form a readable repeated control system on the top deck.',
    dimensions: { width: 3.45, height: 0.1, depth: 0.44 }, position: [0, 0.09, 0],
    material: 'rubber-material', materialClass: 'rubber', dominant: 'rgba(42, 44, 43, 1)', secondary: 'rgba(86, 88, 84, 1)',
    features: [{ id: 'raised-keys', type: 'ridge', count: 6, spacing: 0.57 }, { id: 'button-icons', type: 'linework', symbols: ['power', 'bluetooth', 'minus', 'play', 'plus', 'aux'] }],
  }),
  component({
    id: 'rear-service-panel', name: 'Inferred rear service panel', level: 'meso', role: 'surface', parent: 'enclosure-shell',
    rationale: 'The rear is hidden, so a restrained shallow service panel is used without claiming unseen port accuracy.',
    dimensions: { width: 2.2, height: 0.72, depth: 0.04 }, position: [0, 0, -1.24],
    material: 'rubber-material', materialClass: 'rubber', dominant: 'rgba(31, 33, 32, 1)', secondary: 'rgba(55, 57, 54, 1)', confidence: 0.45,
    features: [{ id: 'rear-panel-seam', type: 'seam', width: 0.025, confidence: 0.45 }], fidelityTier: 'inferred',
  }),
  component({
    id: 'feet-system', name: 'Four low-profile feet', level: 'meso', role: 'base', parent: 'enclosure-shell', primitive: 'instanced-cluster',
    topologyClass: 'surface-relief', rationale: 'Small rubber contacts are inferred beneath the product to create the observed narrow floor clearance and stable shadow.',
    dimensions: { width: 6.8, height: 0.08, depth: 1.45 }, position: [0, -1.18, 0],
    material: 'rubber-material', materialClass: 'rubber', dominant: 'rgba(24, 25, 24, 1)', secondary: 'rgba(48, 49, 47, 1)', confidence: 0.55,
    features: [{ id: 'four-foot-pattern', type: 'ridge', count: 4, confidence: 0.55 }], fidelityTier: 'inferred',
  }),
];

const bands = [
  { id: 'macro', frequency: 2, amplitude: 0.04, role: 'broad studio-value variation' },
  { id: 'meso', frequency: 18, amplitude: 0.018, role: 'molded or painted surface breakup' },
  { id: 'micro', frequency: 72, amplitude: 0.006, role: 'grazing highlight breakup' },
];

const material = (id, name, materialClass, baseColor, roughness, metalness, overrides = []) => ({
  id, name, type: materialClass, shaderModel: 'MeshPhysicalMaterial-compatible PBR approximation',
  baseColor, color: baseColor,
  albedo: { dominant: baseColor, secondary: [baseColor], samplingNotes: 'Sampled by visible material zone from the supplied product image.' },
  colorVariation: { palette: [baseColor], pattern: 'low-amplitude object-space noise', amplitude: 0.025, heightCorrelation: 0.1 },
  textureResolution: 1024,
  textureProjection: { mode: 'object-space procedural', repeat: [2, 2], anisotropy: 8, texelDensityIntent: 'Stable object-scale microdetail.' },
  surfaceFrequencyBands: bands,
  roughness: { base: roughness, variation: 0.045, map: `${id}-independent-roughness-field`, localResponse: 'Slightly rougher in seams and cavities.' },
  metalness: { base: metalness, variation: metalness ? 0.06 : 0 },
  normal: { pattern: `${id}-independent-micro-normal`, strength: 0.12, scale: 56, space: 'tangent' },
  bump: { pattern: 'fine grain', amplitude: 0.006, scale: 64 },
  displacement: { pattern: 'none', amplitude: 0, scale: 1, silhouetteAffects: false },
  ambientOcclusion: { cavityStrength: 0.3, contactShadowBias: 0.4, notes: 'Independent seam and contact response.' },
  wear: { edgeWear: 0.01, scratches: [], chips: [] },
  dirt: { amount: 0.01, cavityBias: 0.05, color: '#161717' },
  localOverrides: overrides,
  shaderNotes: ['No albedo channel is reused for roughness or normal response.', 'Keep the reference object clean and showroom-like.'],
});

spec.materials = [
  {
    ...material('utility-material', 'Invisible hierarchy utility', 'utility', '#1D1E1E', 0.8, 0, [
      { id: 'soft-contact', region: 'ground-under-speaker', roughness: 1, evidenceRef: 'full-object' },
    ]),
    qualityTier: 'utility',
  },
  material('shell-material', 'Charcoal satin polymer', 'plastic', '#303231', 0.43, 0, [{ id: 'satin-highlight', region: 'shell', roughness: 0.38, evidenceRef: 'full-object-shell' }]),
  material('bezel-material', 'Dark polished bezel polymer', 'plastic', '#252726', 0.31, 0),
  material('grille-material', 'Painted perforated metal', 'metal', '#353837', 0.48, 0.72),
  material('rubber-material', 'Matte control rubber', 'rubber', '#282A29', 0.72, 0),
  material('logo-material', 'Pale silver wordmark', 'metal', '#D7DBD7', 0.24, 0.82, [{ id: 'front-wordmark', region: 'front-center', roughness: 0.22, evidenceRef: 'full-object' }]),
];

spec.repetitionSystems = [
  {
    id: 'grille-hole-field', ownerComponent: 'front-grille', type: 'staggered-grid', buildsGeometry: true,
    realization: 'instanced or alpha-tested procedural perforations', geometry: 'circular hole discs inset behind grille face',
    instances: { columns: 82, rows: 16, pitchX: 0.095, pitchY: 0.095, staggerEveryOtherRow: true, clippedToRoundedRectangle: true },
    evidenceRefs: ['full-object'], performanceIntent: 'Use a generated alpha texture at normal distance; optional instancing only for close review.'
  },
  {
    id: 'top-button-array', ownerComponent: 'button-row', type: 'linear-array', buildsGeometry: true,
    realization: 'six individual rounded meshes', geometry: 'low rounded rectangular and circular key caps',
    instances: { count: 6, spacing: 0.57, axis: 'x', iconSet: ['power', 'bluetooth', 'minus', 'play', 'plus', 'aux'] },
    evidenceRefs: ['full-object'], performanceIntent: 'Individual meshes preserve picking and button animation.'
  },
];

const detailLinks = {
  'shell-rounded-rim': 'enclosure-shell/rounded-rim',
  'front-double-bezel': 'front-bezel/double-rim',
  'grille-perforation-field': 'front-grille/perforation-field',
  'bose-wordmark': 'logo-panel/front-wordmark',
  'control-panel-seam': 'top-control-deck/recess-seam',
  'rubber-button-row': 'button-row/raised-keys',
  'satin-shell-response': 'shell-material/satin-highlight',
  'contact-shadow': 'utility-material/soft-contact',
};
for (const detail of spec.preSpecAssessment.detailInventory.details) {
  detail.mapsTo.ref = detailLinks[detail.id];
}

const allIds = spec.componentTree.map(({ id }) => id);
for (const pass of spec.buildPasses) pass.componentRefs = allIds;

spec.lightingFromPhoto = [
  'Large cool-white key light above and camera-left, intensity 3.2, soft penumbra.',
  'Broad neutral fill from camera-right/front, intensity 1.4, preserving dark grille detail.',
  'Soft top-rear rim and white studio environment, exposure 1.05 with ACES filmic tone mapping; ambient occlusion and soft contact shadow ground the feet.',
];
spec.proceduralStrategy = [
  'Author the continuous body with high-segment rounded geometry and separate shallow front layers.',
  'Generate the grille as an independent procedural alpha and roughness texture so holes remain dense without excessive draw calls.',
  'Create six named button meshes and canvas-rendered icon textures for interaction-ready controls.',
  'Render the BOSE wordmark to a transparent high-resolution CanvasTexture positioned above the grille.',
  'Keep inferred rear and underside parts restrained and mark them lower confidence.',
  'Expose root.userData.sculptRuntime for deterministic views, part picking, rotation, and scale-based exploded layout.',
];
spec.animationAnchors = [
  'root supports whole-object rotation and turntable playback',
  'front-assembly, top-assembly, grille, buttons, rear panel, and feet keep stable local pivots for scale-based explode',
  'each of the six top keys is independently named and pickable',
];
spec.destructionAnchors = [
  'front assembly detaches along the visible perimeter seam',
  'control deck and rear service panel detach from their parent assembly without changing child local coordinates',
];
spec.risks = [
  'Single-view reference leaves the rear, underside, and exact depth uncertain; inferred details remain deliberately subdued.',
  'Black-on-black materials can lose separation; lighting and roughness contrast must preserve the bezel, shell, and grille layers.',
  'Dense perforations can alias on mobile; generated texture resolution and mipmapping require screenshot review.',
  'BOSE is a third-party trademark reproduced solely to match the user-supplied reference image.',
];

await writeFile(path, `${JSON.stringify(spec, null, 2)}\n`, 'utf8');
