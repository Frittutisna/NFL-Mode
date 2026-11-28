# NFL Mode v4.0.0-beta

## TLDR
- **Players**: Join the lobby, line up in the correct slot, and click Ready. Check the [Player Card](https://github.com/Frittutisna/NFL-Mode/blob/main/PowerPoint/Player.png) or type `/nfl help` or `/nfl whatIs [term]` in chat if needed.
- **Hosts**: See the [Manual](#manual) below.

## Links
- [Balancer](https://github.com/Frittutisna/Balancer)
- [Example Card](https://github.com/Frittutisna/NFL-Mode/blob/main/PowerPoint/Example.png)
- [Flowchart](https://github.com/Frittutisna/NFL-Mode/blob/main/Flowchart/Flowchart.pdf)
- [Player Card](https://github.com/Frittutisna/NFL-Mode/blob/main/PowerPoint/Player.png)
- [PowerPoint](https://github.com/Frittutisna/NFL-Mode/blob/main/PowerPoint/PowerPoint.pdf)
- [Script](https://github.com/Frittutisna/NFL-Mode/blob/main/Script.js)

## Lobby
<table style="text-align:center">
    <thead>
        <tr>
            <th style="text-align:center"><strong>Phase</strong></th>
            <th style="text-align:center"><strong>Time</strong></th>
            <th style="text-align:center"><strong>Song Count</strong></th>
            <th style="text-align:center"><strong>Guess Time</strong></th>
            <th style="text-align:center"><strong>Difficulty</strong></th>
            <th style="text-align:center"><strong>Song Mix</strong></th>
            <th style="text-align:center"><strong>Code</strong></th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style="text-align:center"><strong>Regulation</strong></td>
            <td style="text-align:center" rowspan="2">60 minutes</td>
            <td style="text-align:center">11–20</td>
            <td style="text-align:center" rowspan="2">15 seconds</td>
            <td style="text-align:center" rowspan="2">0–40</td>
            <td style="text-align:center" rowspan="2">Watched with Random Rig Distribution</td>
            <td style="text-align:center" rowspan="2">
                <details>
                    <summary>Click</summary>
                    <code style="word-break: break-all">e0g0p21111100130p000011110000000p11111111111100f051o000000f11100k012r02i0a46533a11002s011111111100140111002s01a111111111102a11111111111hg1ka03-11111--</code>
                </details>
            </td>
        </tr>
        <tr>
            <td style="text-align:center"><strong>Overtime</strong></td>
            <td style="text-align:center">0–5</td>
        </tr>
    </tbody>
</table>

## Lineup
The team listed first on Challonge is the Away team and lines up 1-4
<table style="text-align:center">
    <thead>
        <tr>
            <th style="text-align:center"><strong>Tier</strong></th>
            <th style="text-align:center"><strong>Role</strong></th>
            <th style="text-align:center"><strong>Multiplier</strong></th>
            <th style="text-align:center"><strong>Job</strong></th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style="text-align:center"><strong>T1</strong></td>
            <td style="text-align:center">OP/Captain</td>
            <td style="text-align:center" rowspan="2">2</td>
            <td style="text-align:center">Score points on offense; can call <code>/nfl push</code></td>
        </tr>
        <tr>
            <td style="text-align:center"><strong>T2</strong></td>
            <td style="text-align:center">DP/Vice-Captain</td>
            <td style="text-align:center" rowspan="2">Prevent points on defense</td>
        </tr>
        <tr>
            <td style="text-align:center"><strong>T3</strong></td>
            <td style="text-align:center">DP</td>
            <td style="text-align:center" rowspan="2">1</td>
        </tr>
        <tr>
            <td style="text-align:center"><strong>T4</strong></td>
            <td style="text-align:center">OP</td>
            <td style="text-align:center">Score points on offense</td>
        </tr>
    </tbody>
</table>

## Scoring
- **Possession**: Away attacks on Song 1 and possession swaps after every song except for Home attacking on Song 11.
- **Normal Play**: Calculated as `Attacking OPs - Defending DPs` with T1 and T2 counting double.
- **Push**: Either team's Captain can type `/nfl push` during a Regulation song (up to 3 times per game). Everyone joins the play, DIFF becomes `Attacking Total - Defending Total`, and outcomes shift.
- **Rouge**: If anyone on one team guessed correctly and the entire opposing team missed, the guessing team earns 1 point.
<table style="text-align:center">
    <thead>
        <tr>
            <th style="text-align:center"><strong>Result</strong></th>
            <th style="text-align:center"><strong>Normal DIFF</strong></th>
            <th style="text-align:center"><strong>Push DIFF</strong></th>
            <th style="text-align:center"><strong>Attacking</strong></th>
            <th style="text-align:center"><strong>Defending</strong></th>
            <th style="text-align:center"><strong>OT1</strong></th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td style="text-align:center">TD + 2PC</td>
            <td style="text-align:center" colspan="2">> 2</td>
            <td style="text-align:center">8</td>
            <td style="text-align:center" rowspan="3">N/A</td>
            <td style="text-align:center" rowspan="6">Continues</td>
        </tr>
        <tr>
            <td style="text-align:center">Touchdown</td>
            <td style="text-align:center">2</td>
            <td style="text-align:center">1 or 2</td>
            <td style="text-align:center">7</td>
        </tr>
        <tr>
            <td style="text-align:center">Field Goal</td>
            <td style="text-align:center">1</td>
            <td style="text-align:center" rowspan="2">N/A</td>
            <td style="text-align:center">3</td>
        </tr>
        <tr>
            <td style="text-align:center">Rouge</td>
            <td style="text-align:center" rowspan="2">0 or -1</td>
            <td style="text-align:center" colspan="2">1</td>
        </tr>
        <tr>
            <td style="text-align:center">Punt</td>
            <td style="text-align:center">0</td>
            <td style="text-align:center" colspan="2">N/A</td>
        </tr>
        <tr>
            <td style="text-align:center">Safety</td>
            <td style="text-align:center">-2</td>
            <td style="text-align:center">N/A</td>
            <td style="text-align:center" rowspan="2">N/A</td>
            <td style="text-align:center">2</td>
        </tr>
        <tr>
            <td style="text-align:center">Defensive TD</td>
            <td style="text-align:center">< -2</td>
            <td style="text-align:center">< 0</td>
            <td style="text-align:center">7</td>
            <td style="text-align:center">Ends</td>
        </tr>
    </tbody>
</table>

## Ending
- **Mercy Rule**: Ends the game early if the trailing team can no longer mathematically catch up.
- **Overtime**: Played if tied after Regulation; Away attacks first. Defensive TD on Song 21 wins immediately; otherwise, whoever leads after Song 22 or later wins.
- **Tiebreakers**: Games tied after Song 25 end in a draw unless a winner is required; evaluated using Overtime results in order:
  1. **Weighted Total** (T1 and T2 count double)
  2. **Captains**
  3. **Vice-Captains**
  4. **T3s**
  5. **Defending Team on Song 25**

## Manual

Only the lobby host needs the [Script](https://github.com/Frittutisna/NFL-Mode/blob/main/Script.js) installed with Tampermonkey:
1. Copy-paste the lobby code.
2. Run `/nfl howTo` to configure the script: `/nfl setHost`, `/nfl setTeams`, `/nfl setSeries`, `/nfl setGame`, `/nfl setKnockout`.
3. Once everyone is ready, run `/nfl start`. (If started by mistake, run `/nfl resetGame`, return to lobby, then run `/nfl start` again.)
4. After each game, open the auto-downloaded (or download with `/nfl export`) HTML scoresheet, copy the top row, and post it in `#game-reporting` along with the scoresheet and JSON.