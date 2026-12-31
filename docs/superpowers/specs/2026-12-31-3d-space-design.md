# 3D: clips in space, a camera, and 3D objects

Status: **approved; stages 0 and 1 (checks, cards) are done on Linux; Windows is pending (`docs/checks/space-webgl.md`).** WebKitGTK has no WebGL2 in a worker, which goes to the owner before stage 4. Stages 2 to 5 are pending, each with its own plan. Written 2026-12-31.

Prototype: [3D clips prototype](https://claude.ai/artifact/WNq3q6Uv3ETacePNUeyKQ7) (throwaway: none of its code is kept). It shows how this should feel. Where it and this document differ, this document wins.

## Why

Motion graphics here are flat. The owner wants depth, perspective and camera moves, as in After Effects, Blender and web tools like HyperFrames, and real 3D objects next to video and text.

What the owner asked for, in the order it came up:

- Three.js objects and our own GPU warp together. Web pages (HTML, CSS) as clips are left out for now.
- A camera move must show the object's **real** sides, not a tilted picture of it.
- While paused, nothing moves except the point of view. An object moves only when its transform changes or the timeline plays.
- The camera that makes the video and the view used to look around must be two separate things, "as other editors", so it is always clear which is which.
- Import `.obj` and `.fbx` models.
- A page of its own for 3D, with a tab in the top bar like Edit, Sound and Export.
- No loose constants and no duplicated code.

## Goals

1. Any picture clip can turn, tilt and move in depth, with keyframes.
2. A camera clip on the timeline decides what the video shows. It can be keyed, trimmed and cut like any clip.
3. A free view to look around while editing, which never changes the video.
4. Clips that are real 3D objects, drawn with Three.js from the same camera: imported models, ready objects and code.
5. An agent can do all of it, on the same project.

**It fails, even if it works, when:**

- a project without 3D changes in any way: one different pixel, a slower preview, or a new step to make a normal video;
- somebody can't tell whether they are moving the camera or their own view;
- the box, the clicks and the picture disagree about where a tilted clip is;
- opening somebody else's project can harm the computer or leak data.

**Not in this version** (each can be added without redoing this):

- cards crossing through each other or through an object; shared lights and shadows between clips;
- thick 3D text; editing a model's shape, bones or materials one by one;
- web pages as clips; depth of field; motion blur;
- motion paths in depth: a path stays on the clip's flat plane;
- a nested composition opening up into the outer space: it is one flat card outside.

## Words

- **Card:** a picture clip placed in space. It has no thickness.
- **Object:** a clip drawn by Three.js, with real sides.
- **Space:** what one camera sees: the clips under it.
- **Viewpoint:** a place to look from. The camera clip gives one; the free view is another.
- **Rest viewpoint:** straight in front, where a card with no turn, tilt or depth looks exactly as it does today.

## Approaches

|                                                                                | What                                                                                         | Trade-off                                                                                                           |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **A. GPU warp for cards, Three.js for objects, one shared viewpoint** (picked) | Our own WebGL2 step places finished pictures; Three.js draws only object clips, in isolation | Keeps today's masks, blending, grades and transitions. Whole clips are ordered by depth, so nothing crosses through |
| B. Everything in one Three.js scene                                            | Video, text and objects as meshes                                                            | Crossing and shared light come free, but blend modes, masks, transitions and color would all be rebuilt around it   |
| C. Web pages as clips, rendered by Chrome                                      | HTML, CSS and JS to a video file                                                             | Needs Chrome installed and a wait after each edit. The owner left it out                                            |

The owner picked A after using the prototype, knowing that clips pass in front of and behind each other but don't cross or share light. The prototype's first version drew objects on a flat card, and its second kept two copies of the camera math with opposite signs. Two rules below come from that: objects are always drawn from the viewpoint, and the math lives in one place.

## How it works for a person

### Turn, tilt and depth

The Video tab gets a **3D** section after Transform, for every picture clip:

| Field         | Meaning                                              | Range                        |
| ------------- | ---------------------------------------------------- | ---------------------------- |
| Turn          | about the vertical axis, like a door                 | degrees, wraps like Rotation |
| Tilt          | about the horizontal axis, like a page lying back    | degrees, wraps               |
| Depth         | away from the viewer (positive) or closer (negative) | output px, ±100,000          |
| Ignore camera | the clip stays flat on the screen, as today          | off by default               |

**Ignore camera** comes with the camera (stage 2): without one it would do nothing.

Turn and tilt go about the clip's pivot. All but the switch take keyframes. On the canvas, the selection box gets a **turn handle**: dragging it sideways turns, up and down tilts, and Shift snaps to 15°. Every existing handle keeps working on the tilted picture.

In the Animation tab, new presets use these values: **Flip**, **Swing** and **Lean** for In and Out, and **Sway 3D** and **Turntable** for Loop.

### The camera

**Add camera** sits in the timeline's add menu. It adds a camera clip on a new video track, from the playhead to the composition's end. The track goes above all pictures but under tracks that hold only subtitles.

- **A camera sees the video tracks under it.** Put a title on a track above the camera and it stays flat on the screen. With two cameras on different tracks, each clip is seen through the nearest one above it.
- **Two camera clips one after the other are a cut.** Outside a camera clip, the video looks as it does with no camera.
- **Nearer things go in front** among the clips a camera sees. Without a camera, track order decides, as today, even for clips with depth.
- A new camera at rest leaves flat clips exactly as they were: clips on the same plane keep their track order. Clips that already have depth start being ordered by it, so a title pushed back behind a video goes behind it. Adding the camera says so when it happens.

Its fields, all keyable:

| Field           | Meaning                               | At rest            |
| --------------- | ------------------------------------- | ------------------ |
| Aim X, Y, Depth | the point it looks at and goes around | the frame's center |
| Around          | degrees round the aim point           | 0                  |
| Above           | degrees over it, −89 to 89            | 0                  |
| Roll            | degrees about its own axis            | 0                  |
| Distance        | × the rest distance, 0.05 to 20       | 1                  |
| Lens            | vertical angle of view, 10° to 100°   | 40°                |

The rest distance follows the lens, so changing only the lens makes the perspective stronger or weaker without resizing what is at the aim point.

**Moves** (Orbit, Push in, Pull out, Fly past, Rise) write ordinary keyframes over the camera clip, so they can be edited afterwards. Applying one replaces the keys of the fields it moves, as one undo step.

### The 3D page

A new tab, **3D**, between Edit and Subtitles. It is where the space is built, and the only place with a free view. **Edit always shows the video**, so what is seen there is never in doubt.

```text
+----------------+-------------------------------------+----------------+
| In the space   | [Free view | Camera view]           | Selected item  |
|  Camera 1      |                                     |  3D: Turn,     |
|  Title         |      the space, the red camera      |  Tilt, Depth   |
|  Robot.fbx     |      and the floor grid             |  or the camera |
|  Beach.mp4     |                     +-------------+ |  or the object |
| Add            |                     | The video   | |                |
|  Models        |                     +-------------+ |                |
|  Ready objects |                                     |                |
+----------------+-------------------------------------+----------------+
| the timeline: video tracks only                                       |
+-----------------------------------------------------------------------+
```

- **In the space:** the cameras and pictures at the playhead, in depth order, each under the camera that sees it. A click selects. Under it, what can be added: a camera, the project's models and the ready objects.
- **Stage:** opens in Free view when the composition has a camera, otherwise in Camera view.
- **Right:** the inspector's own sections for the selected clip.
- **Bottom:** the same timeline as Edit, with video tracks only.

|                      | Free view                                                                   | Camera view                                 |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------- |
| Shows                | the whole space, a floor grid and the camera drawn in red with what it sees | exactly the video                           |
| Dragging a picture   | moves the clip                                                              | moves the clip                              |
| Dragging empty space | moves only your view                                                        | moves the camera                            |
| Wheel                | closer or farther                                                           | closer or farther, by the camera's Distance |
| Middle-drag          | slides your view                                                            | slides the camera's aim                     |
| In exports           | never                                                                       | yes                                         |

- In Free view a small window always shows the camera's picture and says "This is the video".
- The stage's border and a label say which view is on, in words as well as color.
- Moving the camera makes one undo step on release, and a key at the playhead for fields that already have keys. With no camera at the playhead, Camera view moves nothing and offers Add camera.
- The free view is view state, like zoom: not in the project, not in history. It is kept per composition until the app closes. **Look from the camera** puts it where the camera is.

In Edit, a clip in space keeps its box, its turn handle and its 3D section, and the camera is a clip on the timeline with its fields in the inspector. Dragging on Edit's preview never moves the camera.

Tools that draw or type on a clip's own flat surface (typing in a text, masks, auto masks, drawing or editing a path, picking clips for a path) stay in Edit. While they are active the preview shows the composition **flat**, with the note "Shown flat while you edit". These tools stay unchanged, and leaving them brings the space back.

The page's look is drawn as a prototype in `docs/prototype/designs/`, like the other pages, and the owner approves it before stage 3 is planned.

### 3D objects

An object is a clip like any other: it moves, scales, turns and takes keyframes, In, Out and Loop. There are three ways to get one:

- **A model file:** `.obj`, `.fbx` or `.glb`, imported like a video. It shows in the media library with a picture of itself, in bins, and can be dragged to a timeline.
- **A ready object:** Knot, Ring of particles, Bar chart, Coin and Blocks. They hold still until their Speed, 0 at first, is raised.
- **Code**, written by a person or an agent.

**A model** is centered and fitted in the clip's box when it is added. Its panel has:

| Field     | For                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Up axis   | Y or Z, for files that come in lying down. Guessed from the file when it says                            |
| Material  | the file's own, or one plain color                                                                       |
| Light     | how strong the built-in studio light is, and the direction it comes from                                 |
| Animation | which of the file's animations plays, or none, with its speed and whether it repeats (`.fbx` and `.glb`) |

`.glb` wasn't asked for. It is here because it is the format Three.js reads best, it keeps textures in one file, and it costs only one more loader.

Pictures beside the model are found by themselves: an `.obj`'s `.mtl` and the textures that it or an `.fbx` names, looked for by name in the model's folder and the folders inside it. A missing one is named in the panel, with a way to locate it, and the model shows in plain gray there meanwhile. A file Three.js can't read (an `.fbx` older than version 7, for instance) fails at import with what to do: save it again as `.glb` or a newer `.fbx`.

In the inspector, a ready object or a code clip shows its **settings** (color, speed, values), and code has a folded **Code** section with a Run button and the last error.

## How it works inside

### One place for the math

`project/logic/space.ts`, next to `clipPlacement`, is the only code that knows where something in space lands. Everything else asks it: the engine, the canvas tools, the camera drawing and Three.js.

- **World:** x right, y down, z away, in output px, with the origin at the frame's center. The flat frame is the plane z = 0.
- **A card:** the plane its flat placement lies on, turned about its pivot (tilt first, then turn), then moved by its depth. The flat placement is still `clipPlacement` with everything it does today: fit, scale, stretch, rotation, flip, pivot, path and motion.
- **A viewpoint:** `{ aim, around, above, roll, distance, lens }`.
- **What it gives:** the matrix from a clip's flat frame to the screen and back; whether a card is at rest; the view and projection matrices for Three.js; and a world point on the screen.

At the rest viewpoint, a card with no turn, tilt or depth gives the identity, and the caller takes today's path. CLAUDE.md rule 23 is extended to say this.

### Data

- `Clip.space?: { turn, tilt, depth, ignoreCamera }`: a new shared group, owned by the new `space` module. Missing means flat, and values back at rest remove it, as `transform` does.
- The camera is an element, kind `camera`: no source, no picture, video tracks only, no shared groups. Its fields are its own `props`.
- An object is an element, kind `object`: video tracks only, supports `transform`, `composite`, `follow` and `space`. Its props are `size`, its `builder` (the model viewer, a ready object or code), that builder's `settings`, and `code` when it has it.
- **A model file is a media asset** of a new kind, `model`, so importing, bins, metadata, missing files and relinking work as they do for video. The clip points at it with `mediaId`. Code that takes `mediaId` to mean "a file a media element plays" (`hasMedia` in the engine, probes, proxies, export's masters) has to ask for the kind.
- `MotionField` gains `turn`, `tilt` and `depth` (added to the clip's own; `depth` is a share of the frame's height). `motion.convert` turns them into keys like the others.

No migration: a project without these fields is a flat one.

Other commands that must know about it:

| Where                                  | What                                                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Resize a composition with `scale`      | `depth`, the camera's aim and their keys scale like `x` and `y` (by the smaller factor for depth)                                |
| Transitions                            | refused on camera clips. Between two cards each picture is warped first, then mixed; the pair sorts at the incoming clip's depth |
| Group into composition                 | a camera moves only if selected; otherwise the group is seen by the outer camera as one card                                     |
| Masks                                  | refused on object clips (`mask.not_picture`): they have no flat picture                                                          |
| Split and trim                         | an object keeps its time (see the contract)                                                                                      |
| Bookkeeping that lists a clip's fields | copy, paste, split, duplicate, reset and undo treat `space` like `transform`                                                     |

### Drawing a card

The engine draws effect clips on a surface of their own today (`ClipMixer`): the size of the clip's box, with room around it, also outside the frame. A card uses the same surface, with one more step at the end:

1. Draw the clip flat, as today: levels, grade, masks, motion's masks and effects.
2. **Warp** that surface to the screen with the clip's matrix, on the engine's `GpuRunner`. The shader finds, for each screen pixel, which point of the flat picture shows there. Edges are smooth, a small far card doesn't shimmer, and what is behind the viewer isn't drawn.
3. Cut it with the track matte, on the screen. The matte track's own pictures are drawn like any others: under the camera they are seen through it, so video inside letters and the letters move together. Matte tracks take no part in the depth order.
4. Land it with its blend mode and opacity, as today.

- **Sharpness:** the flat surface is drawn as large as the card gets on screen, up to twice its flat size and never past the runner's largest texture. The live preview keeps its cap.
- **Unchanged pictures stay on the GPU.** Sending pictures was the whole cost in the prototype: keeping the unchanged ones took it from 21 to 60 frames a second. A surface is reused when nothing that draws it changed: a still image, a solid, or text or a sticker that isn't moving by itself. Turning, moving in depth or moving the camera never redraws a surface.
- **A flat clip never comes here.** At rest it takes today's path, so nothing changes for it.
- **Matte and effects:** today the matte cuts before motion's effects, and on a card it cuts after them. A clip uses the card's order for its whole length when it is under a camera it doesn't ignore, or has any value or key in space, even at the moments it is at rest. So the look never jumps in the middle of a clip.
- **No WebGL2:** the clip is drawn flat in the live preview, and the user is told once. A capture or an export fails with that message, as grades do.

### Order

Each camera's tracks are sorted far to near; a track at one moment is one picture (or one transition). Comparing centers alone is wrong: two cards on the same plane would swap as the camera turns. So:

- a card goes behind another when it lies wholly on the far side of the other's plane, seen from the viewpoint;
- cards on the same plane (within half a pixel), cards that cross, and circles where each is in front of the next keep track order;
- an object counts as a plane through its center, facing the viewer;
- a clip that ignores the camera stays at its track's place, and what is under it never comes over it.

### Views

- `PreviewPictureApi` gains the free viewpoint and the camera window's canvas. Like bypass and compare, they reach **only the live engine**: nothing the user looks at can leak into a capture or an export. `captureAt` takes a viewpoint of its own as an explicit option, for agents; `createRenderer`, which exports use, has none.
- With a free viewpoint, the live engine draws the frame twice: from the camera for the window, and from the free view for the stage. Frame reads (scopes, pickers) use the camera's.
- `PreviewPictureApi` also gains a "draw flat" request, held by an owner like `takeCanvas`, for the tools listed above.
- The camera drawing and its lines are a `previewOverlays` contribution, moved by hand each frame, never through React. The floor grid is drawn by the engine under the pictures, only in a free view.

### Canvas tools

- `VisibleLayer` carries the clip's matrix. The selection box is drawn from its projected corners, one box for flat clips and cards, so its handles keep their size on screen by themselves.
- For scale, stretch and rotate, a pointer is brought **onto the clip's flat plane** first. From there the math is today's, since all three go about the pivot. A pointer that misses the plane (the card seen from its edge) leaves the gesture where it was.
- **Moving** changes only `x` and `y`, which slide the card along the frame's axes and not along its own tilted surface. So the pointer is followed on the plane through the pivot that is parallel to the frame: the point grabbed stays under the pointer. Seen nearly from the side, where that plane can't be read, only the axis that can still be seen moves. Depth is changed in the panel.
- The **pivot's crosshair** hides on a card that is turned or tilted, because moving it would also move the axis it turns about. Its fields in the panel still work, and move the picture as they do today.
- Picking follows the drawing order, so a click takes what is seen in front. A card seen from its edge can still be selected on the timeline.
- Every other user of `clipPlacement` on the canvas either goes through the same function (tint's picker, the subtitles page's picking) or works while the space is drawn flat (listed above). Motion's trail hides for a clip in space.

### Drawing objects

**One host for every object.** It takes a builder, its settings, a time and the matrices, and gives back a picture. The model viewer and the ready objects are builders written against the same contract as anybody's code; they differ only in being ours, and in that the model viewer is also given the loaded `model`. So there is one way to load, draw, stop and time an object.

**The code's contract**, shown to people in the Code section and to agents by a tool:

```js
// Runs once. The space is a cube from -1 to 1 on each axis, y up; it is the clip's box.
// Given: THREE, scene, settings, random (seeded, the same every time).
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.7, 0.2, 24, 80),
  new THREE.MeshStandardMaterial({ color: settings.color }),
);
scene.add(ring, new THREE.HemisphereLight("#ffffff", "#334455", 3));
// Draws one moment. Seconds since the object started; never read a clock.
return (time) => {
  ring.rotation.y = time * settings.speed;
};
```

- The code gets **no camera**. The engine gives the host the matrices from `space.ts`, which hold the clip's transform, its place in space and the viewpoint. Moving the camera therefore shows the object's real sides, and an object under no camera is seen from the rest viewpoint.
- **Cutting an object doesn't restart it.** Splitting it or trimming its start keeps its time going, so a cut never changes the picture. The clip stores where its time began (`animationOrigin`, which splits already set for clips with keys, is set for objects too).
- `size` is the cube's side in output px, by default two thirds of the frame's shorter side.
- `settings` is a list of `{ id, label, kind: color | number | text | switch, value, min?, max?, step? }`. Changing one builds the scene again; a drag sends only the latest value. Settings can't be keyed in this version: motion inside the object is the code's, by time.
- The same time and settings must give the same picture. `Math.random` and clocks are replaced with fixed ones.

**Isolation.** The app has no content policy today (`csp: null`), and its local media and MCP servers listen on this computer, so this code must not reach the network at all, localhost included.

- It runs in a Web Worker, made inside a sandboxed frame with an origin of its own and a policy that allows no connections. It has no app, file, network or Tauri access; what goes in is code, settings, times and matrices, and what comes out is pictures and messages.
- Three.js is bundled with the app and handed to the worker, loaded only when a project has an object; a loader, only when a model needs it.
- An object that doesn't answer in 2.5 s (15 s the first time) is stopped. The clip shows a "Code stopped" card, the inspector says why, and it stays stopped until its code changes or Run is pressed. Other objects start again on their own.
- **Models are data, not code**, so they never ask for permission. They are still read inside the worker: the app hands it the file's bytes and its textures, and the worker opens nothing itself. A file over the size limit asks before it is loaded, and the limit is in `objectConfig`.
- Three.js's loaders for `.obj`, `.mtl`, `.fbx` and `.glb` come with it (MIT licence). In the version looked at (0.188), the `.fbx` and `.mtl` loaders read textures through the page's `<img>`, which a worker doesn't have, and the `.fbx` one also reads the window's size. The host gives them a texture loader made on `createImageBitmap`, and that size.
- **Code from elsewhere asks first.** A shader can freeze a graphics card even inside a worker, so code not written on this computer doesn't run until the user allows it, once per project, after a notice that names the clips. What was allowed is remembered in the app's data, by the code's content, never in the project. An agent can write and run code here, but can't give this permission.

**Timing.** A frame with objects waits for their pictures of that exact time and viewpoint, then paints everything together. In the live preview, if they take longer than 50 ms, the last whole picture stays on screen and the clock goes on. Captures and exports always wait, and fail with the clip's name and reason if an object can't draw.

**Effects:** In, Out and Loop masks and effects run on the object's box on the screen. Its blend mode and opacity work as usual. Grades on a clip don't apply, as with text; the composition's grade does.

### Modules

| Module         | Tier    | Holds                                                                                                                      |
| -------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `project`      | core    | `logic/space.ts`, the `Clip.space` type, the new motion fields, the `model` media kind                                     |
| `preview`      | core    | the warp on `GpuRunner`, depth order, viewpoints, the camera window, pictures that arrive later                            |
| `media`        | core    | importing models and finding their textures, their picture in the library, streaming their bytes                           |
| `transform`    | feature | the box, picking and gestures on a tilted picture                                                                          |
| `space` (new)  | feature | the `space` group and its section, the `camera` element, moves, the 3D page, the camera drawing, their commands and tools  |
| `object` (new) | feature | the `object` element, the isolated host, the model viewer, ready objects, the Code section, permission, commands and tools |
| `motion`       | feature | the 3D presets                                                                                                             |

`space` and `object` use only public APIs. `object` gets its matrices through what `draw` and `ready` are given, so a plugin could add another renderer the same way. `object` puts its lists on the 3D page through a point that `space` owns, so `space` works without it.

### Constants and shared code

- **Every number has one home:** `spaceConfig` for ranges, rest values, drag speeds, the grid and the camera drawing; `objectConfig` for timeouts, sizes and limits; `previewConfig` for the warp and the depth order. The numbers in this document are their first values, and nothing else repeats them. Ranges that already exist are reused: angles come from `transformConfig.rotation`, offsets from `transformConfig.offset`.
- **The worker's code is built from the app's own TypeScript**, so it imports `objectConfig` and its types like any file. No constant, type or formula is copied into a string.
- **What is reused, not written again:**

| Need                                        | Use                                                                                                       |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Where a flat picture sits                   | `clipPlacement`                                                                                           |
| A surface for one clip, with room around it | `ClipMixer`                                                                                               |
| Running shaders                             | `GpuRunner`                                                                                               |
| Dragging, scaling and turning on the canvas | `transform`'s gestures, `SelectionBox`, `useLayerMoves`                                                   |
| Camera, card and object panels              | element properties and `PropertyPanel`; an object's settings through `OptionFields`, as motion presets do |
| Keys, curves and camera moves               | `keyframe`'s commands and `animation`'s one way to write keys                                             |
| The page's stage and timeline               | `PreviewStage` and `TimelinePanel` with a scope of its own                                                |
| Missing model files                         | the relink dialog media already uses                                                                      |

- Angle fields and their wrap are declared once and used by Rotation, Turn, Tilt, Around and Roll. The code that draws a clip on its own surface serves both effects and cards. If a stage finds a second copy of something, it is merged in that stage, and each stage's review looks for loose constants and repeated code.

### For agents

| Tool                                            | Does                                                                         |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| `element_set_props`, `keyframe_*`, `motion_set` | turn, tilt, depth and every camera field; an object's settings, without keys |
| `space_add_camera`                              | adds a camera clip, as the button does                                       |
| `space_list_moves`, `space_apply_move`          | the camera moves                                                             |
| `media_import`, `timeline_add_clip`             | a model file, as with a video                                                |
| `object_list`, `object_add`                     | the ready objects, or one from code                                          |
| `object_set_code`                               | changes the code; answers whether it ran, or the error with its line         |
| `object_guide`                                  | the contract above, with an example                                          |
| `preview_capture_frame` with `viewpoint`        | looks at the space from anywhere: the agent's own free view                  |

A capture without `viewpoint` is always the video. One with it shows the space from there, without the grid or the camera drawing.

## Stages

Each stage works on its own, is checked in the app, and gets its own plan.

**0. Checks on real webviews.** Nothing else starts before the first two rows are known. Results go in `docs/checks/space-webgl.md`.

| Check                                                                                                            | If it fails                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Four 1080p cards, two of them playing video, hold 30 frames a second in the preview on the owner's Linux machine | lower the preview's size while playing, and say so in the design                                                                                              |
| A warped card is sharp and smooth-edged in WebKitGTK, also in a capture and an export                            | fix before stage 1                                                                                                                                            |
| A worker inside a sandboxed frame can draw with WebGL2 and hand over its pictures, on WebKitGTK and WebView2     | back to the owner before stage 4 (models could still be drawn without a worker, since they carry no code): without a worker, code that hangs can't be stopped |
| That worker can reach neither the internet nor localhost                                                         | same                                                                                                                                                          |
| A textured `.fbx` with an animation, an `.obj` with its `.mtl`, and a `.glb` load and draw inside that worker    | the format that fails goes back to the owner: convert it at import, or leave it out                                                                           |

The checks are one small page, run in WebKitGTK's own `MiniBrowser` (the webview Tauri uses) and in Edge on Windows (WebView2's engine), so they don't open the app. The owner allows each run on this computer, one at a time, and opens the page on Windows.

1. **Cards (built):** `space.ts`, the group and its section, the warp, picking and gestures, the turn handle, the 3D presets, and drawing flat for the tools that need a flat picture, with the note "Shown flat while you edit".
2. **Camera:** the element, spaces and order, moves, agent tools.
3. **3D page:** the page and its tab, free view, the camera window, the camera drawing, the grid, moving the camera by dragging, `viewpoint` in captures.
4. **Models:** the host and its isolation, the `model` media kind, importing and relinking, the model viewer, the library picture.
5. **Ready objects and code:** the contract for code, permission, the Code section, the ready objects, agent tools.

## How we know it's right

Tests, only where the rules allow them:

- **One math:** a clip's corners from `space.ts` and the same points through the matrices given to Three.js land on the same pixel, for many viewpoints. This is the bug the prototype had. It runs in Node: Three.js math needs no graphics card.
- **There and back:** a screen point brought onto the plane and out again is the same point.
- **Order:** cards on one plane keep track order from every viewpoint; a clearly farther card is behind.
- **Models:** the texture names in an `.mtl` and an `.fbx` are found next to the file, whatever the slashes and letter case.
- **Document:** `space`, camera fields and moves undo in one step, and motion's new fields convert to keys that play the same.

In the app, at the end of each stage:

- a project without 3D exports identical frames before and after (`framemd5`, as the levels check did);
- while paused, moving the free view changes no pixel of the camera window, and the camera window equals a capture;
- a preview frame and the exported frame agree;
- code that loops forever, and code that calls `fetch`, are stopped without hurting the preview.

## Left to the builder

Names of functions and files inside a module, shader details, how surfaces are keyed and dropped, the look of the turn handle and camera drawing (within the design system), exact preset values, the drag speeds, and the ready objects' code.

## Calls made while writing, to check

These weren't discussed. Each is a proposal.

1. **A camera sees the tracks under it.** This keeps titles and subtitles flat by putting them above it.
2. **Ignore camera** exists for backgrounds, which sit under the camera but shouldn't move.
3. **Without a camera, depth doesn't reorder clips.** Otherwise pushing a title back would hide it behind the video under it.
4. **Code from someone else's project asks before it runs.**
5. **Object settings can't be keyed yet**, and masks don't work on objects.
6. **Models come before code objects**, since they need no permission and most people will want them first. `.glb` is added to `.obj` and `.fbx`.
7. **Text, mask and path tools show the space flat while in use**, instead of being rebuilt to work tilted.
8. **Dragging a card moves it sideways and up or down only**, never in depth, and the pivot's crosshair hides on a tilted card.
9. **Cutting a 3D object keeps its motion going** instead of starting it again.
10. **The free view lives only on the 3D page.** Edit always shows the video, and dragging there never moves the camera.
11. `CLAUDE.md` changes: the v1 scope adds 3D space, a camera and Three.js objects; rule 23 covers `space.ts`; the points list gains the 3D page's; the module lists gain `space` and `object`. `docs/motion-graphics.md` moves 3D up from "Last", ahead of text animation.
