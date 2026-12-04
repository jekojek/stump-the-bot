# STUMP THE BOT

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jekojek/stump-the-bot/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jekojek/stump-the-bot/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**You pick the word. The bot guesses. Survive 6 guesses to stump it.**

Most word games make you guess the word. This one flips the table: you choose a secret 5-letter word, and a real entropy-solving bot tries to find it. Every guess it survives is +100 points; stump it and the round is worth 750. Six rounds, then your rank — from BOT BAIT to UNSTUMPABLE.

The bot is a genuine solver, not a scripted pretender: it picks each guess by maximum expected information gain over the words still possible, with a precomputed best opener (RATES). It solves the average word in about 3.4 guesses — and only 5 words in the whole 2,111-word list survive all six. Picking a word that lasts is the skill.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No install, no network: plain static files under `game/`, all sounds made live by WebAudio.

## Rules

1. Pick a secret 5-letter word — click the letters, type on your keyboard, or hit SURPRISE ME.
2. The bot guesses. Green = right letter, right spot. Yellow = in the word, wrong spot. Grey = not in it.
3. Each guess you survive is +100. Stump the bot (all 6 guesses missed): +750. Six rounds per game.

## Controls

- Mouse: click the on-screen keyboard, SURPRISE ME, LOCK IT IN.
- Keyboard: type letters, Backspace erases, Enter locks in.
- SOUND and JUICE toggles in the top-right; `?` re-opens the how-to.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xesesfrd&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
