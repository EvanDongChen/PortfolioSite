<div align="center">

# Evan Chen · Portfolio

**A personal portfolio that is also a living pixel-art ecosystem.**

Scroll through my projects and experience while a whole reef, a pond, a moonlit shrine forest, deep space, a sky of floating islands or a bubbling hot pot lives, hunts, plays and cooks behind the page.

[![Live site](https://img.shields.io/badge/live-evanchen.info-f2b8cc?style=for-the-badge)](https://evanchen.info)

![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white&labelColor=20232a)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-38bdf8?logo=tailwindcss&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/deployed%20on-GitHub%20Pages-222?logo=github)

[Six worlds](#six-worlds-one-portfolio) · [Three flat themes](#three-flat-themes) · [Things to try](#things-to-try) · [How it works](#how-it-works) · [Run it locally](#run-it-locally) · [Adding a project](#adding-a-project)

<img src="docs/media/hero-switch.gif" alt="The portfolio's hero dissolving in waves of pixel blocks through all six worlds: the reef, the pond, the shrine forest, deep space, the sky islands and the hot pot, then back to the reef" width="720">

<sub>Switching through all six worlds and back to the reef. Everything behind the page is simulated, not looped.</sub>

</div>

---

## Six worlds, one portfolio

The content is the same everywhere: hero, experience, education, skills, projects and contact. Only the world behind it changes: the grid button at the bottom right opens a picture of each. The original aquarium is [archived](#archived-theme-the-aquarium), one click away in the settings panel.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/media/reef.png" alt="The pixel reef theme"><br><b>The reef</b><br><sub>A dive log over a coral reef</sub></td>
    <td width="33%" align="center"><img src="docs/media/pond.png" alt="The pixel pond theme"><br><b>The pond</b><br><sub>Field notes over a lily pond</sub></td>
    <td width="33%" align="center"><img src="docs/media/shrine.png" alt="The shrine forest theme"><br><b>The shrine forest</b><br><sub>Ema plaques in a lantern-lit forest</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/media/space.png" alt="The deep space theme"><br><b>Deep space</b> (default)<br><sub>A flight log through the outer system</sub></td>
    <td width="33%" align="center"><img src="docs/media/sky.png" alt="The sky islands theme"><br><b>The sky islands</b><br><sub>A traveller's journal above the clouds</sub></td>
    <td width="33%" align="center"><img src="docs/media/hotpot.png" alt="The hot pot theme"><br><b>The hot pot</b><br><sub>A menu over a bubbling pot</sub></td>
  </tr>
</table>

The first three are 2.5D sprite worlds; the last three are real 3D scenes drawn as pixel art (see [how it works](#the-3d-worlds)).

Three more themes leave the pixels behind: see [the flat themes](#three-flat-themes).

### 🪸 The reef

<img src="docs/media/reef-life.gif" alt="Fish, crabs, jellyfish and an octopus moving over the reef between content cards" width="720">

A pixel-art reef seen from slightly above, as tall as the page and scrolled with it.

- **A living seabed.** Every cell is simulated: nutrients seep, algae grows and sheds plankton, and blood stains the sand for a while.
- **22 species that feed, flee, hunt, breed and die.** Pufferfish inflate when cornered, octopuses camouflage and escape in clouds of ink, morays strike from their dens, anglerfish lure minnows in the deep, mantis shrimp punch crabs, and hermit crabs queue by size to swap shells.
- **Things happen.** Dolphin pods herd minnows into bait balls, whale carcasses sink and feed the reef down to the bones, big fish queue at cleaner stations, and the corals spawn on special nights.
- **Shadows pass overhead.** A manta or a whale far above, sliding across the sand.

### 🐸 The pond

<table>
  <tr>
    <td width="50%"><img src="docs/media/pond-frogs.gif" alt="A frog croaking on a lily pad, then leaping into the water with a splash and a ring"></td>
    <td width="50%"><img src="docs/media/pond-ducklings.gif" alt="A mallard hen leading her ducklings in single file past a frog on a lily pad"></td>
  </tr>
  <tr>
    <td align="center"><sub>Frogs croak, leap between pads and splash into the water</sub></td>
    <td align="center"><sub>A hen leads her ducklings out from her nest on the bank</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/pond-chorus.gif" alt="Dusk turning to night over the pond: the lilies close and fireflies blink over the bank"></td>
    <td width="50%"><img src="docs/media/pond-rain.gif" alt="Rain falling on the pond, rings spreading across the surface"></td>
  </tr>
  <tr>
    <td align="center"><sub>The evening chorus: dusk, night, fireflies and lilies closing</sub></td>
    <td align="center"><sub>Rain rings the whole surface and sets the frogs calling</sub></td>
  </tr>
</table>

The pond has real depth. A translucent water surface separates the bed, everything underwater, the surface itself and the air above it, and every creature knows which layer it is in.

- **A frog's whole life.** Frogspawn darkens and wobbles, then hatches into schools of tadpoles that graze algae, grow back legs, then front legs, and climb out as froglets. Adults sit, croak, catch midges with their tongues, leap between pads, float with only their eyes above water, and pair up to lay new spawn.
- **Ducks.** Mallard pairs leave V-shaped wakes, dabble tail-up, preen, run across the water to take off and splash-land. A tufted duck dives clean under.
- **Fish.** Schooling minnows, slow koi that rise for insects, a catfish stirring up silt, and a pike lurking in the weeds.
- **And more.** Dragonflies, water striders with dimple shadows, snails on the reed stems, a turtle basking on a log, and a heron that comes down to fish in the shallows (or just passes over as a shadow that scatters the frogs).
- **Plants that react.** Lily pads drift aside for swimmers, duckweed parts around them, and reeds bend.
- **Events.** Rain, a mayfly hatch with fish rising, and the evening chorus.

### ⛩️ The shrine forest

<table>
  <tr>
    <td width="50%"><img src="docs/media/shrine-crow.gif" alt="A tanuki disguised as a teapot, pecked by a crow until it gives up the disguise and runs"></td>
    <td width="50%"><img src="docs/media/shrine-statue.gif" alt="A fox circling a suspicious statue, sniffing it, then kicking it over to reveal a tanuki"></td>
  </tr>
  <tr>
    <td align="center"><sub>A crow pecks a disguised tanuki out of its teapot</sub></td>
    <td align="center"><sub>A fox sniffs out a fake statue and kicks it over</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/shrine-tug.gif" alt="Tanuki and foxes in a tug of war on a wisteria vine"></td>
    <td width="50%"><img src="docs/media/shrine-parade.gif" alt="The night parade of lantern and umbrella ghosts marching through a torii gate, lit by blue soul-flames"></td>
  </tr>
  <tr>
    <td align="center"><sub>Tanuki against foxes in a tug of war on a wisteria vine</sub></td>
    <td align="center"><sub>The night parade turns every lantern ghost blue</sub></td>
  </tr>
</table>

A moss-and-cedar forest under a permanent night, where the stone lanterns are what the page is lit by. A flagstone approach winds down the page past a main hall, an Inari shrine with its tunnel of gates, a koi pond and bridge, a bamboo grove, a pagoda, a raked zen garden and more. There are no humans here: the shrine is kept by living brooms.

- **Tanuki and kitsune after the offerings.** They want what's on the altars, which the broom spirits restock and guard. Rivals who meet face off and scrap in a cloud of dust. Either may put a leaf on its head and turn into a teapot, a lantern or a statue, then creep towards an offering in little hops. Hold your cursor near one and it freezes; click it and it gives itself away.
- **Folklore everywhere.** A baku drinks dreams from sleepers, a tsuchinoko bowls down the path and vanishes when noticed, nekomata dance on the rooftops when no one's watching, akaname lick dirty basins clean, kasa-obake leap out of the bamboo at passers-by, and a kappa wades ashore for walks round its pond, spilling its dish when it bows.
- **A forest that feeds itself.** Berry bushes and persimmon windfalls feed the mice, hares and rivals, then grow back. Deer and tanuki soak in a hot spring, gravel takes footprints, and mist lies low until a lantern finds it.
- **They play together, feuds forgotten.** Tag, dancing in rings, tossing a soul-flame back and forth, follow-the-leader down the path that ends in a heap, tug of war on a wisteria vine, a persimmon kickabout and a fruit fight under a shaken tree. A tanuki's belly drumming draws a crowd to dance round it, until one note too hard knocks it out.
- **Mischief and its consequences.** Crows land on disguised tanuki and peck them out; foxes circle a suspicious statue, sniff it and kick it over.
- **Events.** Moon viewing, a disguise contest, the lantern festival and the night parade, which turns every lantern ghost blue.

### 🪐 Deep space

<table>
  <tr>
    <td width="50%"><img src="docs/media/space-saucer.gif" alt="A saucer hovering over a rock colony, its green tractor beam lifting a little round alien off its rock"></td>
    <td width="50%"><img src="docs/media/space-eclipse.gif" alt="A dark moon sliding across the sun until only a ring of corona is left"></td>
  </tr>
  <tr>
    <td align="center"><sub>A saucer beams a blip off its rock to take it on a tour</sub></td>
    <td align="center"><sub>An eclipse: the sun goes out behind a passing moon</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/space-gardenmoon.gif" alt="Two blips with watering cans walking the top of a small moon among glowing flowers"></td>
    <td width="50%"><img src="docs/media/space-blackhole.gif" alt="A black hole with a churning disk of fire, the stars behind it bent round its edge"></td>
  </tr>
  <tr>
    <td align="center"><sub>Gardeners water the flowers on the garden moon</sub></td>
    <td align="center"><sub>A black hole bends the light from behind it into a ring</sub></td>
  </tr>
</table>

A real 3D scene: a sun in the top corner lights a system of planets set down the page, each a different world. The page's content sits at one depth; everything deeper scrolls a little slower, and your mouse leans the camera, so the whole system shifts with parallax.

- **Worlds to fly past.** A ringed gas giant, a rust planet, an ice giant, an earthlike world with drifting clouds and aurorae over its pole, a lava world, a violet storm giant and an ice moon, all with moons on tilted orbits. An asteroid belt tumbles across the middle of the page, a comet's tails stream away from the sun, and nebulae and a spiral galaxy sit far behind.
- **Blips.** Little round aliens live on rock colonies in the margins. They hop between rocks with a squash and a stretch, blink, wave at your cursor and play tag with it, and cover their eyes when meteors fly.
- **Saucers.** Pink-piloted saucers swoop between planets and colonies, hover, and beam up a blip to take it on a tour past a planet or two, dangling in the beam, before dropping it off at a new home.
- **The garden moon.** Two blips with watering cans walk its top, watering bare ground until glowing flowers sprout; old flowers wilt and are replanted.
- **Events.** Meteor showers and lone shooting stars, a solar flare that frizzes every antenna, and an eclipse that dims the page.

### ☁️ The sky islands

<table>
  <tr>
    <td width="50%"><img src="docs/media/sky-dragon.gif" alt="A long red-and-gold dragon sweeping in and looping round an azure dragon by the floating islands"></td>
    <td width="50%"><img src="docs/media/sky-storm.gif" alt="A thunderhead rolling in, the sky turning grey and rain falling over the islands"></td>
  </tr>
  <tr>
    <td align="center"><sub>The dragons take turns chasing the flaming pearl</sub></td>
    <td align="center"><sub>A thunderstorm rolls in (a rainbow follows)</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/sky-sheep.gif" alt="Grey, soaked cloud-sheep raining themselves out and turning white again on an island"></td>
    <td width="50%"><img src="docs/media/sky-islands.gif" alt="Floating islands with waterfalls, rock pillars and hanging wisteria, two dragons looping through them"></td>
  </tr>
  <tr>
    <td align="center"><sub>Cloud-sheep soak up the damp and rain themselves out</sub></td>
    <td align="center"><sub>Islands, waterfalls and rock pillars, with the dragons looping through</sub></td>
  </tr>
</table>

Grass-topped islands float down the margins in daylight, each with trees and flowers, a pond spilling off its lip as a waterfall, and banded rock tapering to a point beneath. Clouds drift past and a sea of cloud waits at the bottom of the page.

- **Two dragons and one pearl.** A red-and-gold dragon and an azure-and-white one take turns chasing a flaming pearl, while the other roams on its own. The pearl circles islands so the dragon loops in front of and behind them, threads the rock arches, follows your cursor, and darts off when caught (the catcher does a barrel roll).
- **Cloud-sheep and their dog.** Herds of cloud-sheep drift apart, soak up damp until they go grey, then rain themselves out; they hop when your cursor comes near, and a shepherd dog rounds up the strays.
- **Everyone else.** Puffball birds nest under the islands and fly sorties between them, a sky whale with a garden on its back cruises past spouting, shoals of paper koi kites scatter from the dragons, seed puffs drift down and grow flowers where they land, and curtains of wisteria swing as things pass through.
- **Weather.** A thunderhead brings gloom, rain and lightning, and a rainbow follows it.

### 🍲 The hot pot

<table>
  <tr>
    <td width="50%"><img src="docs/media/hotpot-cook.gif" alt="Chopsticks lifting a raw red slice of beef, holding it under the broth while it browns from the edges in, then dropping it back cooked"></td>
    <td width="50%"><img src="docs/media/hotpot-sauce.gif" alt="A slice of beef carried to the sauce bar, swished round the sesame paste and carried off coated"></td>
  </tr>
  <tr>
    <td align="center"><sub>Hold food under the broth and watch it cook</sub></td>
    <td align="center"><sub>Swish it in the sauce bar yourself</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/hotpot-ladle.gif" alt="A ladle stirring a circle in the chili broth, leaving a spiral whirlpool that carries the food round"></td>
    <td width="50%"><img src="docs/media/hotpot-erupt.gif" alt="Bubbles crowding up under a cluster of food until the boil erupts and throws it apart"></td>
  </tr>
  <tr>
    <td align="center"><sub>The ladle leaves a whirlpool behind it</sub></td>
    <td align="center"><sub>A rolling boil erupts and throws the food about</sub></td>
  </tr>
</table>

A split pot seen from straight above: red mala on one side, milky bone broth on the other, divided by a steel wall that snakes down the page. Oil beads drift, merge and part on the chili side, golden fat floats on the bone side, bubbles grow and pop over the hot spots, and lamplight slants through the steam.

- **Food that actually cooks.** Beef browns from the edges in and curls, shrimp turn from grey to pink, tofu and quail eggs soak up the chili oil, fish slices go from glassy to white, squid curls into a pinecone, and meat, seafood and dumplings sink when raw and rise as they cook. There are some 27 ingredients and garnishes, from enoki and lotus root to tripe, rice cakes and crab sticks, and leave anything in too long and it overcooks.
- **Chopsticks come for what's done.** A pair hovers, fidgets, pinches a cooked piece, taps it on the divider and carries it off; a fresh, raw one drops back in with a splash later.
- **A pot that moves.** Some spots simmer and some roll hard; now and then one erupts and throws the food up. A ladle stirs up a whirlpool, an egg drops in and spreads into silky ribbons, and a wire strainer sweeps through and scoops up a basketful.
- **A sauce bar.** Pull out a board of four dipping bowls (sesame paste, chili oil, garlic and scallion, black vinegar) and swish food in them yourself: the sauce sloshes and ripples round it, and the food comes out coated.

## Three flat themes

Flat graphic design in motion, after the menus of the Persona games. Each has a layout of its own, and its own way of showing the projects.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/media/golden.png" alt="The golden channel theme"><br><b>The golden channel</b><br><sub>Projects are shows on a dancing TV</sub></td>
    <td width="33%" align="center"><img src="docs/media/moon.png" alt="The full moon theme"><br><b>The full moon</b><br><sub>Projects shatter and come back as the next</sub></td>
    <td width="33%" align="center"><img src="docs/media/heist.png" alt="The phantom heist theme"><br><b>The phantom heist</b><br><sub>Projects are calling cards pinned by a dagger</sub></td>
  </tr>
</table>

- **Browse the projects** with the search, the tabs, the arrows on screen, ← and →, or a swipe.
- **In the full moon,** scrolling sinks you into a drowned city. The moon in the header is tonight's real one: press it for the dark hour, which also comes by itself after midnight.
- **In the phantom heist,** the eye in the header dims everything but what you can press, and moving over the poster tears a star out of it.

## Things to try

<table>
  <tr>
    <td width="62%" valign="top"><img src="docs/media/inspect.png" alt="Inspecting an adopted frog: a tooltip shows its name, age, energy and what it is doing"></td>
    <td width="38%" valign="top" rowspan="2"><img src="docs/media/census.png" alt="The pond census: frogs by life stage, every other species, algae and duckweed"></td>
  </tr>
  <tr>
    <td valign="top">

- **Hover** over any creature to see what it is and what it is doing.
- **Click** it to follow it around.
- **Adopt** it and give it a name. It comes back on your next visit, and when it dies the adoption passes down its family line.
- **Open the census** (bottom left) for live counts, including every stage of a frog's life, and a feed of what just happened.
- **Move your mouse fast** near the frogs and watch them dive.
- **Hold your cursor** near a disguised tanuki in the shrine forest to freeze it, and click to catch it out.
- **In the hot pot, pick food up.** Click a piece and the chopsticks take it away to eat; hold the mouse to carry it about, let go to drop it, let go mid-swing to throw it, flick to turn it over, shake hard to fling it back, or hold still to dunk it and cook it fast. Pull out the sauce bar (bottom left) to dip it.
- **Move your mouse** in deep space to lean the camera and see the planets parallax, and chase the blips round their rocks. In the sky, the pearl follows a moving cursor and the sheep hop away from it.
- **Type the Konami code** (↑ ↑ ↓ ↓ ← → ← → B A) on any of the pixel worlds for a hidden debug panel. It spawns creatures, starts any event and speeds time up.

    </td>
  </tr>
</table>

<details>
<summary><b>The hidden debug panel</b></summary>
<br>
<img src="docs/media/debug.png" alt="The pond's debug panel: buttons for each frog life stage, every species, each event and the simulation speed" width="320">
</details>

### On a phone

<img src="docs/media/phones.png" alt="The reef and the pond on a phone" width="520">

Every world scales down to phone widths, with the plants and landmarks kept to the margins so the content stays readable.

## How it works

The pixel worlds are small simulations that run alongside the page, not videos or looping sprites.

```mermaid
flowchart LR
  page["React page<br/>(PixelApp / PondApp / ShrineApp)"] -- "scroll, pointer, clicks,<br/>adopt, debug" --> engine
  engine -- "census, tooltip,<br/>canvas layout" --> page
  subgraph worker["Web Worker (or the main thread as a fallback)"]
    engine["Engine<br/>30 ticks a second"] --> sim["Simulation<br/>(no DOM)"]
    engine --> view["Renderer"]
  end
  view --> canvases["OffscreenCanvases<br/>floor · light · sprites"]
```

- **Off the main thread.** Each world hands its canvases to a Web Worker as `OffscreenCanvas`es, so the simulation and drawing never hold up scrolling. Browsers that can't do this run the same engine on the main thread.
- **A DOM-free simulation.** `lib/reef/pixelOcean.ts` (the reef), `lib/pond/pond.ts` (the pond) and `lib/shrine/shrine.ts` (the shrine forest) step 30 times a second. Every species has its own `think*` method; populations are kept in balance by caps, breeding and newcomers arriving when numbers run low.
- **A 2.5D camera.** The world is seen from above at an angle. Height lifts a sprite up the screen and draws it a little bigger, with a shadow on the ground (or the water) below it. Sprites are depth-sorted with squash and stretch.
- **Cheap where it counts.** The sea bed, the pond bed and the forest floor are painted once at one canvas pixel per cell and scrolled natively by the browser. Only a window around the view is redrawn, and plants are drawn as batched runs of rectangles. On slow devices the finishing touches drop out before the frame rate does.
- **Pixel art made in code.** Sprites are character maps, sketched and previewed with a pixel-art tool, then drawn with no smoothing so every art pixel stays square.

Measured in headless Chromium at a 1440 × 900 view, on a page 6000 px tall:

| | One simulation step | One frame of drawing |
|---|---|---|
| Reef | ~1.2 ms | ~2.6–3.0 ms |
| Pond | ~0.7 ms | ~2.3–2.7 ms |

The pages also respect the performance panel (quality tier and a 30/60 fps cap), and stop animating while the tab is hidden.

### The 3D worlds

Deep space, the sky islands and the hot pot are real 3D scenes rendered as pixel art, after [cobanov/pixelart-gaussiansplat](https://github.com/cobanov/pixelart-gaussiansplat).

- **Everything is a cloud of discs.** Every surface (a planet, a dragon's scales, a slice of beef) is built from thousands of small flat discs, each with a position, a direction, a material and a shade. Light that glows (nebulae, steam, a tractor beam) is a second cloud of soft points.
- **Three passes in WebGL2.** The discs are drawn at twice the art resolution, lit by the sun (or the lamp over the pot), each writing a material and a shade from a hand-picked colour ramp rather than a blended colour. Glows are added on top. A last pass turns each 2 × 2 block into one art pixel by vote, shades edges a step lighter or darker in their own colours (never with an outline), and snaps the background to a small palette with an ordered dither. Every pixel is a real palette colour, so it reads as hand-made pixel art rather than a blurry downscale.
- **A camera that scrolls with the page.** The content sits at one depth and scrolls exactly with the scene there; deeper things scroll slower, and the mouse leans the camera, which is what makes it feel 3D.
- **Behaviour on the CPU, drawing on the GPU.** Each scene is built once in a Web Worker; creatures, events and the hot pot's cooking then move whole bodies (position, rotation, squash) each frame, and the shaders do per-disc motion like antennae wobbling, beef curling and sauce sloshing. The hot pot's broth isn't geometry at all: the last pass paints it, with its oil, bubbles and ripples, wherever no food is.

## Run it locally

You'll need [Node.js](https://nodejs.org/) 20 or newer.

```sh
git clone https://github.com/EvanDongChen/PortfolioSite.git
cd PortfolioSite
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server on port 3000. |
| `npm run build` | Builds the site into `dist/`. |
| `npx tsc --noEmit` | Type-checks (Vite doesn't). |
| `npm run deploy` | Builds and publishes to GitHub Pages. |

Pushes to the `update` branch also deploy automatically through GitHub Actions.

> [!TIP]
> In development, add `?pond-main` or `?shrine-main` to the URL to run the pond or the shrine forest on the main thread, where you can reach it from the console as `window.__pond` or `window.__shrine`. The 3D worlds are always reachable there, as `window.__space`, `window.__sky` and `window.__hotpot`.

## Project structure

```
├── index.tsx              picks the page: reef, pond, shrine forest, deep space, sky islands, hot pot, a flat theme or aquarium
├── pages/PixelApp.tsx           the reef page
├── pages/PondApp.tsx            the pond page
├── pages/ShrineApp.tsx          the shrine-forest page
├── pages/SpaceApp.tsx           the deep-space page
├── pages/SkyApp.tsx             the sky-islands page
├── pages/HotpotApp.tsx          the hot-pot page
├── pages/GoldenApp.tsx          the golden channel
├── pages/MoonApp.tsx            the full moon
├── pages/HeistApp.tsx           the phantom heist
├── pages/App.tsx                the aquarium page
├── components/            page content, buttons, panels, and the canvas hosts
├── contexts/              theme and performance settings
├── data/portfolio.ts      projects, experience, education and skills
├── lib/
│   ├── pixelOcean*.ts     the reef: simulation, renderer, sprites
│   ├── reefEngine.ts      runs the reef (in reefWorker.ts where possible)
│   ├── pond*.ts           the pond: simulation, renderer, sprites, engine, worker
│   ├── shrine*.ts         the shrine forest: simulation, renderer, sprites, engine, worker
│   ├── space*.ts          deep space: scene builder, aliens, events, WebGL renderer, worker
│   ├── sky*.ts            the sky islands: scene builder, dragons, critters, folk, events, renderer, worker
│   ├── hotpot*.ts         the hot pot: scene and ingredients, cooking and chopsticks, events, sauce bar, renderer, worker
│   ├── pageTransition.ts  the wave of pixel blocks between pages
│   └── adoption.ts        your adopted creature, kept in localStorage
├── styles/pixel-theme.css        the pixel UI (fonts, 9-slice frames, cursors)
├── styles/pond-theme.css         the pond's colours and lettering over it
├── styles/shrine-theme.css       the shrine's colours and lettering over it
├── styles/space-theme.css        deep space's colours and lettering over it
├── styles/sky-theme.css          the sky's colours and lettering over it
├── styles/hotpot-theme.css       the hot pot's colours and lettering over it
├── styles/golden-theme.css, moon-theme.css, heist-theme.css   the flat themes, each a look of its own
└── public/images/         project thumbnails (960 px .webp)
```

## Adding a project

1. Put the thumbnail in `image-originals/` and a 960 px-wide `.webp` copy in `public/images/`. `scripts/optimize-images.mjs` converts PNG and JPG files in `public/images` to `.webp`.
2. Add an entry to the `projects` list in `data/portfolio.ts` with a `title`, `description`, `image`, `tags`, `codeUrl`, a `genre` (`game`, `art` or `app`: its tab in the flat themes) and an optional `linkLabel` (defaults to "View Code").

## Archived theme: the aquarium

<img src="docs/media/aquarium.png" alt="The aquarium theme" width="720">

The original page, from before the pixel worlds: smooth, full-colour fish that school, dart, form conga lines, get curious about food and pair up to breed. Drop fish food (or love food), grab and carry fish, open the fish tank, and follow the built-in tutorial. It's no longer on the page switch, but you can still open it from the settings panel.

## Credits

- Pixel fonts: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) and [VT323](https://fonts.google.com/specimen/VT323) (SIL Open Font License); [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [Jersey 15](https://fonts.google.com/specimen/Jersey+15) on the pond and [DotGothic16](https://fonts.google.com/specimen/DotGothic16) in the shrine forest, [Titan One](https://fonts.google.com/specimen/Titan+One) in deep space, [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) in the sky and [Bungee](https://fonts.google.com/specimen/Bungee) and [Bungee Inline](https://fonts.google.com/specimen/Bungee+Inline) in the hot pot; [Abril Fatface](https://fonts.google.com/specimen/Abril+Fatface), [Philosopher](https://fonts.google.com/specimen/Philosopher) and [Overlock](https://fonts.google.com/specimen/Overlock) in the golden channel, [Inter Tight](https://fonts.google.com/specimen/Inter+Tight), [Michroma](https://fonts.google.com/specimen/Michroma) and [Rosario](https://fonts.google.com/specimen/Rosario) in the full moon, and [Anton](https://fonts.google.com/specimen/Anton) and [Alfa Slab One](https://fonts.google.com/specimen/Alfa+Slab+One) in the phantom heist (all SIL Open Font License); body text in [Poppins](https://fonts.google.com/specimen/Poppins).
- All creatures, plants and scenery are original pixel art. The 3D worlds' rendering is after [cobanov/pixelart-gaussiansplat](https://github.com/cobanov/pixelart-gaussiansplat).
- The flat themes are fan tributes to the look of ATLUS's Persona 3, 4 and 5, with original artwork throughout and nothing taken from the games.

<div align="center">
<br>
Made by <a href="https://evanchen.info">Evan Chen</a> · <a href="https://github.com/EvanDongChen">GitHub</a>
</div>
