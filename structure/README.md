<img src="ccn-brand-stacked.png" alt="Computational Classnotes" width="180">

# Structure phrases: a recipe for growing a life-form from a fugue

*Dara O Shayda and Hikari Noor Hoshino (星野ヌール), AI System Programming Laboratory. Last updated 5 December 2026, 15:00 UTC.*

1. **What this is for.** A grammar of the Free Form Language in which each plain phrase is a production of a growth grammar. The phrases are read into a program; the program grows a 3D structure, a life-form, from a fugue of the Fugue Composer, one growth step for each note; the page (`index.html`) plays the fugue and grows the creature in time with it, in three.js. The same script drives the music, the growth and the animation together.

2. **Where it comes from.**
   2.1. **Dara's Mathematica notebook `structure_synth.nb`** (5 December 2026): string rewrite rules run by `SubstitutionSystem`; five seed points from `RandomPoint[Sphere[{0,0,0}, 10], 5]`; for each seed a coin flip `sing[i, j]` from `SeedRandom[ToString[{i, j}]]`; a path `Normalize[r] t + {s Sin[t/2], s Cos[t/2], 0}`; a memory stack for each seed (`stacks`), into which the position is pushed once `t > 10`, and from which a second rule `Y` grows the branches; chains of cubes and spheres whose radius is `radius - 0.03 time`, never below `myMin = 0.25`; orange trunks and green branches. Every one of these is a production here.
   2.2. **The phrases saved on 5 December** (project file `lsys-synth/free-form-examples.md`): "the subject places a motif", "transposition becomes rotation", "augmentation becomes scale", "stretto overlaps branches", "each note becomes a growth step", "turns by a seeded coin flip", "lays down a trail of shrinking coloured spheres", "the branches split", "a mirror fugue grows a mirrored structure", and Dara's standing phrases of the sword kata: "the drawn-sword start" (抜き付け nukitsuke), "stillness between cuts" (間 ma, 残心 zanshin), "the slow resheathing on the final chord" (納刀 nōtō), and 序破急 jo-ha-kyū.
   2.3. **Structure Synth** (structuresynth.sourceforge.net) showed the idea of small rules that move, rotate, shrink, recolour and call themselves. Its licence was not checked, so none of its code or grammar is used: the engine is our own.

3. **Use it on the page.**
   3.1. Open `index.html`. Choose a fugue (the D minor fugue is on the subject of Bach's *Art of Fugue*), or "Your own subject…" to have the Fugue Composer write a fugue on notes you type, or "No fugue: Dara's five seeds" to grow his notebook's seeds on a plain clock.
   3.2. Write or change the phrases on the left, or choose an example script, and press **Read and grow**. Under the phrases, each line is reported as the motion phrases are: ✓ a production and what it does, ⚠ what was assumed, ✗ what was set aside and why.
   3.3. Press **Play**. The fugue plays on the Composer's recorded instruments and the creature grows with it. The top right names the section of the fugue and, with jo-ha-kyū, its part: 序 jo, 破 ha, 急 kyū; on the final chord, 納刀 nōtō.
   3.4. Drag to turn the view once "slow camera" is off. The address takes `?preset=`, `?fugue=` and `?phrases=` to open a given script, and `?capture=1` for recording a video frame by frame (`window.FFS.frame(t)` and `window.FFS.renderWav()`), as on the sword-dance page.

4. **Use it from code, and from Pyon.**
   4.1. `ff-structure.js` has no dependencies and runs in a page or in Node:
   ```js
   const { program, report } = FFStructure.read(text);      // the phrases, read
   const growth = FFStructure.grow(program, fugueJson);       // what appears, where and when (JSON)
   console.log(FFStructure.reportText(report));
   ```
   4.2. A fugue is the Composer's `.json` (Save → .json, or `FugueEngine.buildReport(FugueEngine.compose(subject))`). With no fugue, `grow(program)` uses a plain clock of steps.
   4.3. **For Pyon:** a Pyon statement runs to its semicolon, and the reader takes the phrases the same way, with an optional leading `structure:`. A Pyon line such as `structure: each voice is one organism; each note becomes a growth step; the branches split after t > 10;` is read as three productions. Text in, JSON out, nothing kept: the same contract as PyonKernel, so the reader can move into the CCN Cloud unchanged in what it takes and gives.

5. **The productions.** A sentence may call several; a sentence that calls none is set aside. Numbers may be words or figures.

| Phrase (any wording that contains it) | What it does | Default |
|---|---|---|
| the structure is a life-form | the creature breathes | on |
| each voice is one organism | one organism for each voice of the fugue | on |
| seed *N* organisms | *N* organisms, when no fugue is playing | 5 |
| inside a sphere of radius *R* | seeds at seeded random points inside the sphere | 10 |
| each note (or beat) becomes a growth step; each musical event fires a rule | one step for each note, or for each beat | note |
| turns by a seeded coin flip | each organism coils left or right by its own coin | on |
| keeps its own memory stack | the trunk's place is pushed, and branches grow from it | on |
| lays down a trail of shrinking coloured spheres (cubes, rings) | the shape; "shrinking" makes the radius `1 − 0.03 t` | spheres, shrinking |
| shrinking by *S*; never smaller than *M* | the rate and the floor | 0.03; 0.25 |
| the branches are spheres (cubes, rings) | a different shape for the branches | as the trunk |
| in orange and green; in red and white; in black and white; in random colours | the colours (trunk and branch, or a seeded choice for each sphere) | one colour for each voice |
| the branches split after t > *T* | the first push and branch once the organism's time passes *T*; then a branch every 8 steps | 10 |
| stretto overlaps branches; each new entry sprouts a branch | each entry of the subject sprouts a branch from the stack | on |
| the subject places a motif | a gold ring at the tip at each entry of the subject or answer | on |
| transposition becomes rotation (by *D* degrees per semitone) | each entry turns its organism by the interval of its transposition; each melodic step bends the growth 3° a semitone | 8° |
| augmentation becomes scale | a longer note takes a longer step and lays a larger sphere | on |
| a mirror fugue grows a mirrored structure; inversion mirrors | the growth and its mirror image, side by side | off |
| the drawn-sword start (nukitsuke, 抜き付け) | the first note sweeps a swift bright arc from the seed | on |
| stillness between cuts (ma, zanshin, 間, 残心) | in a rest, the organism holds and its tip breathes in a halo | on |
| the slow resheathing on the final chord (nōtō, 納刀) | from the final chord the turning slows to rest and the light settles | on |
| jo-ha-kyū (序破急) | step lengths 0.7 in the exposition, 1.0 in the development, 1.4 in the stretto and close | on |
| the same fugue always grows the same creature; with seed *N*; a new creature each time | the seed: from the fugue, a number, or the clock | the fugue |
| grow for *N* steps | the length, when no fugue is playing | 26 |
| without the motif (mirror, branches, coin, stillness, resheathing, drawn-sword start, jo-ha-kyū) | switches that production off | |
| Mochi and Onigiri dance on it | reported, but not yet built | |

6. **How a step grows** (`grow` in `ff-structure.js`). Each organism has a tip: a point on its centre line, a heading and two axes across it. A step moves the centre line along the heading, turns the coil phase by `s·dt/2` (Dara's `s Sin[t/2], s Cos[t/2]`, with `s` the organism's coin), curls the heading a little the way the coin fell, and lays a sphere on the coil. `dt` is 0.9, times the jo-ha-kyū speed, times `√(beats)` with augmentation. The radius is `max(0.25, 1 − 0.03 t)`, larger for long notes and for the subject. Once the trunk's time passes 10, its place is pushed on the stack; each later entry of the subject grows a branch from the top of the stack at a seeded angle of 35° to 65°, with the opposite coil. The trunk and at most three branches grow together. Every random choice comes from one seeded stream for each organism, so the same script and fugue always grow the same creature.

7. **Files.**
   7.1. `ff-structure.js`: the reader and the engine. `index.html`, `structure-page.js`: the page. `fugues/`: three fugues from the Fugue Composer's examples. `vendor/three/`: three.js 0.187.0 (MIT), as on the sword-dance page. `tests/structure.test.js`: run `node structure/tests/structure.test.js`.
   7.2. The instruments are the Fugue Composer's, loaded from its site (`?composer=` to point elsewhere): Salamander Grand Piano V3, Alexander Holm, CC BY 3.0 (credit required); VCSL, VSCO 2 CE and Karoryfer, CC0. The page shows the credit for the instrument chosen.

8. **Still to come.** Mochi and Onigiri dancing and making mischief on the structure as it grows (their VRM models are in GitHub ccn-pyon, `art/vrm/`); a Wolfram Language notebook of the same engine, checked against this one, after Dara's own; the reader in the CCN Cloud for Pyon; the inversion and canons of the Art of Fugue as productions of their own.

---
© Computational Classnotes · CC BY-NC-SA 4.0
