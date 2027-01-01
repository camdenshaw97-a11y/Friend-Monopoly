# Friend Monopoly: what changed, and when

Every change to the game gets an entry here, newest first. The version number is the same one
shown in small print on the TV's start screen and on the phone join screen, so you can tell at a
glance which version a screen is running.

Times are Pacific.

## 1.16 · January 1, 2027

- The launcher's "Manage running games" panel can now watch this game: with the admin PIN it opens the TV's
  view of a room, without sound and without any controls. A watcher doesn't count as a TV or a player.

## 1.15 · January 1, 2027

- Game Night's launcher can now end a game that was left running. With the admin PIN, its "Manage running
  games" panel lists the rooms open here and ends any of them. Every TV and phone in an ended room shows
  "This game was ended" and forgets it, so the room can't come back by itself. Saved games are kept.
- The same panel shows who is connected right now, by name.

## 1.14 · December 26, 2026

- **A new look**, in step with the newer games. The lobby's join card is a title deed, every player's seat is a deed in their color, and the name wears the ribbon from the middle of the board. New lettering for the small text (Outfit), flatter panels, bigger numbers.
- **Admin controls.** Menu, then Admin controls, then the PIN (`ADMIN_PIN` on the server). Pause, play a turn for someone, end the bidding, add 10 minutes, let someone out of jail, fix anyone's cash, make someone else captain, rename, kick, and block a name from coming back.
- **Pause.** The captain, an admin or the TV can stop every clock, the game clock too. It picks up where it was, even after a server restart.
- **The captain's phone sets up the game**: board, cards, how it ends, both clocks and the bots. The TV still can: click any tile.
- **How it went.** The last screen charts everyone's net worth turn by turn, on the TV and on phones, with the big moments: sets completed, monster rents, bankruptcies.
- Phones have a **How to play**, a menu, a QR code and a share button. The TV lobby shows the game in four steps, and player plates show what they still need to finish a set.
- A kicked phone can no longer slip back in on its old key.

## 1.13 · December 26, 2026

**A walkthrough for first-time hosts**
- The TV now walks people through the start, one step at a time: whoever is in charge scans in first, then everyone else joins,
  and it says who has to tap start. It leaves by itself when the game starts.
- On the phone in charge, a card says what to do next, with a start button when the game is ready.
- "Skip the walkthrough" (TV) and "Hide" (phone) are remembered. A small button brings it back.
- Opening the TV page on a phone now offers to set that phone up as the TV, full screen, from Game Night.
- It is the same file, guide.js, in every game. It only reads the lobby and presses its buttons.

## 1.12 · December 19, 2026

- **Phones only.** No TV needed any more. On the join screen, type your name and tap **No TV? Start a phones-only game**: that phone starts the room and joins it, and everyone else joins with its code as usual.
- In a phones-only game every phone gets a **Board** button that shows the TV screen right on the phone, full size and turned sideways. The phone that started the game sees the real TV screen there, so its settings and buttons work; everyone else sees a view-only copy with the sound off.
- The starting phone keeps the TV screen running out of sight, so the room keeps its big-screen controls, sound and backup: a refresh, or a server restart, brings the game back from that phone.
- A game started on a TV works exactly as before; the Board button only shows in phones-only games.
- Shared code: `phones.js` (the same file in every TV-led game), a few lines in `tv.html` (`?frame=own|view`), and a `phones` flag on the room in `server.js`.

## 1.11 · December 17, 2026

- **Player profiles.** A phone with a Game Night profile now shows a "Play as" switch on the join screen: Guest (the default) or the player's own profile. Phones without a profile get a small "Track your stats" link to the hub.
- When a game ends, the results of everyone who played as their profile are saved to their stats on the Game Night hub (win or loss, score, and a few numbers from this game). Guests and bots are never saved, and nothing is sent when nobody played as a profile.
- Saving needs `RESULTS_KEY` on Render (the `game-night-profiles` env group). Without it the game plays exactly as before.
- Shared code: `profiles.js` (the server side) and the "Game Night profiles" block at the end of `common.js`. Master copies live in the Game-Night repo under `profiles/`.

## 1.10 · December 17, 2026

**Back to Game Night**
- Every phone and TV page now has a way back to the Game Night page (friendgamenight.onrender.com) to switch games. It is the same in every game on Game Night.
- Phone: a small house button at the left of the top bar, by your token while you're in a game, and in the top-left corner on the join screen.
- TV: a "Game Night" tab at the top. It fades away after a few seconds so it stays off the screen, and comes back when you move the mouse.
- If the page is in a room it asks first ("Switch games?"), since leaving takes this phone out of the game, or takes the big screen away. On the join screen it goes straight back.

## 1.9 · December 14, 2026

**Bot difficulty, bot by bot**
- Every bot in the TV's player list now has its own difficulty slider: Rookie, Easy, Normal, Hard or Expert. New bots start at Normal, which plays exactly like bots did before. Slide it and let go; it takes effect straight away.
- Rookie: passes on about a third of the properties it could buy, builds only now and then with a big cash cushion, bids low in auctions, never offers trades and says yes to trades that are slightly bad for it. Easy: a milder version of that.
- Hard: buys almost everything, builds sooner with a thinner cushion, bids closer to full price, bids a property up to stop you finishing a set, offers trades more often and wants a better deal before saying yes.
- Expert: all of that, sharper: keeps the least cash back, bids up to 140% of the price to block a set, and only takes trades that clearly favour it.
- The player list on the TV is a touch tighter so a full table of eight fits; before, the fourth row was cut off.
- The setting is kept if the server restarts mid-game.

## 1.8 · December 11, 2026

**Phones**
- A new screen now always opens at its top. Before, the scroll from the join page (or from the phone's keyboard) carried over after joining, so the top of the lobby or the game (your name, the room code) could open cut off.

**Join a game list**
- The Game Night page's "Join a game" list no longer offers a room that everyone has left. The `/rooms` list now counts only the phones connected right now, and leaves off a room with no phone and no TV open. Before, a finished or abandoned game stayed on the list, with its old player count, for up to 45 minutes.

## 1.7 · December 11, 2026

**Join from the Game Night page**
- Every room code now starts with this game's own letter, **M** (for example MKMT). The other
  three letters are still random. That first letter is how the Game Night page
  (friendgamenight.onrender.com) knows which game a code belongs to, so a friend can tap
  "Join a game" there, type the code, and land in this room without being sent this game's link.
- New `/rooms` address: lists the rooms open right now (code, how many people are in, and whether
  the game has started; no names) for that "Join a game" button. Only the Game Night page may read
  it from another site. Rooms quiet for 45 minutes are left off the list.
- Nothing else changed: same rules, same screens.

## 1.6 · October 27, 2026

**Your photo as your piece**
- In the lobby, under the emoji pieces: **Use a photo**. On a phone that opens the usual picker,
  so you can take a photo or pick one from your camera roll (or any image file on a computer).
  The phone crops it to a square and shrinks it before sending, so it's quick.
- Your photo is your piece on the board, in your panel on the TV, in the lobby, in the chat and
  trade lists, and on the final ranking, inside your color ring.
- **Change** picks another; **✕** goes back to your emoji. Picking an emoji does the same. Your
  photo is remembered on your phone for next time, and saved games keep it.
- Only real images are accepted, and they're kept small.

## 1.5 · October 27, 2026

**The phone's buttons stay put**
- The top card on the phone (Your turn, Buy, Auction, You owe, Chance, waiting) is now always
  the same height, so the tabs and everything under them never jump around between turns and
  nobody taps the wrong thing.
- To fit, buying and auctions show a short version of the property card (rent, rent with the
  set, hotel rent, house price). **Full card ›** opens the whole thing. The auction's countdown
  sits under the high bid, and Pass is next to Bid.
- The ROLL button is a little smaller to make room.

## 1.4 · October 26, 2026

**Leaving mid-game**
- **Leave the game** link at the bottom of every phone during a game. It asks first, in the
  game's own style, and says what happens: you're out for good, your cash goes back to the bank
  and your properties go up for auction (or, if you're in the middle of owing someone, everything
  goes to them). Everyone else keeps playing; with one player left, they win.
- Leaving while it's someone else's move no longer cuts their move short: their piece finishes,
  then the leaver's properties are auctioned, then the next turn starts. Leaving on your own turn
  moves the game straight on.
- The TV shows "NAME LEFT", the plate says LEFT instead of BANKRUPT, and so does the final
  ranking. Other phones get a note.
- **Fix:** long names on the narrow spaces (Connecticut, Mediterranean) were splitting mid-word.

## 1.3 · October 25, 2026

**Build a whole set from one tap**
- When you own a whole color group, opening any street in it shows the set: every street with
  its houses, a NEXT tag on the one the next house goes on, and **Build a house** / **Sell a
  house** buttons that always keep the set even. No more opening each street in turn. The
  usual even-building rule still decides where the next house lands (fewest houses first).
- **Fix:** "Nobody yet. Scan the code to join." is centered in the players box.

## 1.2 · October 25, 2026

**Boards that look like where they are, colors, and a few fixes**
- **Themed boards.** Each board has its own look on the TV: San Diego is sand, sea and
  palms with a sunset band; Las Vegas is a dark board with a neon star, dice and card suits;
  Classic stays classic. The room behind the board changes color to match.
- **Pick your color** in the lobby, next to your piece. It's the ring behind your emoji on the
  board and the color of your panel. Remembered for next time, like your piece.
- **JOIN CODE** button in the bottom right of the TV during a game: tap it for a big QR code
  and the room code, for anyone who needs to get back in.
- **Add time** to a timed game from the TV: +5, +10, +15 or +30 minutes in the tools row.
- **Fix:** the Log tab on phones drew a giant ROLL button over the entries (a log line about a
  roll was picking up the roll button's style). Log lines are styled on their own now.
- **Fix:** the "what's happening" bar on the TV sizes itself to the name of the place instead
  of cutting it off; long names on the narrow spaces (Cosmopolitan, Chinatown) fit their cells.
- The TV's tool chips wrap to two rows so they stay under the log.

## 1.1 · October 25, 2026

**Polish, bots, chat, and more going on**
- **Bots.** The TV can add up to 8 bots in the lobby (**+ Add a bot**). They roll, buy what they
  can afford, bid at auctions, build on their sets, pay their debts, answer your trade offers
  sensibly, and go shopping for the last property of a set now and then. Each one plays a
  slightly different game.
- **Chat.** A Chat tab on the phone: private, one-to-one messages between players. Nothing
  shows on the TV.
- **Any emoji as your piece.** The lobby has eight quick picks and a box for any emoji from your
  keyboard. Your pick is remembered for next time.
- **Bidding clock.** Set on the TV (10, 15, 20 or 30 seconds). Every bid restarts it; the TV
  shows the countdown, calls "going once… going twice…", and ticks through the last five seconds.
- **More happening on the TV:** money flies between players when rent and purchases change
  hands, a SOLD stamp lands on a bought space, coins burst at GO, bars slam over the jail, the
  screen shakes on a big rent or a bankruptcy, DOUBLES! and MONOPOLY! banners (with the set
  lighting up and a fanfare when someone completes a color group), little houses with roofs
  instead of squares, and new sounds for all of it.
- **Phone cleanup.** Roomier layout; your properties are one line each, and tapping one opens
  its card with Build / Sell / Mortgage and the reason when something isn't allowed; a cleaner
  trade builder with +50/+100 buttons and a plain-English summary of the offer; incoming offers
  shown side by side.
- **Dialogs in the game's own style** on both screens: no more browser pop-ups for mortgaging,
  bankruptcy, saving, ending a game or leaving.
- **TV fixes:** the lobby no longer overflows its boxes, the log fills its box with no gap, the
  "what's happening" box names the right player, plate badges no longer cover the net worth.

## 1.0 · October 25, 2026

**The first version**
- Fourth game in the collection and the first board game, built the same way as Friend Feud,
  Friend Jeopardy and Friend Wheel: the board on the TV, a 4-letter room code or QR code to
  join, the same reconnecting and "survives a server restart" behavior.
- 2 to 8 players, each on their own phone, each with their own piece. The game is the banker.
  Tap ROLL; the TV walks your piece round the board.
- The official rules: $1,500 to start, $200 for GO, nothing on Free Parking, doubles roll again
  and three in a row go to jail, auctions for declined properties, rent doubled on a whole
  unimproved color group, even building with 32 houses and 12 hotels in the bank, mortgages at
  half with 10% to lift, jail with three rolls / $50 / a card, bankruptcy to a player or to the
  bank (with its properties auctioned).
- Trading any time from your phone: properties, cash and jail cards, with accept, decline and
  counter.
- Chance and Community Chest with the real effects, in two decks: Classic and an 18+ Late Night
  deck.
- Three boards (Classic, San Diego, Las Vegas) and a board editor on the TV for your own.
- Two ways to end, chosen on the TV: a time limit of any length (then ranked by net worth, with
  the bankrupt placed below by who went out last), or last player standing. An optional turn
  clock, and the game plays for a phone that has dropped off.
- Save a game from the TV and pick it up another night; everyone rejoins with the same name.
- Awards on the closing screen: Slumlord, Best Tenant, Jailbird, Big Spender.
- `npm test` plays whole games against the server and checks the rules.
