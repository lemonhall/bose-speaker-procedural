# BOSE Procedural Speaker

A single-image procedural reconstruction of a compact BOSE speaker, built with TypeScript, Three.js, and Vite.

## Run

```powershell
npm install
npm run dev
```

Production build:

```powershell
npm run build
npm run preview
```

## Controls

- Drag to orbit and scroll to zoom.
- Use the segmented control for deterministic reference, front, top, and rear views.
- Toggle the turntable, exploded assembly, and source reference from the bottom toolbar.
- Click a visible part to inspect its component name, material family, and reference confidence.

The runtime API is exposed as `window.sculptRuntime` for automated review and future integration. The supplied reference image and BOSE wordmark remain the property of their respective rights holders and are included only as reconstruction reference material.
