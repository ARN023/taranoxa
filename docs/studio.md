# Studio

The launcher opens the studio. It turns narration into an editable timeline and exports it as MP4. The interface is in Indonesian. The classic Workshop and guided films stay available under **Studio klasik**.

## From narration to video

1. Type one to a few sentences, or start from a story template. Pick a style, add characters if you want them, pick **9:16**, **1:1** or **16:9** and one of the four looks, then choose **Jadikan video**.
2. Each sentence becomes one to three shots, with its words divided between them.
3. Change what you want, then choose **Ekspor MP4**.

The studio picks a picture by matching Indonesian and English keywords. It does not understand the sentence. It knows orbiting planets, Saturn, black holes, galaxies, Earth, the Moon, the Sun, DNA, the ocean, rain, mountains, cities, forests, a character, growth charts, clocks, networks, ideas, hearts and rockets. A number or a question gets its own picture, and anything else gets an abstract shape. Name the thing concretely to get a matching picture. Narration is limited to 1500 characters and about 60 seconds.

**Salin prompt untuk ChatGPT / Claude** copies instructions that ask for narration in this style. Paste the answer back into the box. **Tulis dengan AI lokal** sends the topic to the local model endpoint used by Integrated AI and fills the box with its reply. Check the text before you use it. Nothing is sent anywhere unless you choose one of these.

## Styles

Nineteen styles draw the same story: Kosmik, Kartun, Stickman, Balok (3D blocks), Piksel, Konsol hijau, Guntingan kertas, Komik, Manga, Neon, Papan tulis, Siluet wayang, Tanah liat (3D clay), Kartun 3D, Rontgen 3D, Stickman polos, Kamera CCTV, Kaset 80-an and Horor. The four looks change the light and season. **Tokoh → Gaya semua adegan** restyles the whole timeline. The **Tokoh** tab restyles one scene.

All shapes are drawn for this project from graph primitives. Balok is an original block design. It is not affiliated with Roblox, Minecraft or any other game.

The **Lagi viral** templates follow story formats that were common in AI short videos in 2026: fruit drama, scolding food, "what happens to your body", numbered zombie days, survival with a life bar, historical POV, night camera, town rules and "what if". They reuse the format only. The characters, names and scripts are original.

**Format** adds a repeating element: a day counter, a life bar that drains, a POV tag, or a part number that ends on "Bersambung". Writing "Hari 3" in a sentence sets the counter. CCTV scenes are drawings. Do not present them as real footage.

## Shots, camera and transitions

The studio films a story instead of placing it on a stage. It opens a new place with a wide shot, moves closer for feelings, follows people who walk or run, crosses between two speakers and cuts to an object when a sentence names one. Most cuts are direct. A new place or a jump in time gets a transition.

The **Kamera** tab changes the shot size, the camera move and which side of the place is in view. **Klip → Transisi** chooses between a direct cut, a dissolve, whip, slide, wipe, zoom, flash, dip to black, iris and glitch.

Each place has distant, middle and near scenery that slides at different speeds. Flat styles with soft light blur the background in close shots, and 3D styles use a real camera with depth of field. **Tokoh** also sets the hour (pagi, siang, sore, malam) and the weather. Words such as sore, malam, hujan and salju set them automatically.

## Characters

There are 48 ready-made characters, including ten fruits and vegetables, a zombie and a skeleton. Add up to six to a story, rename them and change four colors. **Simpan ke Karakter saya** keeps one on this computer for any project.

Write the name in a sentence and the character appears. Role words such as guru, raja or kucing also work. *Dia* keeps the previous character on stage, and *mereka* brings in two. The first action and place words choose what happens and where:

> Mochi berlari ke sekolah. Dia terjatuh! Raja Surya tertawa di istana.

There are 24 actions, from walking and sleeping to scolding and falling in love, and 17 places. Matching is by keyword, so check each scene. The **Tokoh** tab changes who is present (up to three), their action, the place, hour, weather and style. The words, length, trim, lens and entrance stay. Changes made under **Semua properti** return to their defaults.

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

**Ekspor MP4** renders 30 fps H.264 at 1080 × 1920, 1080 × 1080 or 1920 × 1080, with an optional soft background tone. Full size takes noticeably longer than the classic 720p default. Changing the ratio of an existing project keeps its layout, so captions composed for one shape may be cut off in another. The banner under the preview offers a new project composed from the original narration.

## Not included yet

Importing video or music, separate text and sticker tracks, and editing keyframes on the timeline are not available. PNG cards can be placed on the timeline but are exported from the classic studio. Guided films open in the classic studio.
