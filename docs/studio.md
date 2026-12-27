# Studio

![Six built-in stories in six styles](studio-styles.jpg)

The launcher opens the studio. It turns narration into an editable timeline and exports it as MP4. The interface is in Indonesian. The classic Workshop and guided films stay available under **Studio klasik**.

## From narration to video

1. Type one to a few sentences, or start from a story template. Pick a style, add characters if you want them, pick **9:16**, **1:1** or **16:9** and one of the four looks, then choose **Jadikan video**.
2. Each sentence becomes one to three shots, with its words divided between them.
3. Change what you want, then choose **Ekspor MP4**.

The studio picks a picture by matching Indonesian and English keywords. It does not understand the sentence. It knows orbiting planets, Saturn, black holes, galaxies, Earth, the Moon, the Sun, DNA, the ocean, rain, mountains, cities, forests, a character, growth charts, clocks, networks, ideas, hearts and rockets. A number or a question gets its own picture, and anything else gets an abstract shape. Name the thing concretely to get a matching picture. Narration is limited to 1500 characters and about 60 seconds.

**Salin prompt untuk ChatGPT / Claude** copies instructions that ask for narration in this style. Paste the answer back into the box. **Tulis dengan AI lokal** sends the topic to the local model endpoint used by Integrated AI and fills the box with its reply. Check the text before you use it. Nothing is sent anywhere unless you choose one of these.

## Styles

Twenty-six styles draw the same story. Choose from Kota Sakura (3D anime people), Ara · Karakter 3D, Kota Kita, Malam Neon and Negeri Kabut (human actors), Sinematik 2.5D, Kosmik, Kartun, Stickman, Balok (3D blocks), Di kota ini (a block town), Piksel, Konsol hijau, Guntingan kertas, Komik, Manga, Neon, Papan tulis, Siluet wayang, Tanah liat (3D clay), Kartun 3D, Rontgen 3D, Stickman polos, Kamera CCTV, Kaset 80-an and Horor. The four looks change the light and season. **Tokoh → Gaya semua adegan** restyles the whole timeline. The **Tokoh** tab restyles one scene.

All shapes are drawn for this project from graph primitives. Balok and Di kota ini are original block designs. They are not affiliated with Roblox, Minecraft or any other game.

The **Lagi viral** templates follow story formats that were common in AI short videos in 2026: fruit drama, scolding food, "what happens to your body", numbered zombie days, survival with a life bar, historical POV, night camera, town rules and "what if". They reuse the format only. The characters, names and scripts are original.

**Di kota ini** follows a short video format: one strange rule in the first line, a camera that stays put, straight cuts, and large words in the middle that light up as they are said. The rule then turns on the one who tells it. Six original stories come with it. The figures, the street and the sounds are TARANOXA's own.

Balok and Di kota ini use soft plastic figures with drawn faces. The classroom, the living room and the kitchen are furnished in full. When a sentence says that everything floats, such as "Tiba-tiba semua meja melayang!", the whole room takes off, and it falls again at "Gravitasi kembali!".

**Format** adds a repeating element: a town sign, a day counter, a life bar that drains, a POV tag, or a part number that ends on "Bersambung". Writing "Hari 3" in a sentence sets the counter. CCTV scenes are drawings. Do not present them as real footage.

### Negeri Kabut

Seven human actors play your story in a misty fantasy town: a forest road, a bamboo house, the town gate, a market street and a small shop. Clothes have woven threads, seams and batik. Cloaks and skirts swing as people walk, and lips move when someone speaks.

Write it like a play. Put each speaker on their own line. A line without a name belongs to the narrator:

```text
Seorang pengembara tiba di gerbang kota.
Penjaga: Berhenti! Siapa yang mengutusmu?
Pengembara: Ibu.
Akhirnya ia mendapat telur itu. [BARANG LANGKA | Telur Setengah Kilo | Jangan sampai pecah]
```

- **Notices.** Brackets with a bar show a notice over the sentence before them: a small heading, a title and an optional note. **Kamera → Label di layar** does the same for one clip.
- **Who plays whom.** Every studio character is given one of the seven people. *Ibu*, *Kakek*, *Penjaga*, *Penjual*, *Petani* and *Pengembara* have their own. Animals and robots become townsfolk.
- **Acting.** Hands follow what is said. *Berhenti* raises a palm, *silakan* shows the way, a question opens a hand, and *jangan* earns a scolding finger from Ibu. To choose yourself, select a clip and change its action or feeling under **Tokoh**.
- **Where.** Homes, villages and schools become the bamboo house, cities become the market, and palaces become the gate. Nature and space become the forest.
- **Limits.** People walk, stand, gesture and carry eggs. Sleeping, falling, dancing and flying are shown by posture and face only. Time of day and weather do not change this town yet. A recorded narrator is heard, but characters do not get voices of their own.
- **The first time takes a while.** Bodies are sewn and cloth is rehearsed on your computer. On a laptop with Intel UHD graphics, a four-clip play took about a minute and a half. Results are kept in the `realm` folder of the workbench, up to 1.5 GB, and later openings are quick. Exports are slower than in other styles: 48 seconds at 1080 × 1920 took about 15 minutes on the same laptop. It needs WebGL 2 and a graphics chip.

The body shapes come from MakeHuman's CC0 data. The town, clothes, faces, names and plays are TARANOXA's own and are not affiliated with any game. The layer behind the style is described in [graph.md](graph.md#realm).

### Kota Sakura

A gentle small town drawn like a 3D animated film. Light falls in soft steps, eyes and hair catch it, fine lines follow every edge and the backgrounds look painted. People are slender, with large layered eyes, a small chin, hair that swings in tufts and clothes that hang cleanly, so a feeling can be as big as the story needs: arched eyes for laughter, tears that run, a jump, a stamp of the foot. Small comic signs pop up beside a head.

- **Places.** Words lead to a lane of cherry trees, a covered shopping lane, a small shrine (*kuil*), a room with straw mats (*kamar*), a bright little store (*minimarket*) and a police post (*pos polisi*). Petals fall on dry days.
- **Alive between the lines.** People blink unevenly, glance about, breathe and shift their weight. Lips glide from one sound to the next. What a clip asks for by name always goes first.
- **Everything else** works as in Kota Kita: plays, shuffling a person, outfits, haircuts, places and colours.

### Mutu: how finely people are drawn

The **Mutu** tab on the right belongs to every style with human actors. It is saved with the project and used by the preview and by the export.

| Level | Made for | Time for one frame of the full preview (720 × 1280, Intel UHD) |
| --- | --- | --- |
| **Rendah** | an old computer, or checking the words | about 50 ms |
| **Sedang** | checking the story | about 60 ms |
| **Tinggi** | the usual one, clean on a phone | about 110 ms |
| **Ultra** | sharper edges, for a large screen | about 145 ms |
| **Sinematik** | the finest, and the slowest to export | about 210 ms |

- **What an export costs.** On the same laptop one frame of 1080 × 1920 with two people took about 0.4 seconds at **Rendah**, 0.5 at **Tinggi** and 0.9 at **Sinematik**. **Tinggi** used about 1.2 GB of graphics memory and **Sinematik** about 2.2 GB, so the two finest levels draw one frame at a time.
- **Sliders** under the levels change one part each: shade on the face, skin, eyes, shine and swing of hair, swing of cloth, lines, rim of light, softness of shade, shade under the feet and in creases, glow, exposure, blur of the background and colour. Shadow detail, edge smoothing and resolution follow the level until you choose them. **Kembali ke bawaan** clears everything.
- **The light preview is a draft.** It keeps every choice about the look but never works harder than **Sedang**. Click **Penuh** to see what the export will draw.
- **Bayangan tokoh** decides whose shadow falls where, for stories that play with shadows. A person can lose their shadow, stand outside the shade of others, or keep only the soft mark under their feet. The choice follows them into every clip. **Semua di klip ini** speaks for everyone in the selected clip.
- Lines, eyes, hair, skin and the shade of faces belong to Kota Sakura, so the other styles show fewer sliders. Subtitles are never blurred or brightened by any of this.

### How people move and react

In Kota Sakura, Kota Kita and Malam Neon the camera mostly stands still and the people move.

- **Walking is walking.** *Berjalan*, *berlari*, *pulang* and *masuk* take someone across the ground, toward the camera, past it or away. Sad people drag their feet, happy ones skip, frightened ones run or tiptoe. *Tiba*, *masuk* and *berhenti* make them arrive and stop.
- **Feelings come from the words.** *?!*, *hilang*, *menangis*, *hahaha*, *takut*, *malu*, *aku suka kamu* and similar words change the face, the posture, the breathing and the hands. A feeling chosen under **Tokoh** is used when the words say nothing special.
- **Whoever listens reacts.** They look at the speaker, nod, worry or laugh along. *Tenang* or *jangan sedih* puts a hand on the other's shoulder.
- **Things.** Rain gives people an umbrella, and two share one. A phone, letter, book, cup, tray, bag or rice ball that a line mentions appears in a hand.

### Ara characters

Choose **Ara · Karakter 3D**, then pick actors from **Koleksi Ara** or mention them in the story. Try `Dimas dan Jati berjalan di taman.` The first actor suggests a location and time when the story leaves them open. Explicit locations and time of day take priority.

Use **Tokoh → Model Ara** to change one role in a clip while keeping the script name. **Pakai latar** applies the selected lead's setting. Each outfit is attached to its model. The actors idle, walk, run, blink and respond to mood and speech cues. Actions without a matching clip use a standing performance. Handheld props are not attached to these rigs.

Use **Mutu → Kamera → Tepi halus** to compare edge smoothing. High and higher use four MSAA samples plus a final edge pass by default for Ara. The light preview caps quality at Medium. Foot contact, ambient occlusion and shadow map resolution have separate controls. See the [asset list and build instructions](../tools/ara/README.md).

### Kota Kita and Malam Neon

The actors of Negeri Kabut in modern clothes, in places that are built from your story. Kota Kita is an everyday city. Malam Neon is the same city on a lit, late night. Plays are written the same way.

- **Main characters and everyone else.** Budi, Ani and other young leads are tall, with long legs, a small head and a careful haircut. Neighbours, vendors, parents and grandparents have ordinary builds, ages and faces. No two people in one story start in the same outfit.
- **Change a person.** Select a clip and open **Tokoh**. **Acak penampilan** makes someone new. **Ganti setelan** picks one of 18 outfits, such as a hoodie, a bomber or leather jacket, a batik shirt, a kebaya, or a coat. You can also choose between 16 haircuts, the hair colour and the main clothing colour. The change is made in every clip that person plays in.
- **New names.** A name you have not cast is given a first guess from titles such as *Bu* or *Mas* and from common names. **Cowok** and **Cewek** correct it.
- **Places.** The narrator moves the story: *di stasiun*, *ke atap gedung*, *di kafe*, *di pantai*. There are ten everyday kinds: shopping street, lane, café, rooftop, park, bedroom, beach, station, classroom and village. The places of Kota Sakura can be chosen too. Words inside dialogue do not move anyone.
- **Acak bangunan dan warna** rearranges the place everywhere it appears. **Warna suasana** changes its palette and light. Hour and weather change the sky, the lamps, puddles and snow.
- **Limits.** New pieces are combined from the closet, so a shape that is not in it, such as armour, cannot be asked for. Preparing a new person takes about ten seconds on a laptop with Intel UHD graphics. Only four lamps near the actors give real light.

The format of people and places is described in [graph.md](graph.md#people-and-places).

### Sinematik 2.5D

This style is made for science and mystery narration. Space, planets, cells, water, moss and the water bear are painted per pixel with relief, soft shadows, translucent skin, metal, glass and depth of field. People and everyday places keep their flat drawing, raised and lit like a model. Captions are small, on a soft band.

- **Identitas seri** sets the label in the header, and the name and line on the closing card. Mention *Taranoxa* alone in the last sentence, or choose **Bintang TARANOXA**, to end on the card.
- **Kamera → Label di layar** adds a short label. Write `10 HARI | TERPAPAR RUANG HAMPA` for a large label with a small note.
- Names after *disebut* or *namanya adalah* appear as a title when they are spoken.
- The header always says that a picture is an illustration, a reconstruction or a simulation. Keep it when the subject is real.

Kosmik and the 3D styles use the same painted sky, planets, galaxies and objects. Kartun and Guntingan kertas are now raised and lit as well.

## How a story is filmed

The studio reads a story as an arc: an opening, a rise, a turn, a peak and an ending. It gives each sentence a heat from its feeling, its action and words such as *tiba-tiba* or *ternyata*. Heat decides how close the camera comes, how fast it cuts, how dark the edges are and how driven the music is.

- A new place opens wide. Feelings bring the camera closer. Fear tilts and shakes it. Tender moments are held longer.
- When someone sees a thing, the thing is shown while it is named, then often the face that saw it.
- After a turn or a peak, a short silent shot may hold on a face. These clips are named *(hening)* on the timeline.
- Two people talk across each other's shoulders, and each keeps the same side of the frame.
- The film fades up from black, ends at a distance, and fades out.

**Film pendek** templates show complete stories written this way. **Salin prompt** asks an AI for the same structure.

### Feelings

Feelings are read apart from actions, so *Budi berjalan sedih* is a slow walk with lowered eyes. There are twelve. A feeling lasts for a sentence or two unless another replaces it, companions react to the lead, and denied feelings such as *jangan takut* are ignored. Eyes move first, then the head, then the body. **Tokoh** changes the feeling of one shot.

### Camera and transitions

**Kamera** changes the shot size, the camera move and which side of the place is in view. **Klip → Transisi** chooses how a shot begins. Named transitions keep both shots moving, so narrated clips carry half a second of spare picture on each side. Trimming past it is allowed.

The list has four groups. **Lembut** holds dissolves, light, mist, a soft circle and a change of focus. **Unik** holds water rings, ink, stardust, a star, torn paper, burning film, slats and blocks. **Seru** suits comedy. In all of these both pictures stay where they are. **Kamera** holds eleven moves in which the first shot speeds up and the second slows down at the same pace.

The studio picks from a small family that fits the place and the feeling, never uses the same transition twice in a row, and moves the camera at most about once in nine shots. Inside a shot the camera moves gently, so long films are easy to watch.

The header, captions and labels stay still during a transition. The old line fades before the new one appears.

Light, colour and air follow the feeling as well. Flat styles with soft light get a lit side and a shadow side. Styles with a fixed palette, such as Manga and Konsol hijau, keep it.

## Sound

**Suara** adds layers made by the studio from the same shots. Only narration uses a recording.

- **Musik** changes key, tempo and texture with the feeling. The lead has a short tune that returns at the peak and at the end.
- **Suasana dan efek** gives each place its own air and adds footsteps, rain, blows and the rush of a transition. A new place is heard just before it is seen.
- **Gumam tokoh** gives speaking characters a wordless voice in time with the mouth. It is off by default, and hidden when the film has a narrator.
- **Narasi** plays the narrator, when the film was made from a recording.

Playing the preview prepares the sound once after each change. Export mixes it at full quality.

## Narration

**Buat dengan suara narator** opens the narration room. Write a script on the left and give it a voice on the right. **Jadikan video dari rekaman ini** then builds the film around that voice: shots change in the breath between phrases, captions appear with each word, and music drops while the narrator speaks. The recording plays whole. Only its level is changed.

### The script

- Notes under the script point at a slow opening, sentences too long for one breath, a flat rhythm, a missing turn, a weak ending and symbols that voices misread. The score is a rule of thumb, not a prediction of views.
- **Arahkan suara** adds directions such as `[lowering voice, intrigued]` where the feeling changes. It never changes a word. Six tones set the starting voice and the slider values.
- **Salin prompt penulis AI** copies a brief for ChatGPT or Claude that asks for this structure. Check the facts in what comes back.

### Your own recording

Type exactly what is said, then choose an MP3, WAV, M4A, FLAC or OGG file of up to 60 seconds. Words are matched to pauses on this computer. Nothing is uploaded. On four Indonesian narrations with phrase times set by hand, half of the phrases landed within 0.02 seconds and nine in ten within 0.24 seconds. If a caption is early or late, check that the text matches the recording and choose **cocokkan ulang**.

### ElevenLabs

Paste an API key with access to Text to Speech, Voices, Models and User. Your own and professional voices are listed first, then voices that speak Indonesian. The default model is Eleven v4, which follows directions in square brackets. Directions are removed before a script is sent to Multilingual v2.

- The studio shows the characters, the approximate credits and the voice before anything is sent. One approval sends one request. Failed requests are not repeated, and may still have used credits.
- The script and the settings are sent to ElevenLabs. Pictures, projects and your own recordings are not.
- The key stays in the memory of the TARANOXA process until you quit or choose **Putuskan**. It is never saved, shown again or sent to the page. To avoid pasting it, set `ELEVENLABS_API_KEY` before starting TARANOXA.

Recordings are kept in the **Narasi** folder of the Workbench and can be used in several projects. If a clip is moved or trimmed, its part of the voice moves with it. Use voices you have the right to use, and follow the ElevenLabs terms.

## Characters

There are 51 ready-made characters, including ten fruits and vegetables, a zombie, a skeleton and a water bear. Add up to six to a story, rename them and change four colors. **Simpan ke Karakter saya** keeps one on this computer for any project.

Write the name in a sentence and the character appears. Role words such as guru, raja or kucing also work. *Dia* keeps the previous character on stage, and *mereka* brings in two. The first action and place words choose what happens and where:

> Mochi berlari ke sekolah. Dia terjatuh! Raja Surya tertawa di istana.

There are 29 actions, from walking and sleeping to shrinking and drifting, and 22 places, including Earth orbit, a laboratory, under water and a forest of moss. Objects such as a letter, a satellite or a microscope are drawn when the story names them, or chosen under **Kamera → Benda sisipan**. Matching is by keyword, so check each scene. The **Tokoh** tab changes who is present (up to three), their action, the place, hour, weather and style. The words, length, trim, lens and entrance stay. Changes made under **Semua properti** return to their defaults.

## Timeline

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Play or pause | Play button | Space |
| Move the playhead | Drag the ruler | Left and Right, with Shift for one second |
| Trim | Drag either edge of a clip | |
| Split at the playhead | **Potong** | S |
| Delete | **Hapus** | Delete |
| Reorder | Drag a clip | Alt with Left or Right |
| Add or remove a transition | Diamond on the join | |
| Undo and redo | Header arrows | Ctrl+Z, Ctrl+Y |

Trimming and splitting never change the saved scene. Undo history lasts while the project stays open in the tab. A timeline holds up to 32 clips and 60 seconds.

## Inspector

- **Klip** edits the on-screen text, the scene duration and every other property. The clip title is a separate note shown on the timeline.
- **Tokoh** changes the characters, actions, place and style of a narrated scene.
- **Lensa** applies the [lens effects](art.md) to 3D scenes.
- **Gerak** changes how a narrated scene enters. The curve appears on the **Jalur gerak** track.

Each change saves a new scene revision. **Ringan** preview skips supersampling and depth of field to stay responsive. **Penuh** draws the stored settings, and export always does.

## Export

**Ekspor MP4** renders 30 fps H.264 at 1080 × 1920, 1080 × 1080 or 1920 × 1080, with the sound chosen under **Suara**. Full size is slow. On a laptop with an Intel i3-1215U, a 30-second story took about three and a half minutes. Changing the ratio of an existing project keeps its layout, so captions composed for one shape may be cut off in another. The banner under the preview offers a new project composed from the original narration.

## Not included yet

Importing video or music, voice cloning, separate text and sticker tracks, and editing keyframes on the timeline are not available. PNG cards can be placed on the timeline but are exported from the classic studio. Guided films open in the classic studio.
