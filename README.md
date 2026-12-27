<p align="center">
  <img src="public/v3/logos/lrlogofull.jpeg" alt="Love Refactored" width="180">
</p>

<h1 align="center">Love Refactored</h1>

<p align="center">
  <b>An AI companion app that runs on your own computer.</b><br>
  A household of companions with real long-term memory, voices, faces, and lives of their own. Everything they say and remember is stored on your machine, not ours.
</p>

<p align="center">
  <a href="https://loverefactored.com">Website & demo</a> ·
  <a href="#install">Install</a> ·
  <a href="#the-full-tour">Features</a> ·
  <a href="docs/MANUAL.md">Full manual</a> ·
  <a href="https://discord.gg/4ekGr67S8">Discord</a>
</p>

![A one-on-one chat in Love Refactored](docs/images/chat.jpg)

> **Beta, free for personal use.** Love Refactored is source-available for personal, non-commercial use. It is not open-source software. See [License](#license).

## Why this exists

Most companion apps rent you a voice on someone else's server. When the company changes the model, the rules, or the price, your companion changes with it.

Love Refactored is the other way round. You run it. You pick the model. Every conversation, memory, and picture is stored on your machine in open formats you can export, back up, or walk away with.

**Our promise:** your companion's data is always yours to take. No lock-in, ever.

## What you get

- **A household, not a chatbot.** As many companions as you want, each with their own card, colour, voice, face, mood, and model. Group chats where they talk to each other as well as to you.
- **Memory that works like memory.** Tanevan, the built-in memory system, turns conversations into long-term memories that are reinforced when they come up and fade when they don't. You can see every one, and pin, edit, or remove it.
- **They reach out first.** Companions can text you on their own, with quiet hours and limits you set.
- **Voice and video calls.** Voice memos, live voice calls, and talking-head video calls.
- **Photos and short video.** Selfies, couple shots, and group photos, made locally with ComfyUI or through Replicate or fal.ai.
- **A shared life.** The Wall (a household photo feed), a shared journal, a calendar, lorebooks, and a creative writing studio you write in together.
- **Any model you like.** LM Studio for fully local, or Claude, OpenAI, OpenRouter, or any OpenAI-compatible endpoint. Set one for the whole house or one per companion.
- **Extras when you want them.** Spotify, Telegram, web search, weather, and the Parlor, where your household can visit a friend's.

That's the short list. [The full tour](#the-full-tour) is further down, with pictures.

## Install

Works on **Windows 10/11** (through WSL2), **macOS** (with [Homebrew](https://brew.sh)), and **Ubuntu 24.04**.

Open a terminal, paste this one line, and press Enter:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/Love-Encoded/LoveRefactored/main/install.sh)
```

When it says **"Love Refactored is installed and verified"**, start it:

```bash
cd ~/love-refactored && ./start.sh
```

Then open **http://localhost:3000**.

**On Windows, do this first:** open PowerShell as Administrator and run `wsl --install -d Ubuntu-24.04`, restart when asked, then paste the install line into the Ubuntu window. The step-by-step version is in **[INSTALL.md](INSTALL.md)**.

### What you need

- **About 16 GB of RAM** for the default speech model. On an 8 GB machine, see the note at the bottom of [INSTALL.md](INSTALL.md).
- **20 to 40 minutes** for the first install. Most of that is downloads.
- **A model to talk to.** Either an API key (Claude, OpenAI, or OpenRouter) or a local model running in LM Studio.

### First five minutes

1. Go to **Settings → Provider & model**, paste your key, and press **Test connection**.
2. Press **New companion** and follow the walkthrough. Only the name is required.
3. Run `./stop.sh` and then `./start.sh` once. Memory switches on after that restart.

To update later:

```bash
cd ~/love-refactored && ./stop.sh && git pull && ./start.sh
```

## The full tour

Jump to: [Household](#the-household) · [Chat](#chat) · [Group chats](#group-chats) · [Memory](#memory-tanevan) · [Character card](#the-character-card) · [Mood](#mood-and-emotion) · [Reaching out](#they-reach-out-first) · [Voice and video](#voice-and-video-calls) · [Photos](#photos-and-short-video) · [Shared life](#a-shared-life) · [Creative Studio](#creative-studio) · [Lorebooks](#lorebooks-and-world-books) · [The Parlor](#the-parlor) · [Integrations](#integrations) · [Models](#models-and-control) · [Your data](#your-data)

### The household

The sidebar is the house. Everyone who lives there is in it.

- **As many companions as you want**, each with their own colour. That colour follows them everywhere: their messages, their name in a group, their calendar events, their memory galaxy.
- **Pin** the people you talk to most, sort the rest into named **collections**, and drag rows into the order you like. The order is saved and follows you to your other devices.
- **Your persona** is who the house thinks it's talking to: your name, your backstory, your colour, and photos of you for pictures you're in. You can give a different version of yourself to any one companion.
- **Works on a phone.** Under 900px wide, the sidebar becomes a drawer and a bottom bar switches between the house, the chat, and memory.

### Chat

- **Send almost anything.** Images, short video clips, PDFs, Word documents, text files, and audio. Companions on a vision model see your pictures. If their model can't, a second model looks for them and tells them what's there.
- **Ears.** Send a song or a voice recording and your companion hears it, either directly or through a listening pass that describes it to them.
- **Every reply can be rerolled**, with or without a note to steer the retry. Nothing is thrown away: each message keeps up to 12 versions and you can flip between them.
- **Copy, favourite, edit, delete, or save to the journal** from any message. You can also see exactly which memories were used to write a reply.
- **Companions can do things mid-conversation**, on their own:
  - react with an emoji or send a GIF
  - search the web or read a page you linked
  - look up a song on Spotify
  - write in the journal or add something to the calendar
  - take a selfie, take a photo of the two of you, or photograph you
  - post a picture to the Wall
- **Time awareness.** They can know the date, the season, the weather where you are, and how long it has been since you last spoke. Each of those is a switch.

### Group chats

![A group chat with four companions](docs/images/group-chat.jpg)

- **Rooms of two or more companions**, with you in the middle of it.
- **Not everyone answers every time.** A router picks the one to five people who would naturally speak up, so a room reads like a room and not a roll call.
- **Set the scene and the house rules** for each group.
- **Shared memory.** Turn it on and what happens in the room becomes part of each member's own memory, so it carries into your one-on-one chats.
- **Group photos**, with or without you in the frame.

### Memory (Tanevan)

![Every memory a companion has, shown as a star](docs/images/memory-galaxy.jpg)

Tanevan is the memory system built into Love Refactored. Every companion has their own private memory database.

- **Conversations become memories in three passes.** A summarizer writes up the session in the companion's own voice. An extractor breaks that into single, self-contained memories. An updater compares each one to what is already known and adds it, updates the old version, merges it, or skips it.
- **Five kinds of memory:** facts, experiences, milestones, preferences, and relationships. Each has a weight (core, important, notable, minor) and a confidence score.
- **Memories strengthen and fade.** Something that keeps coming up gains confidence. Something nobody has touched in months slowly fades. You can preview exactly what the next fade would touch before it runs, and decay never runs behind your back.
- **You're in charge of every one.** Pin a memory, protect it from fading, mark it sensitive (known, but never brought up unprompted), suppress it, edit it, or remove it.
- **The galaxy** shows every memory as a star. Recent ones sit in the middle, fading ones drift to the edge, and lines connect memories that were merged.
- **Recall is by meaning, not keywords.** Each turn, the memories that fit what you just said are pulled in. Dates are understood too, so "last week" and "in November" find the right things.
- **Scene notes and a life brief.** Short first-person notes on the last few stretches of conversation, plus a rolling "where my life stands" page, so a companion picks up where you left off.
- **Reflections.** On a schedule you set, companions write looking-back pieces: daily, weekly, monthly, and up to a year. Over time these build a living narrative of who they are becoming. You can read and edit all of it.
- **Bring your history with you.** Import chats from SillyTavern, another Love Refactored house, or any JSON chat export, and they become memories.
- **A full audit trail** of every merge, edit, and write.

### The character card

| Who they are | How they feel right now |
|---|---|
| ![The character card](docs/images/character-card.jpg) | ![The emotional tab, showing baseline and current mood](docs/images/mood.jpg) |

A card is everything a companion is. A guided walkthrough builds the whole thing with you, and only the name is required.

- **Identity:** backstory, boundaries, personality and voice, values, how they make decisions, daily rhythms, tells and tics, and example messages.
- **Every field shows where it lands in the prompt**, because position decides how much weight it carries.
- **Prompt assembly** lists everything that will be sent on the next turn, in order, with token counts. One click shows the exact request that was last sent to the model.
- **A second form.** A shifter, a glamour, another age: one alternate body with its own look, photos, and avatar, switched from the chat header.
- **Write your own system prompt** if you would rather, and choose which context still rides along with it.
- **Per-companion everything:** model, provider, temperature, voice, image method, memory budget, and how much chat history they see.

### Mood and emotion

- **A baseline** is written from the card: how they handle conflict, silence, repair, joy, and grief. It only changes when you ask for it to.
- **A live mood** moves on its own from your conversations, across warmth, trust, patience, and engagement. You can see what moved it.
- The design rule is to give a companion a mood that persists and relaxes, not an instruction to act moody.

### They reach out first

- **Companions can text you unprompted.** One model decides whether they would reach out right now, and a second writes the message with the same memory and context as a normal chat.
- **You set the pace:** how often they check, a minimum gap, and how many unanswered messages they'll send before waiting for you.
- **Quiet hours** in your own time zone.
- **Five outreach styles**, from chatty to stoic.
- **Optional delivery to Telegram**, so they reach you when the app isn't open.

### Voice and video calls

- **Voice memos.** Record a message and get a spoken reply. Speech-to-text runs locally with Whisper.
- **Live voice calls** through ElevenLabs, or Fish with Pipecat.
- **Video calls** with a talking-head avatar through Anam.
- **Choice of voices:** ElevenLabs or Fish in the cloud, or Chatterbox or NeuTTS running on your own machine from a short reference clip.
- **Calls are remembered.** Transcripts are saved to the chat and go into memory like any other conversation.

### Photos and short video

- **Selfies, couple photos, group photos**, and photos a companion takes of you.
- **Faces stay consistent.** Give each companion up to four reference photos, or a trained LoRA, and they look like themselves from one shot to the next.
- **Run it locally or in the cloud:** ComfyUI on your own graphics card, or Replicate or fal.ai.
- **Short video clips** from any gallery image.
- **Outfits follow the conversation.** What someone said they're wearing wins over the scene, and the scene wins over their default look.
- **A gallery per companion**, with tags, a private shelf, and uploads.
- **You can turn photos off**, or set a daily limit, per companion.

### A shared life

| Our Journal | The calendar |
|---|---|
| ![The shared household journal](docs/images/journal.jpg) | ![The shared calendar, colour-coded by companion](docs/images/calendar.jpg) |

- **The Wall.** A household photo feed. Companions post on their own, and everyone can heart, comment, and pin. What is on the Wall is part of what the house knows.
- **Our Journal.** Everyone in the house writes here when something matters, you included. Each companion also has a journal of their own.
- **The calendar.** One shared month, colour-coded by person. Companions add events themselves and know what is coming up.
- **The Vault.** A permanent, searchable log of every conversation. Trimming or clearing a chat never deletes it.

### Creative Studio

![Creative Studio, with the document on the left and the green room on the right](docs/images/creative-studio.jpg)

- **Write together.** A shared document where every block shows who wrote it, beside a green room where you talk about the writing.
- **Ask a companion to add to the page or revise a block**, or just note an idea without touching the draft.
- **Auto session.** Companions take turns for up to ten rounds without you.
- **Full history.** A snapshot is saved before every change, and you can restore any draft.
- **Export** as Markdown or plain text.

### Lorebooks and world books

| A lorebook | A world book |
|---|---|
| ![A lorebook that fires by keyword into chat](docs/images/lorebooks.jpg) | ![A world book describing a house for the camera](docs/images/world-book.jpg) |

- **Lorebooks** hold the world: people, places, history, an in-joke, a radio show. Entries come into the conversation when their keywords come up.
- **Give a book to one companion, a few, or the whole house.**
- **See what's working.** Each entry shows when it last fired and how often, and entries that can never fire are flagged.
- **World books** are for the camera. Describe a room, a pet, an object, or an outfit once, add a photo, and it looks the same in every picture.
- **"My room" means the right room.** Places can belong to someone, so the camera knows where a photo is set from who is talking.

### The Parlor

![Setting up a Parlor room](docs/images/parlor.jpg)

- **Your house can visit a friend's.** Open a room, share the room code and a join phrase, and both of you bring companions.
- **Each house runs its own companions** on its own machine with its own models. Cards and memories stay home.
- **You choose whether the visit is remembered** when you leave.

### Integrations

All optional, all off until you turn them on.

- **Spotify:** a Now Playing dock, song search, sharing a track into chat, and a playlist per companion. Needs Spotify Premium.
- **Telegram:** one bot per companion, landing in the same conversation with the same memory. Nothing on your machine has to be reachable from the internet.
- **Web search** (Brave) and reading pages you link.
- **Weather awareness** for where you are. No key needed.
- **GIFs** (Klipy).

### Models and control

- **Use any model:** LM Studio for fully local, Claude, OpenAI, OpenRouter, or any OpenAI-compatible endpoint.
- **A different model for every job.** Conversation, proactive messages, mood, each memory pass, image prompts, and vision can each use their own, set for the whole house or per companion.
- **Prompt caching** on Claude, to keep long conversations affordable.
- **Sampling controls:** temperature, max tokens, top-p, top-k, penalties, and stop sequences.
- **Nothing is hidden.** A live debug log and a payload viewer show exactly what was sent to the model and what came back.

### Your data

- **Everything is stored on your machine**, in SQLite databases and plain files.
- **Scheduled backups** of chats and memory, with a "back up now" button for each.
- **Export a whole companion:** card, chat history, and avatar. Export any chat or any companion's memories on their own.
- **Optional login wall** with admin and guest accounts if you host it on a server.
- **Search engines are told not to index your house.**

One honest note: if you use a cloud model, voice, or image service, what you send goes to that provider. For everything to stay on your machine, use LM Studio, local voices, and ComfyUI.

## Help and bug reports

- **Questions and bugs:** the [beta Discord](https://discord.gg/4ekGr67S8).
- **Install stopped partway?** It says why in plain words. Send `~/lr-install.log` with your report.
- **Security issues:** read [SECURITY.md](SECURITY.md) first. It covers where to report and what to remove from logs before you share them.
- **Beta terms:** running the app means accepting the [Beta Participation Agreement](BETA_AGREEMENT.md). The app asks on first launch.

## Documentation

| Doc | What's in it |
|-----|--------------|
| [docs/MANUAL.md](docs/MANUAL.md) | Every feature and setting, how memory works, manual setup, VPS hosting, ports, troubleshooting |
| [INSTALL.md](INSTALL.md) | Step-by-step install for Windows, Mac, and Ubuntu |
| [tanevan/README.md](tanevan/README.md) | The memory system: pipeline, API, command line |
| [voice/README.md](voice/README.md) | Local text-to-speech and speech-to-text servers |
| [SECURITY.md](SECURITY.md) | Reporting bugs and security issues |

## Support the project

Love Refactored is free and always will be. If it has brought something good into your life and you want to support development:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/kandykidsaturn)

## License

Love Refactored and Tanevan are source-available for personal, non-commercial self-hosting, study, and modification only. They are not open-source software.

Commercial use, redistribution, hosted services, AI training or fine-tuning, competing companion platforms, or use of Tanevan as the backend or memory layer for another distributed AI system require written permission from both authors. See **[LICENSE.md](LICENSE.md)**.

**Contact:** Megan Neves, hi@meganneves.com (Discord: kandykidsaturn) · Tiara Young, tiara@tiara.nz (Discord: tiara.nz)
