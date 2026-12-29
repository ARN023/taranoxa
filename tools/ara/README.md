# Ara cast

The studio loads rigged GLBs on demand from `src/realm/`. Each has embedded textures, a skeleton, face controls and three motion clips (Idle, Walk and Run). It works offline and needs no Blender installation. Each JPEG in `workbench/press/realm/` is a portrait from its matching rig. The roster in `src/realm/roster.js` maps the permanent asset IDs to names, costumes, eye heights and locations.

| ID | Wardrobe | Default setting |
| --- | --- | --- |
| raka | Field jacket, shirt and jeans | Container yard at dusk |
| naya | Double-breasted suit and loafers | Morning café |
| bimo | Football jersey, shorts and socks, age 12 | Park with a goal |
| dimas | Relaxed button-down, baggy denim, headphones and sunglasses | Street market at dusk |
| jati | Maroon hoodie with lined hood, laces and pocket | Rooftop at night |
| surya | Worn overcoat, shirt and embroidered peci | Residential lane at dusk |
| dita | Athletic tee, denim and sneakers | Morning promenade |

![Seven full-body walk previews](Koleksi-Ara.jpg)

## Dialogue and hand animation

`src/realm/stage.js` selects the current speaker by cast index. `araSpeech` in `ara-speech.js` accepts that speaker's timed entries as `[index, startSeconds, endSeconds, text]`. A word is divided into speech shapes according to its letters. A renderer with timestamped speech can pass one entry per letter for closer timing. Sample the returned function with the speech time in seconds and optional normalized vocal energy. Map the playback clock back to the recording clock first if the recording has been delayed or stretched.

The sampled face provides separate controls for jaw opening, rounding, spreading, lip closure and upper lip lift. Assign it to the speaking actor during dialogue. The final argument of `AraActor.show` accepts an optional direction with `speech`, `gesture` (0 to 1), `phase` (seconds), and `pitch`, `yaw`, `tilt`, `lean`, `glance`, `gazeY` (radians). The mixer pose is restored before each sample for repeatable scrubbing.

For a prop shot, call `poseArm` from `ara-hands.js` after the actor sample and before drawing. Choose `Left` or `Right`. Supply actor-relative upper arm and forearm directions, palm normal and finger direction as `upper`, `lower`, `palm` and `along`. Use `grip` values `pinch` for a thin object, `handle` for a tool or `open` for a gesture. Use `attachToHand` with the returned wrist, prop-local grip origin, offset in wrist space and a relative quaternion. Calibrate offsets per prop and actor. Check the skinned fingertips against the object throughout the movement, including frames between cuts. These pose helpers do not run a general collision solver.

## Speaker voices

Select Ara, open **Ruang narasi**, and connect ElevenLabs. Leave **Suara per tokoh otomatis** on. Use a new line for each turn. Unlabelled lines and lines headed `Narator` belong to the narrator. The speaker label and on-screen notices are removed before recording.

```text
Dimas masih tidur.
Surya: Sudah bangun, Mas?
Dimas: Belum, Pak.
Naya: Kok bisa jawab?
```

The studio matches names and the cast’s Ara IDs against the available voice library. Review or override the suggestions before approving the total. Each distinct voice gets one request for all of its lines. Switching off automatic casting keeps the single-voice workflow. Other styles use the original voice controls.

A dialogue take stores the voice choices, speaker boundaries and word times. Choose **Jadikan video dari rekaman ini** to stage it. A change of speaker starts a new shot even for a one-word reply. Narrator lines have no mouth track. To change the dialogue, make a new take. The studio measures missing alignment locally using FFmpeg. A partial failure may still use credits, so check ElevenLabs history before trying again.

## Headwear and props

Surya’s peci is attached to the head bone. `araMaterial` in `ara-props.js` caches generated cloth, trim, metal and wood textures. The set dressing uses them only for Ara. For phones, set `grips` on the actor. Choose `inspect`, `call`, `present` or `carry` as the use. Ara solves the wrist from the screen orientation and the actor’s eye or ear position. A cached pose uses skinned fingertips to refine contact with the glass and rails.

## Directing an episode from the script

The Ara storyboard follows each character's hands across shots. A line about losing an object clears the hand. Picking it up, inspecting it or passing it to a second named actor can trigger a detail shot. The camera tracks the moving object in world space. When a location changes, the director can show the setting before going back to the speaker. Manual changes to the shot or camera move override automatic framing.

```text
Di pasar malam, Naya kehilangan dompet.
Dimas mengangkat dompet di tangan kanan.
Dimas: Ini punya siapa?
Naya: Punya saya!
Dimas memberikan dompet kepada Naya.
Naya memeriksa dompetnya.
```

In Studio, select Ara, paste the text in **Ruang narasi**, review the voice choices and use the recording to create the storyboard. The same planning pass runs on a silent storyboard. Use short, explicit action sentences and name the owner when more than one person is present. A hand-off changes ownership across the cut. A new day resets continuity. Compound or ambiguous sentences can still need editing.

For a standalone film, run from the repository root with FFmpeg and the studio browser installed. Make the ElevenLabs key available as `ELEVENLABS_API_KEY` in the process environment. Keep the script, recordings and output directory outside version control.

```sh
node tools/ara/episode.mjs story.txt output/episode film
```

On a fresh directory this shows the estimated credits and voices without generating speech. Append a numeric approval limit as the fourth argument to record and render. A quote over the limit aborts before speech is requested. Use `plan` for the timeline, `preview` for shot stills, or `film` for the vertical MP4 with sound and captions. The first approved recording is cached as `suara.wav` and `take.json`. Re-running the same script in that directory reuses the recording offline. Choose a new directory when changing the script. The renderer writes `shots.json`, `episode.srt` and `episode.mp4`. It uses the original voice speed and places pauses between turns, allowing up to one minute.

### Collision checks

The supported items are registered in `src/realm/ara-items.js`. A fitted grip is calculated in wrist space. Each phalanx is tested as a thick segment against the mesh bounds. The solver stops curling each joint at contact, tests thumb opposition for flat items and checks weighted skin vertices before reusing the pose. Unfittable objects are hidden. Motion of an arbitrary scene mesh into a character, finger-to-finger contact and deforming objects require separate handling. The three baked clips and other styles do not use these constraints.

Run `node tools/ara/check-grips.mjs` to check both hands on the seven rigged bodies in three poses per item, plus presentation, raising, tapping and lowering the phone. The phone check also measures screen alignment during reading and bottom support on the featured adult rigs. This reads the packed geometry and skin weights without loading any textures. For a new object, check its close-up from both sides and verify its grip origin and orientation in the renderer as well.

## City scenes

![The six new locations in the renderer](Kota.jpg)

In the studio, open the actor panel and choose **Tempat**. The script reader also recognises *pasar malam*, *tepi sungai*, *halte bus*, *lapangan basket*, *depo peti kemas* and *pelataran rusun*. Time, weather, palette and building seed are independent. The new locations can be mixed with any member of the cast.

In the Ara style, **Warga latar** is available on the six new sets, streets, alleys, parks, stations, shopping arcades and sakura lanes. **Otomatis** uses the place and time for Ara scenes. **Sepi** turns off pedestrians, **Sedikit** adds four, and **Ramai** fills the walking paths and gathering spots. Other styles keep their own backgrounds and crowd behavior. Saved settings use the optional field `scenery.crowd` with values `off`, `light` or `busy`. Omit it to use automatic mode.

A single background mesh has 1,968 triangles per person including optional accessories. The vertex shader selects hairstyles, garment cuts, shoulder bags, glasses and hand props. Clothes, facial details, skin tone and build vary independently. Vendors and buyers face each other across counters. People in transit can wait, use a phone, carry shopping or hold a drink. These figures are intended for medium and wide shots. Use a named Ara actor in the foreground.

The location seed and absolute animation time determine the crowd. Background people share a mesh and a gait shader. A second batch draws soft foot shadows. They use no additional GLBs or shadow passes. The viewer only assembles the current location and caches up to three sets. The three full-detail actor slots stay available for close shots and dialogue. Background figures follow predefined lanes and have no dialogue, navigation or collision solver.

Run `node tools/ara/benchmark.mjs` from the repository root to compare an empty and a busy night market. The benchmark alternates the same 18 time codes at 832 × 468 after warm-up and reports median draw calls and milliseconds per exported PNG frame. Pass a new, empty directory as an argument to save both views. Timing includes readback, PNG encoding and transfer to Node. Results depend on the device.

## Sources

[Ara CLI](https://github.com/olatunde85/3d-gen) 0.34.0 generated the base characters from the matching JSON files here. Raka uses the Getaway Driver preset. The other six use explicit parameters. Additional clothing geometry, the jersey and hoodie prints and fitting adjustments are in `wardrobe.mjs`. Ara credits CC0 MakeHuman data and the CMU Graphics Lab Motion Capture Database. The motion data used in this project was obtained from [mocap.cs.cmu.edu](https://mocap.cs.cmu.edu/) through Ara. The database was created with funding from NSF EIA-0196217. Use these clips with the character and avoid reselling motion capture data separately.

## Build or customize a character

Copy the JSON recipe, `wardrobe.mjs` and `pack.mjs` to a separate working directory. The following example builds Dimas.

```sh
npm init -y
npm install --ignore-scripts ara3d@0.34.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 three@0.187.0 sharp@0.35.6
npx ara3d export --params dimas.json --animations walk,idle,run --formats glb --out actor --detail high
node pack.mjs actor/dimas.glb dimas.glb
```

Use the name in the recipe for the raw file, including the capital R in `actor/Raka.glb`. The first export downloads the generator's data. The packer separates facial morphs from clothing, keeps 20 controls, compacts the vertex buffers and attaches the extra garments in bind space. The custom fit and lettering depend on the source mesh. Check the fit again after changing body proportions.

To add a new character, give it a unique lowercase ID, add the packed GLB, portrait and recipe, then register its entry in the roster. Use the bind pose eye height in metres. Check the close shot, walking and running in the editor and use `npm test` and `npm run test:realm` for regression testing. Imported files continue to use the normal model validator.

## Integrity

[SHA256SUMS](SHA256SUMS) lists the bundled models and portraits relative to the project root.

## Acting and the Ojol Tengah Malam example

Ara samples the existing look, mood, beats, bow and slant tracks in seconds.
A glance moves ahead of the head turn. The shoulders follow the turn and the
hand returns to the handlebar after a signal. Speech samples in an episode
come from the final dialogue track before ambience. Other rendering styles
keep their existing rig and speech paths.

The studio and CLI share the same Ara director. The script determines the
speaker, listener, prop owner and action. The voice take determines when
to turn, react and cut. The CLI also derives notification cards, clock
labels and sound cues from those events. A final ride away needs a repeated
journey in the story and enough silence after the last word. The older
`--ojol` flag is accepted for existing launchers and has no special effect.

To move a gesture onto a specific word, mark it once in a shot.

```text
Surya: Lah, kenapa mesen *saya*?
```

The first marked word in a shot sets the accent time. The stars stay out
of the voice request and subtitles. You can move the accent on an existing
take without changing the recording or its vocal delivery.

Try a different cast or location with a short script.

```text
Di halte, Naya mengecek ponsel di tangan kiri.
Naya mengangkat telepon.
Naya menunjukkan layar HP.
Naya menyimpan ponselnya.
```

For a timed phone action, the optional `motion` field on an inspect, call or present grip
takes `start` in scene seconds, a boolean `lift` and an optional `lower`
delay measured from start. A script can imply an order from a notification.
A name mentioned in the customer's photo stays on screen as a photo while
the phone holder reacts. Explicit camera choices retain priority.

Use the same commands for any script and its own recording directory.

```sh
node tools/ara/episode.mjs tools/ara/ojol.txt output/ojol preview
node tools/ara/episode.mjs tools/ara/ojol.txt output/ojol film
```

With no matching take, the first call only quotes the voices. To approve the
recording, add the quoted credit limit after the render mode. The preview,
film and subsequent exports reuse the same take.json and suara.wav in the
output folder. The example runs at 30 fps. It writes a captioned film with
order graphics and an SRT sidecar. Preview frames show one sample per shot.

Check a saved take without contacting the voice service or opening a browser.

```sh
node tools/ara/check-acting.mjs output/ojol tools/ara/ojol.txt
```

The checker samples the dressed GLBs at 30 fps. It reports the range of
chest yaw in degrees across the shot (`chest`), during the spoken words
(`spoken`), and relative to the parent spine bone (`local`). `peak` is
head speed in degrees per second. It checks lid closure at each opening
and projects both eyes, testing for helmet and handheld prop obstructions.
Review a muted clip without captions to judge the expressions themselves.

For new scenes the `makam` setting has a road along X and a food cart at
(8, -2.42). Use `ride: {speed: 0}` for a parked scooter or a speed in m/s
along actor yaw. A stopped rider may add `signal: {at: 0.3, duration: 1.1,
hand: 'left'}` inside ride. Dimas and Surya were fitted for this episode.
Naya can wear the stall uniform with `apron: true`.
