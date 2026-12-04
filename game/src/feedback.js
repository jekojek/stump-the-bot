// feedback.js — score a guess against a secret word, the way the coloured
// tiles work: green = right letter in the right spot, yellow = the letter is
// in the word but in another spot, grey = the letter is not in the word.
//
// Duplicate letters follow the standard rule, greens first: a yellow is only
// given while unmatched copies of that letter remain in the secret. So
// guessing LLAMA against a secret with one L gives one green/yellow at most,
// never two. The bot and the player see exactly the same marks.
function scoreGuess(guess, secret) {
  const marks = ['grey', 'grey', 'grey', 'grey', 'grey'];
  const left = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 5; i += 1) {
    if (guess[i] === secret[i]) marks[i] = 'green';
    else left[secret.charCodeAt(i) - 97] += 1;
  }
  for (let i = 0; i < 5; i += 1) {
    if (marks[i] === 'green') continue;
    const code = guess.charCodeAt(i) - 97;
    if (left[code] > 0) {
      marks[i] = 'yellow';
      left[code] -= 1;
    }
  }
  return marks;
}

// The five marks packed into one short string ('g' green, 'y' yellow, 'x' grey),
// used as the key that groups candidate words by how a guess would score them.
function patternKey(guess, secret) {
  const marks = scoreGuess(guess, secret);
  let key = '';
  for (let i = 0; i < 5; i += 1) key += marks[i] === 'green' ? 'g' : marks[i] === 'yellow' ? 'y' : 'x';
  return key;
}
