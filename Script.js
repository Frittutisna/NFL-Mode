// ==UserScript==
// @name         AMQ NFL Mode
// @namespace    https://github.com/Frittutisna
// @version      4.0.4-beta
// @description  Script to track NFL Mode on AMQ
// @author       Frittutisna
// @match        https://*.animemusicquiz.com/*
// @grant        GM_xmlhttpRequest
// @connect      uguu.se
// @connect      litterbox.catbox.moe
// ==/UserScript==

(function() {
    'use strict';
    let playersMap = {};

    let config = {
        delay           : 500,
        gameNumber      : 1,
        hostId          : -1,
        teamNames       : {away: "Away", home: "Home"},
        captains        : [1, 5],
        knockout        : false,
        isTest          : false,
        seriesLength    : 3,
        lengths         : {reg: 16, ot: 4},
        seriesStats     : {awayWins: 0, homeWins: 0, draws: 0, history: []},

        links: {
            readme      : "https://github.com/Frittutisna/NFL-Mode/blob/main/README.md",
            flowchart   : "https://github.com/Frittutisna/NFL-Mode/blob/main/Flowchart/Flowchart.pdf",
        },

        selectors: {
            playIcon    : "fa-play-circle",
            pauseIcon   : "fa-pause-circle",
            pauseBtn    : "qpPauseButton",
            returnBtn   : "qpReturnToLobbyButton",
            lobbyName   : "mhRoomNameInput",
            lobbyChange : "mhChangeButton",
            swalConfirm : '.swal2-confirm'
        }
    };

    const match = {
        isActive        : false,
        songNumber      : 0,
        scores          : {away: 0, home: 0},
        pushes          : {away: 3, home: 3},
        pushActive      : false,
        canPush         : false,
        possession      : 'away',
        history         : [],
        period          : 'REGULATION',
        otRound         : 0,
        pendingPause    : false,
        winProbHistory  : [],
        lastRealProb    : 0.5
    };

    const gameConfig = {
        doubleMultiplier    : 2,
        doubleSlots         : [1, 2, 5, 6],
        awaySlots           : [1, 2, 3, 4],
        homeSlots           : [5, 6, 7, 8],
        opsRelativeIndices  : [0, 3],
        dpsRelativeIndices  : [1, 2],
        posNames            : ["T1", "T2", "T3", "T4"]
    };

    const TERMS = {
        "away"              : `The team listed first on Challonge. They have possession on odd songs`,
        "home"              : `The team listed second on Challonge. They have possession on even songs`,
        "possession"        : `The state of being the Attacking Team. Away attacks on odd songs and Home attacks on even songs`,
        "attacking"         : "The team currently with Possession. Their main role is to score points",
        "defending"         : "The team currently without Possession. Their main role is to prevent the other team from scoring",
        "op"                : "Offensive Player (Slots 1, 4, 5, and 8). Their main role is to score points when their team has possession",
        "dp"                : "Defensive Player (Slots 2, 3, 6, and 7). Their main role is to prevent the other team from scoring when their team doesn't have possession",
        "captain"           : "The designated player on each team (defaults to T1: Slots 1 and 5) who can call a Push",
        "push"              : "Called by a Captain during a Regulation song (3 per game). Everyone joins the play and scoring shifts to TD + 2PC, Touchdown, Punt, or Defensive TD",
        "diff"              : "Difference. Subtract Defending DPs' score from Attacking OPs' score (or total team scores during a Push)",
        "td + 2pc"          : "DIFF > 2. Attacking Team gets 8 points",
        "touchdown"         : "DIFF = 2 (1 or 2 on Push). Attacking Team gets 7 points",
        "field goal"        : "DIFF = 1 (Non-Push only). Attacking Team gets 3 points",
        "rouge"             : "DIFF = 0 or -1 (Non-Push only), and exactly 1 team got it right. That team gets 1 point",
        "punt"              : "DIFF = 0 or -1 (Non-Push) or DIFF = 0 (Push) when no Rouge applies. No points awarded",
        "safety"            : `DIFF = -2 (Non-Push only). Defending Team gets 2 points. Wins the game if it happens on Song ${config.lengths.reg + 1}`,
        "defensive td"      : `DIFF = -3 (< 0 on Push). Defending Team gets 7 points. Wins the game if it happens on Song ${config.lengths.reg + 1}`,
        "mercy rule"        : "Ends the game early if the trailing team cannot mathematically catch up with the songs remaining",
        "regulation"        : `Songs 1-${config.lengths.reg}. Away attacks on odd songs, Home attacks on even songs`,
        "overtime"          : `Songs ${config.lengths.reg + 1}-${config.lengths.reg + config.lengths.ot}. Played if tied after Regulation, Away gets first possession`,
        "sudden death"      : `Overtime ends after a Safety or Defensive TD on Song ${config.lengths.reg + 1}, or whenever a team leads after Song ${config.lengths.reg + 2}`,
        "knockout"          : "A game where a winner must be decided via Tiebreakers if tied after Overtime",
        "tiebreaker"        : "Weighted Total, T1s, T2s, T3s, Defending",
        "weighted total"    : "First tiebreaker used after Knockout Overtime; checks total team correct counting T1 and T2 twice",
    };

    const COMMAND_DESCRIPTIONS = {
        "end"               : "Stop the game tracker",
        "export"            : "Download the HTML scoresheet",
        "flowchart"         : "Show link to the flowchart",
        "readme"            : "Show link to the README",
        "howTo"             : "Show the step-by-step setup tutorial",
        "push"              : "Call a Push for the current song (Captains only, 3 per Regulation)",
        "resetEverything"   : "Hard reset: Wipe all settings, series history, and teams to default",
        "resetGame"         : "Wipe current Game progress and stop tracker",
        "resetSeries"       : "Wipe all series history and reset to Game 1",
        "setCaptain"        : "Set the team Captains (/nfl setCaptain [1-4][5-8])",
        "setGame"           : "Set the current game number (/nfl setGame [1-3])",
        "setHost"           : "Set the script host (/nfl setHost [0-8])",
        "setKnockout"       : "Enable/disable tiebreakers (/nfl setKnockout [true/false])",
        "setSeries"         : "Set the series length (/nfl setSeries [1-3])",
        "setTeams"          : "Set team names (/nfl setTeams [Away] [Home])",
        "setTest"           : "Enable/disable loose lobby validation (/nfl setTest [true/false])",
        "start"             : "Start the game tracker",
        "whatIs"            : "Explain a term or rule (/nfl whatIs [Term])"
    };

    const uguuUrl       = "https://uguu.se/upload.php";
    const litterboxUrl  = "https://litterbox.catbox.moe/resources/internals/api.php";

    function uploadToUguu(blob) {
        return new Promise((resolve, reject) => {
            const formData = new FormData();
            formData.append("files[]", blob, "scorebug.jpg");

            GM_xmlhttpRequest({
                method      : "POST",
                url         : uguuUrl,
                data        : formData,
                timeout     : 5000,

                onload: function(response) {
                    if (response.status >= 200 && response.status < 300) {
                        try {
                            const json = JSON.parse(response.responseText);

                            if (json.success && json.files && json.files.length > 0)    resolve (json.files[0].url);
                            else                                                        reject  ("Upload Failed: " + response.responseText);
                        } catch (e) {
                            const text = response.responseText.trim();

                            if (text.startsWith("http"))    resolve (text);
                            else                            reject  ("Upload Failed: " + text);
                        }
                    } else reject("HTTP Error: " + response.status);  
                },

                onerror     : function(err) {reject ("CORS/Network Error: " + err)},
                ontimeout   : function()    {reject ("Request timed out")}
            });
        });
    }

    function uploadToLitterbox(blob) {
        return new Promise((resolve, reject) => {
            const formData = new FormData();

            formData.append("reqtype",      "fileupload");
            formData.append("time",         "1h");
            formData.append("fileToUpload", blob, "scorebug.jpg");

            GM_xmlhttpRequest({
                method      : "POST",
                url         : litterboxUrl,
                data        : formData,
                timeout     : 5000,

                onload: function(response) {
                    if (response.status >= 200 && response.status < 300) {
                        const text = response.responseText.trim();

                        if (text.startsWith("http"))    resolve (text);
                        else                            reject  ("Litterbox Upload Failed: " + text);
                    } else reject("Litterbox HTTP Error: " + response.status);
                },

                onerror     : function(err) {reject("Litterbox CORS/Network Error: " + err)},
                ontimeout   : function()    {reject("Litterbox Request timed out")}
            });
        });
    }

    async function uploadScorebug(blob) {
        try {return await uploadToUguu(blob)}
        catch (err) {
            console.warn("Uguu upload failed, falling back to Litterbox:", err);
            return await uploadToLitterbox(blob);
        }
    }

    function drawScorebug(data) {
        return new Promise((resolve) => {
            const canvas        = document.createElement('canvas');
            canvas.width        = 800;
            canvas.height       = 400;
            const ctx           = canvas.getContext('2d');
            const cBlue         = '#0D5685';
            const cOrange       = '#E7692B';
            const cBlack        = '#000000';
            const cWhite        = '#FFFFFF';
            const cGold         = '#FFCC00';
            const width         = canvas.width;
            const height        = canvas.height;
            const sideBarW      = 160;
            const scoreW        = 160;
            const nameW         = width - sideBarW - scoreW;
            const bannerH       = 80;
            const mainH         = height - bannerH;
            const centerLine    = mainH / 2;

            ctx.fillStyle = cWhite;
            ctx.fillRect(0, 0, width, height);

            const drawText = (text, x, y, size, color, align = 'center', weight = 'bold') => {
                ctx.fillStyle       = color;
                ctx.font            = `${weight} ${size}px Arial`;
                ctx.textAlign       = align;
                ctx.textBaseline    = 'middle';

                ctx.fillText(text, x, y);
            };

            const gap       = 4;
            const halfGap   = gap / 2;
            const nameBoxH  = 100;
            const nameDrawH = nameBoxH - halfGap;

            ctx.fillStyle = cBlue;
            ctx.fillRect(0, 0, nameW, nameDrawH); 
            drawText(data.awayName, nameW / 2, nameDrawH / 2, 60, cWhite);

            const botNameY  = centerLine + 60 + halfGap;
            ctx.fillStyle   = cOrange;

            ctx.fillRect(0, botNameY, nameW, nameDrawH);
            drawText(data.homeName, nameW / 2, botNameY + (nameDrawH / 2), 60, cWhite);

            const playerRowH    = 60;
            const playerDrawH   = playerRowH - gap;
            const pushBoxW      = (nameW - (gap * 2)) / 3;
            const topPushY      = nameBoxH      + halfGap;
            const botPushY      = centerLine    + halfGap;

            const drawPushBoxes = (pushesLeft, y, teamColor) => {
                for (let i = 0; i < 3; i++) {
                    const x     = i * (pushBoxW + gap);
                    const hasP  = i < pushesLeft;

                    ctx.fillStyle = hasP ? teamColor : cBlack;
                    ctx.fillRect(x, y, pushBoxW, playerDrawH);

                    if (hasP) drawText("P", x + pushBoxW / 2, y + playerDrawH / 2, 35, cWhite, 'center', 'bold');
                }
            };

            drawPushBoxes(data.awayPushes, topPushY, cBlue);
            drawPushBoxes(data.homePushes, botPushY, cOrange);

            const scoreX = nameW + gap;
            const scoreH = centerLine;

            ctx.fillStyle = cBlue;
            ctx.fillRect(scoreX, 0, scoreW, scoreH - halfGap);
            drawText(data.awayScore, scoreX + scoreW / 2, scoreH / 2, 80, cWhite);

            ctx.fillStyle = cOrange;
            ctx.fillRect(scoreX, scoreH + halfGap, scoreW, scoreH - halfGap);
            drawText(data.homeScore, scoreX + scoreW / 2, scoreH + scoreH / 2, 80, cWhite);

            const sideX     = scoreX + scoreW + gap;
            ctx.fillStyle   = cBlack;

            ctx.fillRect(sideX, 0, sideBarW, mainH);

            const centerX   = sideX + sideBarW/2;
            const arrowSize = 25;
            const arrow1Y   = 70;

            ctx.beginPath();

            ctx.moveTo(centerX,             arrow1Y - arrowSize);
            ctx.lineTo(centerX - arrowSize, arrow1Y + arrowSize);
            ctx.lineTo(centerX + arrowSize, arrow1Y + arrowSize);

            ctx.fillStyle = (data.nextPoss === 'away') ? cGold : cWhite;
            ctx.fill();

            drawText(data.periodText,   centerX, 135, 50, cWhite);
            drawText(data.songNum,      centerX, 185, 50, cWhite);

            const arrow2Y = 250;
            ctx.beginPath();

            ctx.moveTo(centerX,             arrow2Y + arrowSize);
            ctx.lineTo(centerX - arrowSize, arrow2Y - arrowSize);
            ctx.lineTo(centerX + arrowSize, arrow2Y - arrowSize);

            ctx.fillStyle = (data.nextPoss === 'home') ? cGold : cWhite;
            ctx.fill();

            const bannerY       = mainH + gap;
            const bannerColor   = (data.bannerSide === 'away') ? cBlue : cOrange;

            ctx.fillStyle = bannerColor;
            ctx.fillRect(0, bannerY, width, bannerH);
            drawText(`Last: ${data.lastResult}`, width/2, bannerY + (bannerH/2), 40, cWhite);

            canvas.toBlob((blob) => {resolve(blob)});
        });
    }

    const parseBool = (val) => {
        if (typeof val === 'boolean') return val;
        const s = String(val).toLowerCase().trim();

        if (['t', '1', 'y', 'true', 'yes'].includes(s)) return true;
        if (['f', '0', 'n', 'false', 'no'].includes(s)) return false;

        return null;
    };

    const getArrowedTeamName = (side) => {
        const name = config.teamNames[side];
        return side === 'away' ? `← ${name}` : `${name} →`;
    };

    const getCleanTeamName = (side) => {return config.teamNames[side]};

    const updateLobbyName = (awayClean, homeClean) => {
        if (config.isTest) {
            systemMessage("Test Mode active: Skipping lobby name update");
            return;
        }

        const awayAbbr  = awayClean.substring(0, 3).toUpperCase();
        const homeAbbr  = homeClean.substring(0, 3).toUpperCase();
        const newTitle  = `NFL Tour: ${awayAbbr} @ ${homeAbbr}`;
        const nameInput = document.getElementById(config.selectors.lobbyName);
        const changeBtn = document.getElementById(config.selectors.lobbyChange);

        if (nameInput && changeBtn) {
            nameInput.value = newTitle;
            changeBtn.click();
            systemMessage(`Lobby name updated to: ${nameInput.value}`);
        }
    };

    const messageQueue = {
        queue           : [],
        isProcessing    : false,

        add: function(msg, isSystem = false) {
            const LIMIT = 150;

            if (msg.length <= LIMIT) this.queue.push({msg, isSystem});
            else {
                let remaining = msg;

                while (remaining.length > 0) {
                    if (remaining.length <= LIMIT) {
                        this.queue.push({msg: remaining, isSystem});
                        break;
                    }

                    let splitIndex  = -1;                    
                    let idx         = remaining.lastIndexOf('|', LIMIT);

                    if (idx !== -1) splitIndex = idx;
                    else {
                        idx = remaining.lastIndexOf('.', LIMIT);

                        if (idx !== -1) splitIndex = idx;
                        else {
                            idx = remaining.lastIndexOf(',', LIMIT);

                            if (idx !== -1) splitIndex = idx;
                            else {
                                idx = remaining.lastIndexOf(' ', LIMIT);

                                if (idx !== -1) splitIndex = idx;
                                else splitIndex = LIMIT;
                            }
                        }
                    }

                    let cutEnd      = 0;
                    let nextStart   = 0;

                    if (splitIndex === LIMIT) {
                        cutEnd     = LIMIT;
                        nextStart  = LIMIT;
                    }
                    
                    else {
                        const char = remaining[splitIndex];

                        if (char === ' ') {
                            cutEnd      = splitIndex;
                            nextStart   = splitIndex + 1;
                        } else if (char === '|') {
                            cutEnd      = splitIndex + 1;
                            nextStart   = splitIndex + 1;

                            if (nextStart < remaining.length && remaining[nextStart] === ' ') nextStart++;
                        } else {
                            cutEnd      = splitIndex + 1;
                            nextStart   = splitIndex + 1;

                            if (nextStart < remaining.length && remaining[nextStart] === ' ') nextStart++;
                        }
                    }
                    
                    this.queue.push({msg: remaining.substring(0, cutEnd), isSystem});
                    remaining = remaining.substring(nextStart);
                }
            }

            this.process();
        },

        process: function() {
            if (this.isProcessing || this.queue.length === 0) return;

            this.isProcessing   = true;
            const item          = this.queue.shift();

            if (item.isSystem) {
                if (typeof gameChat !== 'undefined') gameChat.systemMessage(item.msg);
            } else {
                if (typeof socket !== 'undefined') socket.sendCommand({
                    type    : "lobby",
                    command : "game chat message",
                    data    : {msg: item.msg, teamMessage: false}
                });
            }

            setTimeout(() => {
                this.isProcessing = false;
                this.process();
            }, config.delay);
        }
    };

    const systemMessage = (msg) => {messageQueue.add(msg, true)};
    const chatMessage   = (msg) => {messageQueue.add(msg, false)};

    const sendGameCommand = (cmd) => {
        const s = config.selectors;

        if (cmd === "return to lobby") {
            const returnBtn = document.getElementById(s.returnBtn);

            if (returnBtn) {
                returnBtn.click();

                setTimeout(() => {
                    const confirmBtn = document.querySelector(s.swalConfirm);
                    if (confirmBtn) confirmBtn.click();
                }, config.delay);
            }
        } else if (cmd === "pause game" || cmd === "resume game") {
            const pauseBtn = document.getElementById(s.pauseBtn);

            if (pauseBtn) {
                const icon = pauseBtn.querySelector("i");

                if (icon) {
                    const isPaused  = icon.classList.contains(s.playIcon);
                    const isPlaying = icon.classList.contains(s.pauseIcon);

                    if      (cmd === "resume game"  && isPaused)    pauseBtn.click();
                    else if (cmd === "pause game"   && isPlaying)   pauseBtn.click();
                } else pauseBtn.click();
            }
        } else if (typeof socket !== 'undefined') socket.sendCommand({type: "quiz", command: cmd});
    };

    const toTitleCase = (str) => str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

    const getTeamNumber = (player) => {
        try {
            if (player.lobbySlot && player.lobbySlot.$TEAM_DISPLAY_TEXT)    return parseInt(player.lobbySlot.$TEAM_DISPLAY_TEXT.text().trim(), 10);
            if (player.teamNumber)                                          return player.teamNumber;
        } catch (e) {return null}

        return null;
    };

    const getPlayerNameAtTeamId = (teamId) => {
        if (!teamId) return "N/A";

        const cachedPlayer = Object.values(playersMap).find(p => p.teamNumber == teamId);
        if (cachedPlayer) return cachedPlayer.name;

        if (typeof quiz !== 'undefined' && quiz.inQuiz) {
            const p = Object.values(quiz.players).find(p => p.teamNumber == teamId);
            if (p) return p.name;
        }

        if (typeof lobby !== 'undefined' && lobby.inLobby) {
            const p = Object.values(lobby.players).find(p => getTeamNumber(p) == teamId);
            if (p) return p.name;
        }

        return "N/A";
    };
    
    const updatePlayerCache = (playerData) => {
        if (!playerData || !playerData.gamePlayerId)    return;
        if (playersMap[playerData.gamePlayerId])        playersMap[playerData.gamePlayerId] = {...playersMap[playerData.gamePlayerId], ...playerData};
        else                                            playersMap[playerData.gamePlayerId] = playerData;
    };

    const getSelfSlot = () => {
        if (typeof quiz !== 'undefined' && quiz.inQuiz) {
            const p = Object.values(quiz.players).find(p => p.name === selfName);
            if (p) return p.teamNumber;
        }

        if (typeof lobby !== 'undefined' && lobby.inLobby) {
            const p = Object.values(lobby.players).find(p => p.name === selfName);
            if (p) return getTeamNumber(p);
        }

        const p = Object.values(playersMap).find(p => p.name === selfName);
        if (p) return p.teamNumber;

        return 0;
    };

    const resetMatchData = () => {
        match.isActive          = false;
        match.songNumber        = 0;
        match.scores            = {away: 0, home: 0};
        match.pushes            = {away: 3, home: 3};
        match.pushActive        = false;
        match.canPush           = false;
        match.possession        = 'away';
        match.history           = [];
        match.period            = 'REGULATION';
        match.otRound           = 0;
        match.pendingPause      = false;
        match.winProbHistory    = [];
        match.lastRealProb      = 0.5;
    };

    const resetEverything = () => {
        match.isActive = false;
        resetMatchData();

        config.gameNumber   = 1;
        config.hostId       = -1;
        config.teamNames    = {away: "Away", home: "Home"};
        config.captains     = [1, 5];
        config.knockout     = false;
        config.isTest       = false;
        config.seriesLength = 3;
        config.seriesStats  = {awayWins: 0, homeWins: 0, draws: 0, history: []};
        playersMap          = {};

        systemMessage("Full reset complete: settings, teams, and series history wiped");
    };

    const getSeriesReport = (winnerSide) => {
        if (config.seriesLength <= 1) return "";

        const finalScoreStr = `${match.scores.away}-${match.scores.home}`;
        const tempHistory   = [...config.seriesStats.history, finalScoreStr];
        let tAwayWins       = config.seriesStats.awayWins;
        let tHomeWins       = config.seriesStats.homeWins;
        let tDraws          = config.seriesStats.draws;

        if      (winnerSide === 'away')   tAwayWins++;
        else if (winnerSide === 'home')   tHomeWins++;
        else                              tDraws++;

        const awayPoints    = tAwayWins + (tDraws * 0.5);
        const homePoints    = tHomeWins + (tDraws * 0.5);
        const winThreshold  = config.seriesLength / 2;
        const aName         = config.teamNames.away;
        const hName         = config.teamNames.home;
        let seriesWinner    = null;

        if (awayPoints > winThreshold) seriesWinner = aName;
        if (homePoints > winThreshold) seriesWinner = hName;

        let wins, losses, draws, historyStr;
        const isHomeLeader = homePoints > awayPoints;

        if (isHomeLeader) {
            wins = tHomeWins; losses = tAwayWins; draws = tDraws;

            const flippedHistory = tempHistory.map(sc => {
                const [a, h] = sc.split('-');
                return `${h}-${a}`;
            });

            historyStr = `(${flippedHistory.join(", ")})`;
        } else {
            wins        = tAwayWins;
            losses      = tHomeWins;
            draws       = tDraws;
            historyStr  = `(${tempHistory.join(", ")})`;
        }

        const recordStr     = `${wins}-${losses}-${draws}`;
        const leaderName    = isHomeLeader ? hName : aName;

        if      (seriesWinner)              return `Series Winner: ${seriesWinner} ${recordStr} ${historyStr}`;
        else if (awayPoints === homePoints) return `Series Tied ${recordStr} ${historyStr}`;
        else                                return `Series Leader: ${leaderName} ${recordStr} ${historyStr}`;
    };

    const endGame = (winnerSide) => {
        let seriesFinished  = false;

        if (config.seriesLength > 1) {
            const finalScoreStr = `${match.scores.away}-${match.scores.home}`;
            config.seriesStats.history.push(finalScoreStr);

            if      (winnerSide === 'away') config.seriesStats.awayWins++;
            else if (winnerSide === 'home') config.seriesStats.homeWins++;
            else                            config.seriesStats.draws++;

            const awayPoints    = config.seriesStats.awayWins + (config.seriesStats.draws * 0.5);
            const homePoints    = config.seriesStats.homeWins + (config.seriesStats.draws * 0.5);
            const winThreshold  = config.seriesLength / 2;
            const aName         = config.teamNames.away;
            const hName         = config.teamNames.home;
            let seriesWinner    = null;

            if (awayPoints > winThreshold)                                                  seriesWinner    = aName;
            if (homePoints > winThreshold)                                                  seriesWinner    = hName;
            if (seriesWinner || config.seriesStats.history.length >= config.seriesLength)   seriesFinished  = true;
        } else seriesFinished = true;

        if (!config.isTest) downloadScoresheet();

        match.isActive      = false;
        match.period        = 'REGULATION';
        match.pendingPause  = false;

        if (!seriesFinished) {
            config.gameNumber++;

            if (config.seriesLength === 3 && config.gameNumber === 3) {
                const sStats    = config.seriesStats;
                const aPts      = sStats.awayWins + (sStats.draws * 0.5);
                const hPts      = sStats.homeWins + (sStats.draws * 0.5);

                if (aPts === hPts) config.knockout = true;
            }
            
            chatMessage(`Type "/nfl start" to start Game ${config.gameNumber}`);
        }

        setTimeout(() => {if (match.songNumber < config.lengths.reg + config.lengths.ot) sendGameCommand("return to lobby")}, config.delay);
    };

    const validateLobby = () => {
        if (config.hostId === -1)                           return {valid: false, msg: "Error: Host not set, use /nfl setHost [0-8]"};
        if (typeof lobby === 'undefined' || !lobby.inLobby) return {valid: false, msg: "Error: Not in Lobby"};

        const players   = Object.values(lobby.players);
        const notReady  = players.filter(p => !p.ready);

        if (notReady.length > 0) return {valid: false, msg: "Error: All players must be Ready"};

        if (!config.isTest) {
            const occupiedSlots = players.map(p => getTeamNumber(p));
            const validSlots    = [1, 2, 3, 4, 5, 6, 7, 8];
            const allInSlots    = occupiedSlots.every(slot => validSlots.includes(slot));

            if (players.length !== 8 || !allInSlots) return {valid: false, msg: "Error: Additional lobby checks not met. If you know what you're doing, type /nfl setTest True"};
        }

        return {valid: true};
    };

    const startGame = () => {
        const check = validateLobby();
        if (!check.valid) {systemMessage(check.msg); return}

        resetMatchData();
        match.isActive = true;
        chatMessage(`Game ${config.gameNumber}: ${getCleanTeamName('away')} @ ${getCleanTeamName('home')} is close to kick-off!`);
    };

    const WIN_PROBS = [
        {name: "Punt",              prob: 0.31, pts: 0,     keep: false},
        {name: "Field Goal",        prob: 0.19, pts: 3,     keep: false},
        {name: "Touchdown",         prob: 0.17, pts: 7,     keep: false},
        {name: "Offensive Rouge",   prob: 0.07, pts: 1,     keep: false},
        {name: "Defensive Rouge",   prob: 0.07, pts: -1,    keep: false},
        {name: "Safety",            prob: 0.07, pts: -2,    keep: false},
        {name: "Defensive TD",      prob: 0.06, pts: -7,    keep: false},
        {name: "TD + 2PC",          prob: 0.06, pts: 8,     keep: false}
    ];

    const memoProb = new Map();

    const calculateWinProbability = (margin, nextSongNum, isAwayPoss) => {
        const key = `${margin}_${nextSongNum}_${isAwayPoss}`;
        if (memoProb.has(key)) return memoProb.get(key);

        if (nextSongNum > config.lengths.reg) {
            if (margin > 0) return 1.0;
            if (margin < 0) return 0.0;

            return 0.5;
        }

        const songsLeft = config.lengths.reg - nextSongNum + 1;

        if (margin > (songsLeft * 8 + 7))       return 1.0;
        if (margin < (songsLeft * 8 + 7) * -1)  return 0.0;

        let totalProb = 0;

        for (const outcome of WIN_PROBS) {
            let nextMargin = margin;

            if (isAwayPoss) nextMargin += outcome.pts;
            else            nextMargin -= outcome.pts;

            let nextPoss = isAwayPoss;
            if (!outcome.keep) nextPoss = !nextPoss;

            totalProb += outcome.prob * calculateWinProbability(nextMargin, nextSongNum + 1, nextPoss);
        }

        memoProb.set(key, totalProb);
        return totalProb;
    };

    const getMaxPossiblePoints = (songsLeft, startsWithBall) => {
        if (songsLeft <= 0) return 0;

        const pairs     = Math.floor(songsLeft / 2);
        const remainder = songsLeft % 2;
        let points      = pairs * 15;

        if (remainder > 0) points += startsWithBall ? 8 : 7;
        return points;
    };

    const resolveKnockoutTie = (awaySlots, homeSlots) => {
        const getStat = (side, targetIndices) => {
            let total   = 0;
            const slots = side === 'away' ? awaySlots : homeSlots;

            match.history.filter(r => r.period === 'OVERTIME').forEach(row => {
                const arr = side === 'away' ? row.awayArr : row.homeArr;

                targetIndices.forEach(idx => {
                    const isCorrect = arr[idx] === 1;

                    if (isCorrect) {
                        const slotId        = slots[idx];
                        const isDoubleRole  = gameConfig.doubleSlots.includes(slotId);

                        total += (isDoubleRole ? gameConfig.doubleMultiplier : 1);
                    }
                });
            });

            return total;
        };

        const awayTotal = getStat('away', [0, 1, 2, 3]);
        const homeTotal = getStat('home', [0, 1, 2, 3]);

        if (awayTotal !== homeTotal) {
            chatMessage(`Tiebreaker: ${getCleanTeamName(awayTotal > homeTotal ? 'away' : 'home')} wins on Weighted Total Tiebreaker (${awayTotal}-${homeTotal})`);
            return awayTotal > homeTotal ? 'away' : 'home';
        }

        const awayT1Stat = getStat('away', [0]);
        const homeT1Stat = getStat('home', [0]);

        if (awayT1Stat !== homeT1Stat) {
            chatMessage(`Tiebreaker: ${getCleanTeamName(awayT1Stat > homeT1Stat ? 'away' : 'home')} wins on T1s Tiebreaker (${awayT1Stat}-${homeT1Stat})`);
            return awayT1Stat > homeT1Stat ? 'away' : 'home';
        }

        const awayT2Stat = getStat('away', [1]);
        const homeT2Stat = getStat('home', [1]);

        if (awayT2Stat !== homeT2Stat) {
            chatMessage(`Tiebreaker: ${getCleanTeamName(awayT2Stat > homeT2Stat ? 'away' : 'home')} wins on T2s Tiebreaker (${awayT2Stat}-${homeT2Stat})`);
            return awayT2Stat > homeT2Stat ? 'away' : 'home';
        }

        const awayT3Stat = getStat('away', [2]);
        const homeT3Stat = getStat('home', [2]);

        if (awayT3Stat !== homeT3Stat) {
            chatMessage(`Tiebreaker: ${getCleanTeamName(awayT3Stat > homeT3Stat ? 'away' : 'home')} wins on T3s Tiebreaker (${awayT3Stat}-${homeT3Stat})`);
            return awayT3Stat > homeT3Stat ? 'away' : 'home';
        }

        const lastEntry     = match.history[match.history.length - 1];
        const winnerSide    = lastEntry.poss === 'away' ? 'home' : 'away'; 

        chatMessage(`Tiebreaker: ${getCleanTeamName(winnerSide)} wins on Defending Tiebreaker`);
        return winnerSide;
    };

    const calculateCurrentWinProbRaw = () => {
        memoProb.clear();

        const margin        = match.scores.away - match.scores.home;
        const nextSong      = match.songNumber + 1;
        const isAwayPoss    = match.possession === 'away';
        const fudge         = Math.random() * 0.01;
        let realProb        = calculateWinProbability(margin, nextSong, isAwayPoss);
        let prob            = realProb;

        if (prob > 0.5) {
            prob -= fudge;
            if (prob <= 0.5) prob = 0.5001;
        } else if (prob < 0.5) {
            prob += fudge;
            if (prob >= 0.5) prob = 0.4999;
        }

        if (match.winProbHistory.length > 0) {
            const lastFudged = match.winProbHistory[match.winProbHistory.length - 1];
            const lastReal   = match.lastRealProb;

            if      (realProb > lastReal) {if (prob <= lastFudged) prob = Math.min(1.0, lastFudged + 0.0001)}
            else if (realProb < lastReal) {if (prob >= lastFudged) prob = Math.max(0.0, lastFudged - 0.0001)}
        }

        match.lastRealProb = realProb;
        return prob;
    };

    const getWinProbabilityText = () => {
        if (match.period !== 'REGULATION') return "";

        const awayWinProb = calculateCurrentWinProbRaw();
        match.winProbHistory.push(awayWinProb);
        let favoredTeam, probPercent;

        if (awayWinProb >= 0.5) {
            favoredTeam = getCleanTeamName('away');
            probPercent = (awayWinProb * 100).toFixed(2);
        } else {
            favoredTeam = getCleanTeamName('home');
            probPercent = ((1.0 - awayWinProb) * 100).toFixed(2);
        }

        return `Win: ${favoredTeam} ${probPercent}%`;
    };

    const generateSVG = (history, awayName, homeName) => {
        if (!history || history.length === 0) return "";

        const width       = 900;
        const height      = 240;
        const padL        = 48;
        const padR        = 24;
        const padT        = 28;
        const padB        = 32;
        const plotW       = width - padL - padR;
        const plotH       = height - padT - padB;
        const midY        = padT + plotH / 2;
        const awayColor   = "#1E88E5";
        const homeColor   = "#FF6D24";
        const data        = [0.5, ...history];
        const pointsCount = data.length;
        const stepX       = plotW / (pointsCount - 1 || 1);

        const getCoord = (val, index) => {
            const x = padL + index * stepX;
            const y = padT + (1 - val) * plotH;

            return [x, y];
        };

        const coords = data.map((val, i) => getCoord(val, i));
        let linePath = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;

        for (let i = 0; i < coords.length - 1; i++) {
            const [x0, y0] = coords[i];
            const [x1, y1] = coords[i + 1];

            const cX1 = x0 + (x1 - x0) * 0.45;
            const cX2 = x1 - (x1 - x0) * 0.45;

            linePath += ` C ${cX1.toFixed(1)} ${y0.toFixed(1)}, ${cX2.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
        }

        const firstX    = coords[0][0].toFixed(1);
        const lastX     = coords[coords.length - 1][0].toFixed(1);
        const areaPath  = `${linePath} L ${lastX} ${midY} L ${firstX} ${midY} Z`;
        const y75       = padT + plotH * 0.25;
        const y25       = padT + plotH * 0.75;

        const circles = coords.map(([x, y], i) => {
            const prob      = data[i];
            const isAway    = prob >= 0.5;
            const color     = isAway ? awayColor : homeColor;
            const pct       = ((isAway ? prob : 1 - prob) * 100).toFixed(1);
            const leader    = isAway ? awayName : homeName;
            const label     = i === 0 ? "Kickoff: 50.0%" : `Song ${i}: ${leader} ${pct}%`;
            const radius    = i === coords.length - 1 ? 5 : 3.2;

            return `
                <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${color}" stroke="#12151C" stroke-width="1.5">
                    <title>${label}</title>
                </circle>`;
        }).join('');

        const xLabels = coords.map(([x], i) => {
            if (i === 0 || i === coords.length - 1 || i % 4 === 0) {
                const txt = i === 0 ? "KO" : `S${i}`;
                return `<text x="${x.toFixed(1)}" y="${height - 10}" fill="#64748B" font-size="11" font-weight="600" text-anchor="middle">${txt}</text>`;
            }

            return "";
        }).join('');

        return `
            <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="width:100%; height:auto; display:block; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;">
                <defs>
                    <clipPath id="away-clip">
                        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH / 2}" />
                    </clipPath>
                    <clipPath id="home-clip">
                        <rect x="${padL}" y="${midY}" width="${plotW}" height="${plotH / 2}" />
                    </clipPath>
                    <linearGradient id="away-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="${awayColor}" stop-opacity="0.45"/>
                        <stop offset="100%" stop-color="${awayColor}" stop-opacity="0.05"/>
                    </linearGradient>
                    <linearGradient id="home-grad" x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0%" stop-color="${homeColor}" stop-opacity="0.45"/>
                        <stop offset="100%" stop-color="${homeColor}" stop-opacity="0.05"/>
                    </linearGradient>
                </defs>
                <line x1="${padL}" y1="${padT}" x2="${width - padR}" y2="${padT}" stroke="#232936" stroke-width="1" />
                <line x1="${padL}" y1="${y75}"  x2="${width - padR}" y2="${y75}"  stroke="#232936" stroke-width="1" stroke-dasharray="4 4" />
                <line x1="${padL}" y1="${midY}" x2="${width - padR}" y2="${midY}" stroke="#475569" stroke-width="1.5" />
                <line x1="${padL}" y1="${y25}"  x2="${width - padR}" y2="${y25}"  stroke="#232936" stroke-width="1" stroke-dasharray="4 4" />
                <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="#232936" stroke-width="1" />
                <text x="${padL - 8}" y="${padT + 4}" fill="#64748B" font-size="10" font-weight="600" text-anchor="end">100%</text>
                <text x="${padL - 8}" y="${y75 + 4}"  fill="#64748B" font-size="10" text-anchor="end">75%</text>
                <text x="${padL - 8}" y="${midY + 4}" fill="#94A3B8" font-size="10" font-weight="700" text-anchor="end">50%</text>
                <text x="${padL - 8}" y="${y25 + 4}"  fill="#64748B" font-size="10" text-anchor="end">75%</text>
                <text x="${padL - 8}" y="${padT + plotH + 4}" fill="#64748B" font-size="10" font-weight="600" text-anchor="end">100%</text>
                <text x="${padL + 10}" y="${padT + 18}" fill="${awayColor}" font-size="12" font-weight="800" letter-spacing="0.06em">${awayName.toUpperCase()}</text>
                <text x="${padL + 10}" y="${padT + plotH - 8}" fill="${homeColor}" font-size="12" font-weight="800" letter-spacing="0.06em">${homeName.toUpperCase()}</text>
                <path d="${areaPath}" fill="url(#away-grad)" clip-path="url(#away-clip)" />
                <path d="${areaPath}" fill="url(#home-grad)" clip-path="url(#home-clip)" />
                <path d="${linePath}" stroke="${awayColor}" stroke-width="2.75" fill="none" stroke-linecap="round" clip-path="url(#away-clip)" />
                <path d="${linePath}" stroke="${homeColor}" stroke-width="2.75" fill="none" stroke-linecap="round" clip-path="url(#home-clip)" />
                ${xLabels}
                ${circles}
            </svg>
        `;
    };

    const processRound = (payload) => {
        if (!match.isActive) return;

        match.canPush           = false;
        const wasPush           = match.pushActive;
        match.pushActive        = false;
        const wasPendingPause   = match.pendingPause;
        match.pendingPause      = false;
        const currentPeriod     = match.period;

        match.songNumber++;
        if (match.period === 'OVERTIME') match.otRound++;

        const players       = payload.players;
        const resultsMap    = {};

        players.forEach(p => { resultsMap[p.gamePlayerId] = p.correct; });

        const checkSlot = (targetTeamId) => {
            const player = Object.values(quiz.players).find(p => p.teamNumber === targetTeamId);

            if (!player || !player.name)                        return false;
            if (resultsMap.hasOwnProperty(player.gamePlayerId)) return resultsMap[player.gamePlayerId];

            return false;
        };

        const computeStats = (arr, slots) => {
            let totalScore      = 0;
            let opScore         = 0;
            let dpScore         = 0;
            let correctCount    = 0;

            arr.forEach((isCorrect, index) => {
                const slotId        = slots[index];
                const isDoubleRole  = gameConfig.doubleSlots.includes(slotId);
                const points        = isCorrect ? (isDoubleRole ? gameConfig.doubleMultiplier : 1) : 0;

                if (isCorrect) correctCount++;
                totalScore += points;

                if      (gameConfig.opsRelativeIndices.includes(index)) opScore += points;
                else if (gameConfig.dpsRelativeIndices.includes(index)) dpScore += points;
            });

            return {totalScore, opScore, dpScore, correctCount};
        };

        const calculateOutcome = (awayS, homeS, isPush) => {
            const attSide   = match.possession;
            const attStats  = attSide === 'away' ? awayS : homeS;
            const defStats  = attSide === 'away' ? homeS : awayS;

            if (isPush) {
                const diff = attStats.totalScore - defStats.totalScore;

                if      (diff > 2)                  return {name: "TD + 2PC",       pts: 8, team: "offense", diff};
                else if (diff === 1 || diff === 2)  return {name: "Touchdown",      pts: 7, team: "offense", diff};
                else if (diff === 0)                return {name: "Punt",           pts: 0, team: "defense", diff};
                else                                return {name: "Defensive TD",   pts: 7, team: "defense", diff};
            } else {
                const diff = attStats.opScore - defStats.dpScore;

                if      (diff >=  3)                return {name: "TD + 2PC",       pts: 8, team: "offense", diff};
                else if (diff === 2)                return {name: "Touchdown",      pts: 7, team: "offense", diff};
                else if (diff === 1)                return {name: "Field Goal",     pts: 3, team: "offense", diff};

                else if (diff === 0 || diff === -1) {
                    const attHit = attStats.correctCount > 0;
                    const defHit = defStats.correctCount > 0;

                    if      (attHit && !defHit)     return {name: "Rouge",          pts: 1, team: "offense", diff};
                    else if (defHit && !attHit)     return {name: "Rouge",          pts: 1, team: "defense", diff};
                    else                            return {name: "Punt",           pts: 0, team: "defense", diff};
                }

                else if (diff === -2)               return {name: "Safety",         pts: 2, team: "defense", diff};
                else                                return {name: "Defensive TD",   pts: 7, team: "defense", diff};
            }
        };

        const awaySlots             = gameConfig.awaySlots;
        const homeSlots             = gameConfig.homeSlots;
        const awayArr               = awaySlots.map(slotId => checkSlot(slotId) ? 1 : 0);
        const homeArr               = homeSlots.map(slotId => checkSlot(slotId) ? 1 : 0);
        const awayStats             = computeStats(awayArr, awaySlots);
        const homeStats             = computeStats(homeArr, homeSlots);
        const result                = calculateOutcome(awayStats, homeStats, wasPush);
        const currentPossessionSide = match.possession;

        if      (result.team === "offense") match.scores[match.possession] += result.pts;
        else if (result.team === "defense") match.scores[match.possession === 'away' ? 'home' : 'away'] += result.pts;

        match.possession    = match.possession === 'away' ? 'home' : 'away';
        let displayScoreStr = `${match.scores.away}-${match.scores.home}`;

        let subjectSide = currentPossessionSide;
        if (result.name !== "Punt" && result.team === 'defense') subjectSide = currentPossessionSide === 'away' ? 'home' : 'away';

        const subjectTeamName   = getCleanTeamName(subjectSide);
        let statString          = "";

        if (wasPush) {
            const attTotal  = currentPossessionSide === 'away' ? awayStats.totalScore : homeStats.totalScore;
            const defTotal  = currentPossessionSide === 'away' ? homeStats.totalScore : awayStats.totalScore;
            statString      = `[Push] ${attTotal}-${defTotal}`;
        } else {
            const attOP = currentPossessionSide === 'away' ? awayStats.opScore : homeStats.opScore;
            const defDP = currentPossessionSide === 'away' ? homeStats.dpScore : awayStats.dpScore;
            statString  = `${attOP}-${defDP}`;
        }

        const mainPatternMsg    = `${statString} ${subjectTeamName} ${result.name} ${displayScoreStr}`;
        let outputParts         = [mainPatternMsg];

        match.history.push({
            song    : match.songNumber,
            poss    : currentPossessionSide,
            awayArr : awayArr,
            homeArr : homeArr,
            result  : wasPush ? `Push: ${result.name}` : result.name,
            score   : `${match.scores.away}-${match.scores.home}`,
            period  : currentPeriod,
            otRound : match.otRound
        });

        let isGameOver = false;
        let winnerSide = null;
        let warningMsg = null;

        if (match.period === 'REGULATION') {
            const songsRemaining        = config.lengths.reg - match.songNumber;
            const isAwayLeading         = match.scores.away > match.scores.home;
            const trailerPossessing     = (isAwayLeading && match.possession === 'home') || (!isAwayLeading && match.possession === 'away');
            const maxPointsRemaining    = getMaxPossiblePoints(songsRemaining, trailerPossessing);
            const scoreDiff             = Math.abs(match.scores.away - match.scores.home);

            if (scoreDiff > maxPointsRemaining && match.songNumber < config.lengths.reg && !isGameOver) {
                winnerSide = match.scores.away > match.scores.home ? 'away' : 'home';
                isGameOver = true;
            }

            else if (match.songNumber === config.lengths.reg) {
                if (scoreDiff === 0) {
                    warningMsg          = "Continuing to Overtime";
                    match.period        = 'OVERTIME';
                    match.otRound       = 0;
                    match.possession    = 'away';
                } else {
                    winnerSide = match.scores.away > match.scores.home ? 'away' : 'home';
                    isGameOver = true;
                }
            }

            else if (match.songNumber >= (config.lengths.reg / 2) && match.songNumber <= (config.lengths.reg - 2) && !isGameOver) {
                const nextSongsRemaining    = songsRemaining - 1;
                const nextMaxPoints         = getMaxPossiblePoints(nextSongsRemaining, true);

                if (scoreDiff + 7 > nextMaxPoints) {
                    warningMsg          = "Mercy Rule Warning";
                    match.pendingPause  = true;
                }
            }

            else if (match.songNumber === config.lengths.reg - 1) {
                warningMsg          = "Last Regulation Song Next";
                match.pendingPause  = true;
            }
        }

        else if (match.period === 'OVERTIME') {
            if (match.otRound === 1) {
                if ((result.name === "Defensive TD" || result.name === "Safety") && result.team === "defense") {
                    winnerSide  = 'home';
                    isGameOver  = true;

                    sendGameCommand("pause game");
                } else warningMsg = "Entering Sudden Death";
            }

            else if (match.otRound >= 2) {
                if (match.scores.away !== match.scores.home) {
                    winnerSide = match.scores.away > match.scores.home ? 'away' : 'home';
                    isGameOver = true;
                }
            }

            if (!isGameOver && match.otRound >= config.lengths.ot) {
                if (match.scores.away !== match.scores.home) {
                    winnerSide = match.scores.away > match.scores.home ? 'away' : 'home';
                    isGameOver = true;
                }

                else {
                    if (config.knockout) {
                        winnerSide = resolveKnockoutTie(awaySlots, homeSlots);
                        isGameOver = true;
                    } else {
                        winnerSide = 'draw';
                        isGameOver = true;
                    }
                }
            }
        }

        if (!isGameOver) {
            let awayNameDisp    = config.teamNames.away;
            let homeNameDisp    = config.teamNames.home;
            let awayScoreDisp   = match.scores.away;
            let homeScoreDisp   = match.scores.home;
            let awayPushesDisp  = match.pushes.away;
            let homePushesDisp  = match.pushes.home;
            let periodText      = "H1";
            let songNumDisp     = match.songNumber + 1;

            if (match.period === 'OVERTIME') {
                periodText  = "OT";
                songNumDisp = match.otRound + 1;
            } else if (match.songNumber >= config.lengths.reg / 2) periodText = "H2";

            let bannerSide = currentPossessionSide;
            if (result.team === "defense" && result.name !== "Punt") bannerSide = (currentPossessionSide === 'away') ? 'home' : 'away';

            const scorebugData = {
                awayName    : awayNameDisp,
                homeName    : homeNameDisp,
                awayPushes  : awayPushesDisp,
                homePushes  : homePushesDisp,
                awayScore   : awayScoreDisp,
                homeScore   : homeScoreDisp,
                nextPoss    : match.possession,
                periodText  : periodText,
                songNum     : songNumDisp,
                lastPoss    : currentPossessionSide,
                lastResult  : result.name,
                bannerSide  : bannerSide
            };

            const scorebugPromise = new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject("Timeout"), 10000);

                drawScorebug(scorebugData)
                    .then   (blob   => uploadScorebug(blob))
                    .then   (link   => {clearTimeout(timer); resolve(link)})
                    .catch  (err    => {clearTimeout(timer); reject(err)});
            });

            scorebugPromise
                .then(link => {
                    outputParts.push(`Next: ${getArrowedTeamName(match.possession)}`);
                    outputParts.push(getWinProbabilityText());

                    if (warningMsg) outputParts.push(warningMsg);

                    outputParts.push(`Scorebug: ${link}`);
                    chatMessage(outputParts.filter(Boolean).join(" | "));
                })

                .catch(err => {
                    console.error("Scorebug Error:", err);

                    outputParts.push(`Next: ${getArrowedTeamName(match.possession)}`);
                    outputParts.push(getWinProbabilityText());

                    if (warningMsg) outputParts.push(warningMsg);
                    chatMessage(outputParts.filter(Boolean).join(" | "));
                });
        } else {
            const wName = winnerSide === 'draw' ? "None" : getCleanTeamName(winnerSide);

            outputParts.push(`Game Winner: ${wName}`);
            outputParts.push(getSeriesReport(winnerSide));

            chatMessage (outputParts.filter(Boolean).join(" | "));
            endGame     (winnerSide);
        }

        if (wasPendingPause && match.isActive) sendGameCommand("resume game");
    };

    const downloadScoresheet = () => {
        if (!match.history.length) {
            systemMessage("Error: No data to export");
            return;
        }

        const sStats        = config.seriesStats;
        const aPts          = sStats.awayWins + (sStats.draws * 0.5);
        const hPts          = sStats.homeWins + (sStats.draws * 0.5);
        const winThreshold  = config.seriesLength / 2;
        let isSeriesOver    = (aPts > winThreshold || hPts > winThreshold || sStats.history.length >= config.seriesLength);
        let effGameNum      = config.gameNumber;

        if (!match.isActive && !isSeriesOver)   effGameNum = config.gameNumber - 1;
        if (effGameNum < 1)                     effGameNum = 1;

        const awayNameClean             = config.teamNames.away;
        const homeNameClean             = config.teamNames.home;
        const lastEntry                 = match.history[match.history.length - 1];
        const lastSongDisplay           = lastEntry.song;
        const lastScore                 = lastEntry.score;
        const titleStr                  = `Game ${effGameNum} (${lastSongDisplay}): ${awayNameClean} ${lastScore} ${homeNameClean}`;
        const awaySlots                 = gameConfig.awaySlots;
        const homeSlots                 = gameConfig.homeSlots;
        const awayHeaderTitle           = `${awayNameClean}`;
        const homeHeaderTitle           = `${homeNameClean}`;
        const subHeaders                = gameConfig.posNames;
        const date                      = new Date();
        const y                         = date.getFullYear().toString().slice(-2);
        const m                         = String(date.getMonth() + 1).padStart(2, '0');
        const d                         = String(date.getDate()).padStart(2, '0');
        const safeAway                  = awayNameClean.replace(/[^a-z0-9]/gi, '_');
        const safeHome                  = homeNameClean.replace(/[^a-z0-9]/gi, '_');
        const fileName                  = `${y}${m}${d}-${effGameNum}-${safeAway}-${safeHome}.html`;
        const graphSVG                  = generateSVG(match.winProbHistory, awayNameClean, homeNameClean);
        const [finalAway, finalHome]    = lastScore.split('-').map(Number);
        const awayWinner                = finalAway > finalHome;
        const homeWinner                = finalHome > finalAway;
        const lastProb                  = match.winProbHistory.length > 0 ? match.winProbHistory[match.winProbHistory.length - 1] : 0.5;
        const probLeader                = lastProb >= 0.5 ? awayNameClean : homeNameClean;
        const probValue                 = ((lastProb >= 0.5 ? lastProb : 1 - lastProb) * 100).toFixed(1);

        let html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${titleStr}</title>
            <style>
                :root {
                    --bg-page       : #0B0E14;
                    --bg-card       : #131720;
                    --bg-header     : #1A202C;
                    --bg-row-alt    : #161B26;
                    --border        : #252C3A;
                    --text-main     : #F1F5F9;
                    --text-muted    : #94A3B8;
                    --away-color    : #1E88E5;
                    --away-bg       : rgba(30, 136, 229, 0.16);
                    --home-color    : #FF6D24;
                    --home-bg       : rgba(255, 109, 36, 0.16);
                }

                * {
                    box-sizing  : border-box;
                    margin      : 0;
                    padding     : 0;
                }

                body {
                    background-color    : var(--bg-page);
                    color               : var(--text-main);
                    font-family         : 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    padding             : 28px 16px;
                    line-height         : 1.4;
                }

                .container {
                    max-width       : 1020px;
                    margin          : 0 auto;
                    display         : flex;
                    flex-direction  : column;
                    gap             : 20px;
                }

                .card {
                    background      : var(--bg-card);
                    border          : 1px solid var(--border);
                    border-radius   : 12px;
                    overflow        : hidden;
                    box-shadow      : 0 10px 25px rgba(0, 0, 0, 0.45);
                }

                .scoreboard {
                    display                 : grid;
                    grid-template-columns   : 1fr auto 1fr;
                    align-items             : center;
                    padding                 : 24px 32px;
                    background              : linear-gradient(180deg, #1B2230 0%, #131720 100%);
                    position                : relative;
                }

                .scoreboard::before {
                    content     : "";
                    position    : absolute;
                    top         : 0;
                    left        : 0;
                    right       : 0;
                    height      : 4px;
                    background  : linear-gradient(90deg, var(--away-color) 0%, var(--away-color) 50%, var(--home-color) 50%, var(--home-color) 100%);
                }

                .team-block {
                    display     : flex;
                    align-items : center;
                    gap         : 18px;
                }

                .team-block.away {justify-content: flex-start}

                .team-block.home {
                    justify-content : flex-end;
                    text-align      : right;
                }

                .team-tag {
                    font-size       : 11px;
                    font-weight     : 800;
                    letter-spacing  : 0.1em;
                    text-transform  : uppercase;
                    padding         : 3px 8px;
                    border-radius   : 4px;
                }

                .away.team-tag {
                    background  : var(--away-bg);
                    color       : var(--away-color);
                }

                .home.team-tag {
                    background  : var(--home-bg);
                    color       : var(--home-color);
                }

                .team-name {
                    font-size: 24px;
                    font-weight: 800;
                    letter-spacing: -0.02em;
                }

                .team-score {
                    font-size               : 42px;
                    font-weight             : 900;
                    font-variant-numeric    : tabular-nums;
                    color                   : var(--text-muted);
                }

                .team-score.winner {color: #FFFFFF}

                .match-meta {
                    text-align      : center;
                    padding         : 0 24px;
                    border-left     : 1px solid var(--border);
                    border-right    : 1px solid var(--border);
                }

                .match-badge {
                    display         : inline-block;
                    background      : #232A38;
                    color           : #E2E8F0;
                    font-size       : 11px;
                    font-weight     : 700;
                    letter-spacing  : 0.08em;
                    text-transform  : uppercase;
                    padding         : 4px 10px;
                    border-radius   : 999px;
                    margin-bottom   : 6px;
                }

                .match-sub {
                    font-size   : 13px;
                    color       : var(--text-muted);
                    font-weight : 600;
                }

                .card-header {
                    padding         : 14px 20px;
                    background      : var(--bg-header);
                    border-bottom   : 1px solid var(--border);
                    display         : flex;
                    justify-content : space-between;
                    align-items     : center;
                    font-size       : 12px;
                    font-weight     : 800;
                    letter-spacing  : 0.08em;
                    text-transform  : uppercase;
                    color           : #CBD5E1;
                }

                .prob-pill {
                    background      : #0F172A;
                    border          : 1px solid var(--border);
                    padding         : 4px 10px;
                    border-radius   : 6px;
                    font-size       : 12px;
                    color           : #F8FAFC;
                    text-transform  : none;
                    letter-spacing  : normal;
                }

                .graph-wrap {padding    : 12px 16px 8px}
                .table-wrap {overflow-x : auto}

                table {
                    width           : 100%;
                    border-collapse : collapse;
                    text-align      : center;
                    font-size       : 13px;
                }

                th, td {
                    padding         : 10px 8px;
                    border-bottom   : 1px solid var(--border);
                }

                thead th {
                    background      : #171D28;
                    color           : var(--text-muted);
                    font-size       : 11px;
                    font-weight     : 700;
                    text-transform  : uppercase;
                    letter-spacing  : 0.06em;
                    border-bottom   : 1px solid var(--border);
                }

                .th-away {
                    border-top  : 3px solid var(--away-color);
                    color       : #90CAF9;
                }

                .th-home {
                    border-top  : 3px solid var(--home-color);
                    color       : #FFAB91;
                }

                .period-banner td {
                    background      : #1E2533;
                    color           : #94A3B8;
                    font-size       : 11px;
                    font-weight     : 800;
                    letter-spacing  : 0.08em;
                    text-transform  : uppercase;
                    padding         : 8px;
                    text-align      : left;
                    padding-left    : 16px;
                }

                tbody tr:nth-child(even)    {background: var(--bg-row-alt)}
                tbody tr:hover              {background: #1E2636}

                .song-num {
                    font-weight : 700;
                    color       : var(--text-muted);
                }

                .poss-pill {
                    display         : inline-block;
                    padding         : 2px 8px;
                    border-radius   : 4px;
                    font-size       : 11px;
                    font-weight     : 700;
                }

                .poss-away {
                    background  : var(--away-bg);
                    color       : #64B5F6;
                }

                .poss-home {
                    background  : var(--home-bg);
                    color       : #FF8A65;
                }

                .hit-badge {
                    display         : inline-flex;
                    align-items     : center;
                    justify-content : center;
                    width           : 22px;
                    height          : 22px;
                    border-radius   : 5px;
                    font-weight     : 800;
                    font-size       : 12px;
                }

                .hit-away {
                    background  : var(--away-color);
                    color       : #FFF;
                }

                .hit-home {
                    background  : var(--home-color);
                    color       : #FFF;
                }

                .hit-double {box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.35)}

                .result-cell {
                    font-weight : 700;
                    color       : #E2E8F0;
                }

                .result-score {color: #38BDF8}

                .score-cell {
                    font-weight             : 800;
                    font-variant-numeric    : tabular-nums;
                    font-size               : 14px;
                }

                .divider-left {border-left: 1px solid var(--border)}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="card scoreboard">
                    <div class="team-block away">
                        <div>
                            <span class="team-tag">Away</span>
                            <div class="team-name">${awayNameClean}</div>
                        </div>
                        <div class="team-score ${awayWinner ? 'winner' : ''}">${finalAway}</div>
                    </div>
                    <div class="match-meta">
                        <div class="match-badge">Game ${effGameNum} • Final</div>
                        <div class="match-sub">${lastSongDisplay} Songs Played</div>
                    </div>
                    <div class="team-block home">
                        <div class="team-score ${homeWinner ? 'winner' : ''}">${finalHome}</div>
                        <div>
                            <span class="team-tag">Home</span>
                            <div class="team-name">${homeNameClean}</div>
                        </div>
                    </div>
                </div>
                ${graphSVG ? `
                <div class="card">
                    <div class="card-header">
                        <span>Win Probability</span>
                        <span class="prob-pill">Final: <strong>${probLeader} ${probValue}%</strong></span>
                    </div>
                    <div class="graph-wrap">${graphSVG}</div>
                </div>` : ''}
                <div class="card">
                    <div class="card-header">
                        <span>Play-by-Play Breakdown</span>
                        <span>${awayNameClean} vs ${homeNameClean}</span>
                    </div>
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th rowspan="2">Song</th>
                                    <th rowspan="2">Possession</th>
                                    <th colspan="4" class="th-away divider-left">${awayHeaderTitle}</th>
                                    <th colspan="4" class="th-home divider-left">${homeHeaderTitle}</th>
                                    <th rowspan="2" class="divider-left">Play Result</th>
                                    <th colspan="2" class="divider-left">Score</th>
                                </tr>
                                <tr>
                                    ${subHeaders.map((h, i) => `<th class="${i === 0 ? 'divider-left' : ''}">${h}</th>`).join('')}
                                    ${subHeaders.map((h, i) => `<th class="${i === 0 ? 'divider-left' : ''}">${h}</th>`).join('')}
                                    <th class="divider-left">${awayNameClean.substring(0, 3).toUpperCase()}</th>
                                    <th>${homeNameClean.substring(0, 3).toUpperCase()}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr class="period-banner"><td colspan="13">Regulation</td></tr>
        `;

        let otBannerAdded = false;

        match.history.forEach(row => {
            if (row.period === 'OVERTIME' && !otBannerAdded) {
                html += `<tr class="period-banner"><td colspan="13">Overtime</td></tr>`;
                otBannerAdded = true;
            }

            const isAwayPoss                = row.poss === 'away';
            const possName                  = isAwayPoss ? awayNameClean : homeNameClean;
            const [scoreAway, scoreHome]    = row.score.split('-').map(Number);
            const displaySong               = row.period === 'OVERTIME' ? `OT ${row.otRound}` : row.song;
            const isScoringPlay             = !row.result.includes("Punt");

            const generateCells = (patternArr, slots, sideClass) => {
                return patternArr.map((isCorrect, index) => {
                    const divClass = index === 0 ? ' class="divider-left"' : '';
                    if (isCorrect === 0) return `<td${divClass}></td>`;

                    const slotId        = slots[index];
                    const isDoubleRole  = gameConfig.doubleSlots.includes(slotId);
                    const pts           = isDoubleRole ? gameConfig.doubleMultiplier : 1;

                    return `<td${divClass}><span class="hit-badge ${sideClass} ${isDoubleRole ? 'hit-double' : ''}">${pts}</span></td>`;
                }).join('');
            };

            const awayCells = generateCells(row.awayArr, awaySlots, 'hit-away');
            const homeCells = generateCells(row.homeArr, homeSlots, 'hit-home');

            html += `<tr>
                    <td class="song-num">${displaySong}</td>
                    <td><span class="poss-pill ${isAwayPoss ? 'poss-away' : 'poss-home'}">${possName}</span></td>
                    ${awayCells}
                    ${homeCells}
                    <td class="result-cell divider-left ${isScoringPlay ? 'result-score' : ''}">${row.result}</td>
                    <td class="score-cell divider-left">${scoreAway}</td>
                    <td class="score-cell">${scoreHome}</td>
                </tr>`;
        });

        html += `</tbody></table></div></div></div></body></html>`;

        const blob  = new Blob([html], {type: "text/html"});
        const a     = document.createElement('a');
        a.href      = URL.createObjectURL(blob);
        a.download  = fileName;

        a.click();
    };

    const printHelp = (topic = null) => {
        if (topic) {
            const actualKey = Object.keys(COMMAND_DESCRIPTIONS).find(key => key.toLowerCase() === topic);

            if (actualKey)  chatMessage(`/nfl ${actualKey}: ${COMMAND_DESCRIPTIONS[actualKey]}`);
            else            chatMessage("Unknown command, type /nfl help for a list");
        }
        
        else {
            const cmds = Object.keys(COMMAND_DESCRIPTIONS).join(", ");

            chatMessage("Commands: " + cmds);
            chatMessage("Type /nfl help [command] for more details or /nfl howTo for setup steps");
        }
    };

    const printHowTo = () => {
        systemMessage("1. /nfl setHost [0-8]: Set the slot of the lobby host, defaults to -1 and can't start unless changed");
        systemMessage("2. /nfl setTeams [Away] [Home]: Set the team names, defaults to Away and Home");
        systemMessage("3. /nfl setSeries [1-3]: Set the series length, defaults to 3");
        systemMessage("4. /nfl setGame [1-3]: Set the game number, defaults to 1");
        systemMessage("5. /nfl setKnockout [True/False]: Set tiebreaker for Overtime tie, defaults to False");
        systemMessage("6. /nfl setCaptain [1-4][5-8]: Set the team Captains, defaults to 15");
        systemMessage("7. /nfl start: Start the game");
    };

    const setup = () => {
        if (typeof lobby !== 'undefined' && lobby.inLobby) Object.values(lobby.players).forEach(p => updatePlayerCache(p));

        new Listener("Host Game", (payload) => {
            playersMap = {}; 
            payload.players.forEach(p => updatePlayerCache(p)); 
        }).bindListener();
        
        new Listener("Join Game", (payload) => {
            playersMap = {}; 
            payload.quizState.players.forEach(p => updatePlayerCache(p));
        }).bindListener();

        new Listener("Game Starting",               (payload) => {payload.players.forEach(p => updatePlayerCache(p))})                                                  .bindListener();
        new Listener("New Player",                  (payload) => {updatePlayerCache(payload)})                                                                          .bindListener();
        new Listener("Player Left",                 (payload) => {updatePlayerCache(payload)})                                                                          .bindListener();
        new Listener("Spectator Change To Player",  (payload) => {updatePlayerCache(payload)})                                                                          .bindListener();
        new Listener("Player Changed Team",         (payload) => {if (playersMap[payload.gamePlayerId]) playersMap[payload.gamePlayerId].teamNumber = payload.newTeam}) .bindListener();

        new Listener("Rejoin Ability", (payload) => {if (match.isActive && !payload.isAble) {
            sendGameCommand ("pause game");
            chatMessage     (`Player disconnected, game paused automatically`);
        }}).bindListener();

        new Listener("Player Rejoined", (payload) => {
            updatePlayerCache(payload);
            if (match.isActive) chatMessage(`${payload.name} has rejoined, resume when ready`)
        }).bindListener();

        new Listener("game chat update", (payload) => {
            payload.messages.forEach(msg => {
                if (msg.message.startsWith("/nfl")) {
                    const parts             = msg.message.split(" ");
                    const cmd               = parts[1] ? parts[1].toLowerCase() : "help";
                    const arg               = parts.slice(2).join(" ").toLowerCase();
                    const cmdKey            = Object.keys(COMMAND_DESCRIPTIONS).find(k => k.toLowerCase() === cmd);
                    const isHost            = (msg.sender === selfName);
                    const publicCommands    = ["export", "flowchart", "readme", "help", "whatis", "push"];

                    if (publicCommands.includes(cmd)) {
                        setTimeout(() => {
                            const mySlot = getSelfSlot();

                            if (config.hostId !== -1 && config.hostId === mySlot) {
                                if (cmd === "push") {
                                    if (!match.isActive || match.period !== 'REGULATION')   return;
                                    if (!match.canPush  || match.pushActive)                return;

                                    let senderSlot = 0;

                                    if (typeof quiz !== 'undefined' && quiz.inQuiz) {
                                        const p = Object.values(quiz.players).find(pl => pl.name === msg.sender);
                                        if (p) senderSlot = p.teamNumber;
                                    }

                                    if (!config.captains.includes(senderSlot)) return;
                                    const side = gameConfig.awaySlots.includes(senderSlot) ? 'away' : 'home';

                                    if (match.pushes[side] > 0) {
                                        match.pushes[side]--;
                                        match.pushActive = true;
                                        chatMessage(`Push called by ${getCleanTeamName(side)}; ${match.pushes[side]} left`);
                                    }
                                } else if (cmd === "whatis") {
                                    if (!arg || arg === "help") chatMessage("Available terms: " + Object.keys(TERMS).sort().join(", "));
                                    else {
                                        if (TERMS[arg]) chatMessage(`${arg}: ${TERMS[arg]}`);
                                        else            chatMessage(`Unknown term '${arg}'. Type /nfl whatIs help for a list`);
                                    }
                                }

                                else if (cmd === "help")        printHelp           (cmdKey ? null : arg);
                                else if (cmd === "flowchart")   chatMessage         (`Flowchart: ${config.links.flowchart}`);
                                else if (cmd === "readme")      chatMessage         (`README: ${config.links.readme}`);
                                else if (cmd === "export")      downloadScoresheet  ();
                            }
                        }, config.delay);

                        return;
                    }

                    if (isHost) {
                        setTimeout(() => {
                            if (cmd === "start") startGame();
                            else if (cmd === "end") {
                                match.isActive = false;
                                systemMessage("Manually stopped");
                            } else if (cmd === "setteams") {
                                if (parts.length === 4 && parts[2].toLowerCase() !== parts[3].toLowerCase()) {
                                    config.teamNames.away = toTitleCase(parts[2]);
                                    config.teamNames.home = toTitleCase(parts[3]);

                                    updateLobbyName(config.teamNames.away, config.teamNames.home);
                                } else systemMessage("Error: Use /nfl setTeams [Away] [Home]");
                            } else if (cmd === "setgame") {
                                const num = parseInt(parts[2]);

                                if (num >= 1 && num <= 3) {config.gameNumber = num; systemMessage(`Game Number: ${num}`)}
                                else                                                systemMessage("Error: Use /nfl setGame [1-3]");
                            } else if (cmd === "sethost") {
                                const num = parseInt(parts[2]);

                                if (!isNaN(num) && num >= 0 && num <= 8) {
                                    config.hostId   = num;
                                    const hostName  = num === 0 ? "Spectator" : getPlayerNameAtTeamId(num);

                                    systemMessage(`Host: ${hostName}`);
                                } else systemMessage("Error: Use /nfl setHost [0-8]");
                            } else if (cmd === "setcaptain") {
                                const input = parts[2] ? parts[2].trim() : "";

                                if (/^[1-4][5-8]$/.test(input)) {
                                    const cap1      = parseInt(input[0], 10);
                                    const cap2      = parseInt(input[1], 10);
                                    config.captains = [cap1, cap2];

                                    systemMessage(`Captains: Slots ${cap1} and ${cap2}`);
                                } else systemMessage("Error: Use /nfl setCaptain [1-4][5-8]");
                            } else if (cmd === "setseries") {
                                const num = parseInt(parts[2]);

                                if (num === 1 || num === 2 || num === 3) {
                                    config.seriesLength = num;
                                    systemMessage(`Series Length: ${num}`);
                                } else systemMessage("Error: Use /nfl setSeries [1-3]");
                            } else if (cmd === "setknockout") {
                                const b = parseBool(parts[2]);

                                if (b !== null) {
                                    config.knockout = b;
                                    systemMessage(`Knockout Mode: ${b}`);
                                } else systemMessage("Error: Use /nfl setKnockout [true/false]");
                            } else if (cmd === "settest") {
                                const b = parseBool(parts[2]);

                                if (b !== null) {
                                    config.isTest = b;
                                    systemMessage(`Test Mode: ${b}`);
                                } else systemMessage("Error: Use /nfl setTest [true/false]");
                            } else if (cmd === "resetgame") {
                                if (match.isActive || match.history.length > 0) {
                                    match.isActive = false;

                                    resetMatchData  ();
                                    systemMessage   (`Game ${config.gameNumber} reset, tracker stopped and data wiped`);
                                } else systemMessage("Error: No active game or data to reset");
                            } else if (cmd === "reseteverything") resetEverything();
                            else if (cmd === "resetseries") {
                                if (config.seriesStats.history.length === 0 && !match.isActive && match.history.length === 0) systemMessage("Error: No series data to reset");
                                else {
                                    match.isActive = false;
                                    resetMatchData();

                                    config.gameNumber   = 1;
                                    config.seriesStats  = {awayWins: 0, homeWins: 0, draws: 0, history: []};
                                    playersMap          = {};

                                    systemMessage("Series reset, all history wiped");
                                }
                            } else if (cmd === "howto") printHowTo();
                        }, config.delay);
                    }
                }
            });
        }).bindListener();

        new Listener("answer results", (payload) => {if (match.isActive) {
            match.canPush = false;
            setTimeout(() => processRound(payload), config.delay);
        }}).bindListener();

        new Listener("play next song", () => {if (match.isActive) {
            match.pushActive    = false;
            match.canPush       = (match.period === 'REGULATION');

            if (match.pendingPause) sendGameCommand("pause game");
        }}).bindListener();
    };

    function init() {
        if (typeof quiz !== 'undefined' && typeof Listener !== 'undefined') setup       ();
        else                                                                setTimeout  (init, config.delay);
    }

    init();
})();