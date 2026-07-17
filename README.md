# Grass Simulation

A photorealistic, fully procedural golden-hour grass meadow built with Three.js and custom GLSL shaders — no downloaded textures or models, everything (grass, flowers, terrain, sky, ground debris) is generated in code.

**Live demo:** https://gzatravkin.github.io/GrassSimulation/

## Features

- Instanced grass blades with per-blade maturity (young/mature/aging), independent width/height variation, wind-swept static lean, occasional seed heads, dirt flecks, and dew glints
- Large-scale procedural "biome" map varying grass color/density across the field
- Procedurally generated flowers, sky, and terrain
- Free-fly drone camera: click to fly, WASD to move, mouse/drag to look, Space/Shift for altitude
- Golden-hour lighting with bloom, fog, and film grain post-processing

## Controls

- **Click** the scene to start flying
- **WASD** to move, **mouse** (or click-drag) to look around
- **Space** / **Shift** for altitude
- Scroll wheel adjusts fly speed
- `i` toggles a small debug stats overlay

## Development

```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run preview  # preview the production build
```

Deployment to GitHub Pages happens automatically via GitHub Actions on every push to `main` (see `.github/workflows/deploy.yml`).
