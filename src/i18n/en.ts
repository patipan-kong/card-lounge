// English UI text, keyed by message id. `{name}` placeholders are filled by t(). The Thai catalog (th.ts) must have
// exactly these keys; the compiler enforces it.
export const en = {
  'app.title': 'The Card Lounge',
  'app.subtitle': 'Classic Card Games',
  'app.version': 'Version {version}',

  'game.crazyEights': 'Crazy Eights',
  'game.crazyEights.tagline': 'Match the rank or suit. Eights are wild. Lowest penalty wins.',

  'title.newMatch': 'New match',
  'title.resume': 'Resume match',
  'title.resumeDetail': '{format} · Round {round} of {total}',

  'settings.language': 'Language',
  'settings.speed': 'AI speed',
  'speed.normal': 'Normal',
  'speed.fast': 'Fast',

  'format.title': 'Choose a format',
  'format.quick': 'Quick',
  'format.standard': 'Standard',
  'format.extended': 'Extended',
  'format.rounds': '{count} rounds',
  'format.start': 'Start match',

  'common.back': 'Back',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.ok': 'OK',

  'howto.title': 'How to play',
  'howto.1': 'Everyone starts with five cards. Play one card that matches the top card’s rank or suit.',
  'howto.2': 'Eights are wild: play one at any time and choose the next suit.',
  'howto.3': 'No matching card? Draw one. If it fits you may play it, or keep it and end your turn.',
  'howto.4': 'The round ends when someone plays their last card. Cards left in your hand are penalty points: eight 50, J Q K 10, ace 1, others their number.',
  'howto.5': 'After the last round, the lowest total penalty wins.',

  'confirm.abandon.title': 'Start a new match?',
  'confirm.abandon.body': 'Your Crazy Eights match in progress will be abandoned.',
  'confirm.abandon.ok': 'Abandon and start',

  'table.round': 'Round {round}/{total}',
  'table.menu': 'Menu',
  'table.you': 'You',
  'table.points': '{points} pts',
  'table.stock': 'Stock: {count} cards',
  'table.discard': 'Discard pile',
  'table.chosenSuit': 'Play {suit}',
  'table.hand': 'Your hand',

  'prompt.yourTurn': 'Your turn: play a card that matches the rank or suit.',
  'prompt.yourTurnSuit': 'Your turn: play a {suit} card or an eight.',
  'prompt.draw': 'No matching card. Draw from the stock.',
  'prompt.drawn': 'You drew a playable card. Play it or keep it?',
  'prompt.pass': 'Nothing to play and nothing to draw.',
  'prompt.waiting': '{name} is playing…',
  'prompt.tapToSpeed': 'Tap the table to speed up.',
  'prompt.clickToSpeed': 'Click the table to speed up.',

  'action.play': 'Play it',
  'action.keep': 'Keep',
  'action.pass': 'Pass',

  'bubble.drew': 'Drew a card',
  'bubble.passed': 'Passed',
  'bubble.kept': 'Kept the card',
  'bubble.chose': 'Chose {suit}',

  'suit.C': 'Clubs',
  'suit.D': 'Diamonds',
  'suit.H': 'Hearts',
  'suit.S': 'Spades',
  'suitPicker.title': 'Choose the next suit',
  'suitPicker.suggested': 'Suggested',

  'rank.2': '2', 'rank.3': '3', 'rank.4': '4', 'rank.5': '5', 'rank.6': '6', 'rank.7': '7', 'rank.8': '8', 'rank.9': '9',
  'rank.T': '10', 'rank.J': 'Jack', 'rank.Q': 'Queen', 'rank.K': 'King', 'rank.A': 'Ace',
  'card.name': '{rank} of {suit}',

  'summary.roundTitle': 'Round {round} of {total}',
  'summary.wentOut': '{name} went out!',
  'summary.youWentOut': 'You went out!',
  'summary.blocked': 'Blocked round: nobody could play.',
  'summary.left': 'Cards left',
  'summary.round': 'Round',
  'summary.total': 'Total',
  'summary.next': 'Next round',
  'summary.results': 'See results',

  'results.title': 'Match results',
  'results.youWin': 'You win!',
  'results.youShareWin': 'You share the win!',
  'results.youPlaced': 'You placed {place}',
  'results.place.1': '1st', 'results.place.2': '2nd', 'results.place.3': '3rd', 'results.place.4': '4th',
  'results.tie': 'Tied',
  'results.lowestWins': 'Lowest total penalty wins.',
  'results.playAgain': 'Play again',
  'results.menu': 'Main menu',

  'menu.title': 'Menu',
  'menu.resume': 'Resume',
  'menu.leave': 'Save and leave',
  'menu.leaveNote': 'Your match is saved. Resume it from the main menu.',

  'notice.matchDiscarded': 'Your saved match could not be loaded and was removed.',
  'notice.saveReset': 'Your saved data could not be read and was reset.',
  'notice.newerVersion': 'Your progress was saved by a newer version of the game, so this version will not change it.',
  'notice.storage': 'Progress cannot be saved right now.',

  'character.c1': 'Ava', 'character.c2': 'Ben', 'character.c3': 'Chai',
  'character.c4': 'Dara', 'character.c5': 'Elle', 'character.c6': 'Finn',
} as const

export type MessageId = keyof typeof en
