# ZZ · First match

Both players start with 100 coins. Squad War deals three pairs of fighters. Duel deals one. Each round is an open auction for the two fighters on screen.

## Finding a match

Open the game and tap **Quick Play** to find a public opponent in the current mode. Everyone plays as a guest. There are no sign-in screens or setup prompts before the first game or between matches. After 10 seconds without a rival, you can choose **Play computer**, **Keep searching** or **Quit**. Practice starts only when you choose it and the server confirms you left the queue. If a real match was already confirmed, you enter that match. Both players must check in before the server starts the clock. A private invite uses a separate room. **Practice** always starts against the computer.

## Player profiles and rating

The game assigns a guest name and portrait automatically. You can keep them for every match, including ranked play, or tap your avatar to change them at any time outside a match. During live bidding, both players can see the other’s ranked record and position. Opening a profile keeps the timer running.

Scored Quick Play matches affect one shared Elo rating across both modes. Private invitations, practice and walkovers leave that rating unchanged. After both players have bid, leaving Quick Play locks the departing player's bids and combat controls. The other player can finish the match. The results screen and [leaderboard](README.md#competition) show the updated record.

## Bidding

1. Tap either portrait and type a whole number of coins. The tap selects a fighter. **Place bid** submits the amount. The minimum opening offer is one coin. Squad War reserves one coin for every later round.
2. Both players see both bids. A crown marks the leader on each fighter. To raise, type an amount above the lead or tap a suggested total. For example, a lead of 8 offers 10, 12, 15 and 20 when affordable. You can still type 9. Tapping a suggestion selects that fighter and fills the amount. Only **Place bid** submits it. The server accepts the first valid bid at a price.
3. You can have one active bid. Bidding on the other fighter releases the previous bid. If your rival was behind on that fighter, they take the lead again.
4. Bidding opens after three seconds in Quick Play and two seconds in private matches or practice. Each auction lasts 16 seconds. A late bid leaves up to four seconds to respond, with a hard stop at 24 seconds from opening. In live play the server clock decides.
5. When the clock expires, the leader on each fighter pays their own bid. An outbid player pays nothing and earns no pick for that round. If a player never bids in the entire match, it ends in a walkover without a recorded result.

## Example Duel

| Action | Zoro | Yuji |
| --- | --- | --- |
| A bids 17 on Zoro | A leads at 17 | Open |
| B bids 24 on Zoro | B leads at 24, A trails at 17 | Open |
| A switches to Yuji for 9 | B leads at 24 | A leads at 9 |
| Time expires | B pays 24 and has 76 left | A pays 9 and has 91 left |

If A stays on Zoro at 17, B wins Zoro for 24. A keeps all 100 coins and has an empty slot. Yuji enters the fight as A’s stand-in with each stat reduced by 10.

## Battle

- After the final auction, both players can ready up to finish the review early. If both bid, a three-second countdown leads into a single 60-second fight. The clock keeps running for both players even if one disconnects. In practice, the computer controls the rival.
- Fighters you won enter in order. Tag between them in Squad War. A bidder who won no picks uses the other fighter from their last contested auction, with ten points deducted from each stat. A stand-in never changes the auction record or wallet.
- Punch, kick, move, guard and activate your [three techniques](ARENA-MOVES.md). An attack needs to connect before the clock reaches zero. The higher total damage wins. Landed hits break a tie, then the result is a draw. Unspent coins do not award damage.
- Open Training to pick two base fighters and go straight to an unranked computer fight.

## Usability review

Give five new testers a phone without a walkthrough. Observe whether they can find a rival with Quick Play, invite a friend, bid an exact amount, identify the leader, switch after being outbid and explain their final wallet. Ask what they would change on replay. Test a refresh during bidding and measure whether the on-screen keyboard obscures offers. Record human findings separately from automation.

Before a wider release, review 100 first games and interview ten people, including people who quit or lost. Target 80% completion and 40% of completers starting again within ten minutes. Report second completions separately by first result and opponent type. These targets still need human playtesting.
