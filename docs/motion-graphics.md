# Motion graphics: what we have and what is missing

Written on 2026-12-27. It compares Cloudy Clip with After Effects, Apple Motion, Cavalry, DaVinci Resolve Fusion and CapCut, to decide what to build and in what order. Our side comes from reading the code and READMEs; the app was not run.

## What makes a motion graphic excellent

- **Easing:** things speed up and settle instead of moving at a constant rate, sometimes with a small overshoot.
- **Staggered timing:** elements enter one after another, so the eye knows where to look first.
- **Hierarchy:** the most important element moves first and stands out by size, contrast or position.
- **Follow-through:** parts overlap and settle after the main move.
- **Consistency:** the same durations, curves, corners and strokes throughout.
- **Sound:** moves land on beats and effects.
- **Restraint:** each shot has one job.

A tool helps when these come out right by default. Our presets should already have good easing and stagger.

## How the percentage works

An estimate of how much of the feature a user has today, in five steps:

| %   | Meaning                                                 |
| --- | ------------------------------------------------------- |
| 0   | Nothing a user can use                                  |
| 25  | Only building blocks, or a workaround                   |
| 50  | Usable, with a big part missing                         |
| 75  | Works well, with the gaps listed                        |
| 100 | Covers what motion graphics needs; no gap worth listing |

## Animation

| Feature                 | Description                                        | We have it? | % done | What is missing                                                                                                                                           |
| ----------------------- | -------------------------------------------------- | ----------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keyframes               | Change a value over time                           | Yes         | 50     | Adding a property, typing values and nudging keys in the panel; keys on gradients, on a solid's size and on words                                         |
| Easing and curves       | Control how a move speeds up and settles           | Yes         | 50     | Easing into a key, not only out of it; a speed graph; zoom in the graph; curves between equal values, spring and steps in the app; saving your own curves |
| Looping keys            | Repeat an animation without copying keys           | Yes         | 75     | Looping before the first key and loops that keep adding up, in the app (agents have both)                                                                 |
| Motion paths            | Move a clip along a drawn curve                    | Yes         | 75     | Paths that animate; drawing the path itself into the picture                                                                                              |
| Transitions             | Animated change between two clips                  | Yes         | 75     | Using one at the start or end of a single clip                                                                                                            |
| Timing to music         | Land moves on the beat                             | Yes         | 100    | —                                                                                                                                                         |
| In / Out / Loop presets | One click makes a clip enter, leave or keep moving | Partly      | 25     | The presets, their panel and their data. Keyframes and curves exist; the prototype has a mockup                                                           |
| Stagger                 | Start many clips or keys one after another         | No          | 0      | A command that offsets the selected clips or keys by a set time and order                                                                                 |
| Automatic motion        | Wiggle, spring, sway and spin without keys         | No          | 0      | Everything                                                                                                                                                |
| Sound-driven motion     | A value follows the volume of the music            | No          | 0      | Everything                                                                                                                                                |

## Text

| Feature                | Description                                              | We have it? | % done | What is missing                                                                     |
| ---------------------- | -------------------------------------------------------- | ----------- | ------ | ----------------------------------------------------------------------------------- |
| Text styling           | Font, fill, gradient, outline, background, shadow        | Yes         | 75     | Styling single words; text boxes that wrap; vertical alignment                      |
| Titles, lower thirds   | Ready-made designs to drop in                            | Partly      | 25     | Animated designs, and ones made of several parts. We have 5 still styles            |
| Captions word by word  | The spoken word lights up or pops                        | Partly      | 25     | A time for each word, and the highlight animation. Subtitles and their styles exist |
| Text animation presets | Typewriter, pop, slide or fade by letter, word or line   | No          | 0      | Everything. Text is drawn a whole line at a time                                    |
| Text animators         | Build your own: pick the values, the range and the order | No          | 0      | Everything. The presets above should be made with this                              |
| Text on a curve        | Letters follow a path                                    | No          | 0      | Everything. The path data can be reused                                             |
| Counting numbers       | 0 to 1,000, percentages, timers                          | No          | 0      | A number value that can be keyed, with its format                                   |

## Shapes

| Feature            | Description                                         | We have it? | % done | What is missing                                                                         |
| ------------------ | --------------------------------------------------- | ----------- | ------ | --------------------------------------------------------------------------------------- |
| Masks              | A shape decides where a clip shows                  | Yes         | 100    | —                                                                                       |
| Track mattes       | One track cuts out another (video inside letters)   | Yes         | 100    | —                                                                                       |
| Gradients          | Color blends as a fill                              | Yes         | 75     | Animating them                                                                          |
| Shape morphing     | One shape turns into another                        | Partly      | 50     | Going between shapes with different points. Today only a mask's own points can be keyed |
| Shape clips        | Rectangle, circle, star, line, arrow or pen drawing | Partly      | 25     | A real shape clip with its own panel. Today it takes a solid with a mask                |
| SVG as shapes      | Import a logo and animate each part                 | Partly      | 25     | Splitting it into shapes. Today an SVG is one flat picture                              |
| Strokes            | Outlines with width, dashes, caps and corners       | No          | 0      | Everything. Only text has an outline                                                    |
| Self-drawing lines | A line or logo draws itself (Trim Paths)            | No          | 0      | Everything. Needs strokes                                                               |
| Repeater           | Copies in a grid, line or circle, with offsets      | No          | 0      | Everything                                                                              |

## Layers and camera

| Feature              | Description                                       | We have it? | % done | What is missing                                                                        |
| -------------------- | ------------------------------------------------- | ----------- | ------ | -------------------------------------------------------------------------------------- |
| Transform and pivot  | Position, scale, stretch, rotation, flip, pivot   | Yes         | 75     | Skew; crop as a control                                                                |
| Nested compositions  | Group layers and animate them as one              | Yes         | 75     | Changing a text or color per copy without making the copy unique                       |
| Align and snap       | Line things up on the canvas                      | Partly      | 25     | Snapping to other clips; align and distribute; safe areas. Today only the center lines |
| Motion tracking      | Attach text or graphics to something in the video | Partly      | 25     | Turning a track into position keys. The auto mask tracks an object's outline           |
| Linking (parenting)  | A clip follows another clip's movement            | No          | 0      | Everything                                                                             |
| Control layer (null) | An invisible layer that moves several others      | No          | 0      | Everything. Needs linking                                                              |
| Motion blur          | Fast moves smear as on a real camera              | No          | 0      | Blur on moving clips. Today only some transitions have it                              |
| 3D layers and camera | Depth, perspective, camera moves                  | No          | 0      | Everything                                                                             |

## Look

| Feature          | Description                              | We have it? | % done | What is missing                                                                         |
| ---------------- | ---------------------------------------- | ----------- | ------ | --------------------------------------------------------------------------------------- |
| Blend modes      | How a layer mixes with what is below     | Yes         | 100    | — (17 modes, plus opacity)                                                              |
| Clip effects     | Blur, glow, shadow, grain and distortion | Partly      | 25     | The effects and their panel. The GPU hook that Tint uses exists; only text has a shadow |
| Adjustment layer | One effect over everything below it      | Partly      | 25     | The layer itself. Today only a color grade can cover a whole composition                |
| Particles        | Confetti, sparks, snow                   | No          | 0      | Everything                                                                              |

## Reuse and delivery

| Feature            | Description                                              | We have it? | % done | What is missing                                                             |
| ------------------ | -------------------------------------------------------- | ----------- | ------ | --------------------------------------------------------------------------- |
| Templates          | Save a design, reuse it, change only its text and colors | Partly      | 25     | Saving outside the project; choosing which values can be edited; a library  |
| Lottie import      | Bring in animations made in other tools                  | Partly      | 25     | Importing your own file. The player exists, for built-in stickers only      |
| Brand kit          | Your colors, fonts and logo at hand                      | No          | 0      | Everything                                                                  |
| Transparent export | Video with alpha, to use in another editor               | No          | 0      | An alpha format (ProRes 4444, WebM) and frames drawn without the background |
| Data-driven        | Charts and many versions from a table                    | No          | 0      | Everything                                                                  |

## Build order

Each stage is useful on its own and gets its own design and plan. Keyframes have five stages of their own, in `docs/superpowers/specs/2026-12-27-keyframes-core-design.md`.

| Stage | What                                                                                                          | Why here                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| First | Keyframes: a new core (done), easing (being built), then the panel, the graph, and saved curves and gradients | Everything below moves with keys and curves, so they come first             |
| 1     | In / Out / Loop presets, stagger                                                                              | Most visible gain, on top of keyframes and curves we already have           |
| 2     | Text animators and text animation presets                                                                     | The core of motion graphics. Uses the same presets, by letter, word or line |
| 3     | Shape clips, strokes, self-drawing lines                                                                      | Opens logos, callouts, underlines and arrows                                |
| 4     | Linking, control layer, motion blur                                                                           | Lets many parts move as one, and makes moves look finished                  |
| 5     | Clip effects, adjustment layer                                                                                | Glow, blur and shadow                                                       |
| 6     | Templates, animated titles, Lottie, transparent export                                                        | Reuses everything before it                                                 |
| Later | Repeater, SVG as shapes, counters, captions word by word, align tools, tracking, brand kit                    | Pull any of these forward when a real video needs it                        |
| Last  | 3D and camera, particles, sound-driven and data-driven motion                                                 | Big work, and few short videos need it                                      |

## Things to know before designing

- **Out animations can't be plain keys.** Keys stick to the picture, so trimming a clip's end leaves them behind. In and Out need their own data, tied to the clip's edges.
- **Design stages 1 and 2 together.** If a preset can apply to the whole clip, a word or a letter from the start, stage 2 doesn't redo stage 1.
- **A shape clip reverses an earlier decision.** The masks design ruled it out because a masked solid covers it, but a mask has no stroke.
- **Effects need the GPU.** WebKitGTK has no usable canvas blur. Check first whether a clip filter can draw outside the picture's edges, which glow and shadow need.
- **The v1 scope in `CLAUDE.md` says "No picture effects yet".** Stage 5 changes that.
- **Every feature needs its commands and MCP tools**, so agents can do what the user can.

## Sources

Adobe's detailed help pages refused to load, so the After Effects points come from search summaries. The two Apple Motion pages loaded only in part.

- [Adobe: After Effects features](https://www.adobe.com/products/aftereffects/features)
- [Adobe: Animating text](https://helpx.adobe.com/after-effects/using/animating-text.html)
- [Adobe: Shape attributes and path operations](https://helpx.adobe.com/after-effects/using/shape-attributes-paint-operations-path.html)
- [Apple: Motion User Guide, templates](https://support.apple.com/guide/motion/motn141bd189/mac)
- [Apple: Motion User Guide, Library content](https://support.apple.com/guide/motion/motn04c9aef2/mac)
- [School of Motion: Cavalry, the Houdini of 2D](https://www.schoolofmotion.com/blog/cavalry-houdini-of-2d-after-effects)
- [Blackmagic Design: Resolve 20 Fusion Visual Effects guide](https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-20-Fusion-Visual-Effects.pdf)
- [AutoAE: Text animation in CapCut on PC](https://autoae.online/blog/how-to-do-text-animation-in-capcut-pc) (a vendor's article)
- [Cursa: 12 motion design principles](https://cursa.app/en/article/animating-for-impact-12-motion-design-principles-to-make-any-video-animation-feel-professional)
