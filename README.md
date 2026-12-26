# Paceline

by Shadab

A forest driving game that runs in the browser. Twelve dead lanterns stand along one dirt road. Drive the loop, light them all, beat your time.

![Paceline title screen](docs/title.jpg)

The car, trees, ground, leaves, sky and sound are all made in code when the game loads. There are no 3D model files, image files or audio files. The whole game is one `index.html` of about 1 MB and it runs offline.

## Play

Open `index.html` in a browser with WebGL2.

| | Xbox controller | Keyboard | Touch |
|---|---|---|---|
| Steer | Left stick | A / D or arrows | Drag the slider |
| Gas, brake | RT, LT | W / S or arrows | Gas, Brake |
| Slide | A | Space | Slide |
| Camera | Y | C | Camera button |
| Look around | Right stick | Drag the mouse | Drag the screen |
| Back on the road | X | R | Reset button |
| Change the light | RB | L | Pause menu |
| Photo mode | View | P | Photo button |
| Pause | Menu | Esc | Pause button |

Graphics has three settings: Phone, High and Ultra. The game picks one for your device, and it lowers the resolution by itself if the frame rate drops.

## Build

```
npm install
npm run build
```

This joins the files in `src/` with three.js and writes `index.html`.

| File | What is in it |
|---|---|
| `src/00-core.js` | Noise, splines, mesh builder, fog and shadow shader edits |
| `src/01-textures.js` | Every texture, painted at load |
| `src/02-world.js` | Land, road, ground shader, sky |
| `src/03-flora.js` | Trees, ferns, rocks, grass, loose leaves |
| `src/04-car.js` | The car |
| `src/05-post.js` | Light shafts, depth blur, motion blur, bloom, colour |
| `src/06-drive.js` | Driving physics and sound |
| `src/07-main.js` | Cameras, lantern run, controls, menus |

## Credits

[three.js](https://threejs.org) (MIT). [Archivo](https://github.com/Omnibus-Type/Archivo) typeface (SIL Open Font License).
