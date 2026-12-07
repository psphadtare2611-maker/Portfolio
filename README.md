# Paras Phadtare — 3D Scroll Portfolio

My personal portfolio: one continuous, scroll-driven 3D camera move that starts behind a race car in a tunnel,
flies out through a city, and pulls back until the whole city turns out to be a model on a living-room table.
Floating glass windows then rise above it to show my projects.

Every 3D object on the page is generated in code with Three.js. There are no model files, no textures to
download and no UI framework.

![Hero: a race car in a lit tunnel with the title Paras Phadtare](docs/screenshots/hero.jpg)

<p>
  <img src="https://img.shields.io/badge/Three.js-r187-000000?logo=threedotjs" alt="Three.js r187" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/3D%20assets-none%2C%20all%20procedural-E5262C" alt="All procedural" />
</p>

## The scroll, start to finish

| | |
| --- | --- |
| ![Loading screen: a circuit drawn in red with a percentage](docs/screenshots/loader.jpg) | **Warm-up lap.** The loading screen draws the circuit as the site really loads. At 100% five start lights come on and go out, and the screen splits open onto the tunnel. |
| ![Camera passing close beside the car's bodywork](docs/screenshots/flight.jpg) | **Into the tunnel.** Scrolling moves the camera past the car's glossy bodywork and down the tunnel, then out onto the street and over the harbour. |
| ![The city as a miniature model on a table between sofas](docs/screenshots/miniature.jpg) | **The reveal.** The camera keeps pulling back until the city is a miniature on a coffee table in a dark room. |
| ![Project window showing the Heart Disease Prediction app with its stats](docs/screenshots/projects.jpg) | **Projects.** Glass windows rise above the model. Scrolling moves between projects, each with a real screenshot, results and links. |
| ![Skills section with a red track map and a list of skills](docs/screenshots/skills.jpg) | **Skills.** The same circuit becomes a track map. One lap of scrolling drives a car around it, and each sector lights up a group of skills. |
| ![Contact section with a tunnel of lights behind the email address](docs/screenshots/contact.jpg) | **Contact.** The start lights run again, then a hand-drawn tunnel drive plays behind the contact details. |

## Projects featured

| Project | What it is | Built with | Links |
| --- | --- | --- | --- |
| Mental Health Score Predictor | Predicts a student's mental health score from 12 lifestyle answers. R² 0.88 on test data. | Python, scikit-learn, FastAPI, JavaScript | [Code](https://github.com/psphadtare2611-maker/Mental-health-Prediction) |
| Heart Disease Prediction | Risk prediction from 11 clinical measurements. 87% test accuracy, five models compared. | Python, Flask, scikit-learn | [Live demo](https://heart-disease-prediction-mmd2.onrender.com) · [Code](https://github.com/psphadtare2611-maker/heart-disease-prediction) |
| Library Management System | Desktop app for books, borrowers and lending history, plus an offline Android version. | Python, Tkinter, SQL Server, Flutter | [Code](https://github.com/psphadtare2611-maker/Library-Management-System) |
| KTC Billing Software | Offline billing in English and Marathi, built for my shop, with 90 automated tests. | Python, PySide6, SQLAlchemy | Private, as it runs a real business |

## How it works

- **One shared circuit.** A single closed spline in [`src/circuit.js`](src/circuit.js) shapes the tunnel, the city's road, the skills track map and the loading screen.
- **Procedural modelling.** The car's body is lofted from smooth cross-sections, which is what gives it long, clean reflections. The city's buildings, trees and boats come from a seeded random generator, so it is the same city on every visit.
- **The camera path.** Sixteen keyframes in [`src/three/keys.js`](src/three/keys.js), joined with Hermite interpolation. Scroll position is eased before it drives the camera, so the motion stays smooth on any mouse or trackpad.
- **Rendering.** A post-processing chain with multisampling, bloom on the tunnel lights, and a light film grain and vignette. The car's reflections come from a small scene of tunnel lights baked into an environment map, and the city's shadows are rendered once instead of every frame.
- **Loading.** The 3D scene is built in stages and its shaders are compiled before the reveal, so the loading bar shows real progress and the first frame doesn't stutter.
- **Performance.** Each animation runs only while it is on screen. If a device can't hold a smooth frame rate, the site lowers its resolution, then turns off bloom. On an Intel Iris Xe laptop it measured 45–60 fps.
- **Fallbacks.** Visitors who turn off animations, or whose browser lacks WebGL2, get a plain, fully readable version of the page. If the 3D fails to download, the site falls back to that version instead of leaving a blank screen.

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

The site needs Vite to run, so opening `index.html` directly or with VS Code's Live Server shows a broken page.
To view a finished build instead:

```bash
npm run build
```

```bash
npm run preview
```

## Deploy

`npm run build` writes a static site to `dist/`. Paths are relative, so it works on a root domain or a
sub-folder such as GitHub Pages.

- **Vercel or Netlify:** import the repository. Use `npm run build` as the build command and `dist` as the output folder.
- **GitHub Pages:** publish the contents of `dist/`, for example with a GitHub Actions workflow that runs the build.

## Project structure

```text
index.html            Page content: hero, about, skills, experience and contact
public/shots/         Project screenshots shown in the windows
src/
  main.js             Scroll handling and start-up
  loader.js           Loading screen: warm-up lap, start lights and reveal
  bay.js              Floating project windows
  projects.js         Project text, results and links
  motion.js           Skills track map and contact tunnel
  circuit.js          The circuit shared by every scene
  style.css           Layout, type and the non-3D animation
  three/
    world.js          Renderer, lighting, post-processing and staged build
    keys.js           Camera keyframes
    track.js          Road maths and the sweep used to build roads and tunnels
    car.js            The race car
    tunnel.js         Tunnel walls and lights
    city.js           City, harbour, trees and boats
    room.js           Table, sofas and room
    textures.js       Textures drawn on canvas at load time
docs/screenshots/     Images used in this README
```

## Customising

| To change | Edit |
| --- | --- |
| Project text, results, links and screenshots | `src/projects.js`, images in `public/shots/` |
| About, skills, experience and contact | `index.html` |
| Colours, type and layout | `src/style.css` |
| The camera path | `KEYS` in `src/three/keys.js` |
| Skills track map and contact tunnel | `src/motion.js` |
| Loading screen and its timing | `src/loader.js` |
| Scroll length of the whole sequence | `.flight` height in `src/style.css` |
| How scroll is shared between the flight and the projects | constants at the top of `src/main.js` |

## Credits

- The scroll sequence is inspired by Simon Rico's [Lapz scrolling hero](https://dribbble.com/shots/25445307-Lapz-Website-Scrolling-Hero-Animation). No assets from it are used.
- Built with [Three.js](https://threejs.org/) and [Vite](https://vite.dev/). Type is [Inter](https://rsms.me/inter/), served from the `@fontsource-variable/inter` package.

## Contact

- Email: [psphadtare2611@gmail.com](mailto:psphadtare2611@gmail.com)
- LinkedIn: [Paras Phadtare](https://www.linkedin.com/in/paras-phadtare-573b152a3/)
- GitHub: [psphadtare2611-maker](https://github.com/psphadtare2611-maker)

No open-source license has been added, so all rights are reserved. The text, project screenshots and personal
details belong to Paras Phadtare.
