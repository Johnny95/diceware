
'use strict';

// ==========================================
// 1. CONSTANTS
// ==========================================

const COLORS = [
    '#bf160d',
    '#076e20',
    '#3c67c9',
    '#dce62e',
    '#ffffff',
    '#d49324'
];

const COLOR_NAMES = [
    'Red', 'Green', 'Blue', 'Yellow', 'White', 'Orange'
];

const PIPS = {
    1: [[0, 0]],
    2: [[-30, -30], [30, 30]],
    3: [[-30, -30], [0, 0], [30, 30]],
    4: [[-30, -30], [30, -30], [-30, 30], [30, 30]],
    5: [[-30, -30], [30, -30], [0, 0], [-30, 30], [30, 30]],
    6: [[-30, -30], [30, -30], [-30, 0],
        [30, 0], [-30, 30], [30, 30]]
};

const MAX_WORDS = 6;

const ROLL_DURATION = [20, 30, 40, 50, 60, 70]
    .map(n => n * 1000 / 60);

const NS = 'http://www.w3.org/2000/svg';

const $ = id => document.getElementById(id);

const rollButton = $('roll');
const manualButton = $('manual');
const resetButton = $('reset');


// ==========================================
// 2. STATE VARIABLES
// ==========================================

const words = new Map();
const dice = [];

let ready = false;
let rolling = false;
let manualRolling = false;
let collectWord = false;
let useCapital = false;

let result = [1, 2, 3, 4, 5, 6];
let passphrase = [];

let activeDice = Array(6).fill(false);
let stopTimes = Array(6).fill(0);

let animationId = null;
let lastFrame = -Infinity;


// ==========================================
// 3. SOUND EFFECTS
// ==========================================

const shuffleSound = new Audio('dice_shake.wav');
//const clickSound = new Audio('dice_shake.wav');

shuffleSound.loop = false;
shuffleSound.volume = 0.7;
//clickSound.volume = 0.7;

function startSound() {
    if (!$('sound').checked) return;

    if (shuffleSound.paused) {
        shuffleSound.play().catch(() => {});
    }
}

function stopSound() {
    shuffleSound.pause();
    shuffleSound.currentTime = 0;
}

function playClick() {
    if (!$('sound').checked) return;

    const sound = clickSound.cloneNode();
    sound.volume = clickSound.volume;
    sound.play().catch(() => {});
}


// ==========================================
// 4. DRAWING THE DICE
// ==========================================

function svgElement(name, attrs) {
    const el = document.createElementNS(NS, name);

    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, value);
    }

    return el;
}

function drawDie(index, value, x = 0, y = 0) {
    const die = dice[index];

    die.replaceChildren(
        svgElement('rect', {
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            rx: 18,
            fill: COLORS[index]
        })
    );

    for (const [dx, dy] of PIPS[value]) {
        die.append(
            svgElement('circle', {
                cx: 50 + dx,
                cy: 50 + dy,
                r: 11,
                fill: '#19191e'
            })
        );
    }

    die.style.transform = `translate(${x}px, ${y}px)`;

    die.setAttribute(
        'aria-label',
        `${COLOR_NAMES[index]} die: ${value}`
    );
}


// ==========================================
// 5. SECURE RANDOMNESS
// ==========================================

// Rejection sampling avoids modulo bias.
// 252 is divisible by six.

function secureDie() {
    const byte = new Uint8Array(1);

    do {
        crypto.getRandomValues(byte);
    } while (byte[0] >= 252);

    return byte[0] % 6 + 1;
}

function rollDice() {
    return Array.from({ length: 6 }, secureDie);
}


// ==========================================
// 6. PASSPHRASE GENERATION
// ==========================================

function showWord() {
    if (rolling || passphrase.length >= MAX_WORDS) return;

    const key = result.slice(0, 5).join('');

    let word = words.get(key);

    // Orange die determines capitalisation.
    if (useCapital && result[5] >= 4) {
        word = word[0].toUpperCase() + word.slice(1);
    }

    passphrase.push(word);

    updatePassphrase();
}

function updatePassphrase() {
    $('word').textContent = passphrase.join('-') || '—';

    $('count').textContent =
        `Words: ${passphrase.length} / ${MAX_WORDS}`;
}


// ==========================================
// 7. UPDATE INTERFACE
// ==========================================

function updateControls() {
    rollButton.disabled = !ready;
    manualButton.disabled = !ready;

    $('capital').disabled = rolling;

    rollButton.textContent = rolling
        ? 'Stop dice'
        : 'Roll dice';

    manualButton.disabled = !ready || rolling;

    if (manualRolling) {
        $('status').textContent =
            'Manual rolling — tap dice or press Stop';
    } else if (rolling) {
        $('status').textContent = 'Rolling…';
    } else if (passphrase.length >= MAX_WORDS) {
        $('status').textContent = 'Passphrase complete';
    } else if (ready) {
        $('status').textContent = 'Ready to roll';
    }
}


// ==========================================
// 8. ANIMATION
// ==========================================

function animationFrame(now) {
    animationId = null;

    if (!rolling) return;

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    const updateVisuals = now - lastFrame >= 16;

    for (let i = 0; i < 6; i++) {
        if (!activeDice[i]) continue;

        // Stop dice when their countdown finishes.
        if (now >= stopTimes[i]) {
            stopDie(i);
        }

        // Cosmetic animation only.
        else if (updateVisuals && !reduced) {
            drawDie(
                i,
                1 + Math.floor(Math.random() * 6),
                Math.random() * 10 - 5,
                Math.random() * 10 - 5
            );
        }
    }

    if (updateVisuals) {
        lastFrame = now;
    }

    // Equivalent to Python's not any(activeDice).
    if (!activeDice.some(Boolean)) {
        finishRoll();
        return;
    }

    animationId = requestAnimationFrame(animationFrame);
}

function startAnimation() {
    lastFrame = -Infinity;

    if (animationId === null) {
        animationId = requestAnimationFrame(animationFrame);
    }
}


// ==========================================
// 9. AUTOMATIC & MANUAL ROLLING
// ==========================================

function startRoll(manual = false) {
    if (!ready || rolling) return;

    // Select all final secure values before animation.
    result = rollDice();

    rolling = true;
    manualRolling = manual;
    collectWord = true;

    // Save the checkbox setting for this roll.
    useCapital = $('capital').checked;

    activeDice = Array(6).fill(true);

    const now = performance.now();

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    stopTimes = ROLL_DURATION.map(duration => {
        if (manual) return Infinity;
        return now + (reduced ? 0 : duration);
    });

    $('numbers').textContent = 'Rolling…';

    startSound();
    updateControls();
    startAnimation();
}

function stopRolling() {
    if (!rolling) return;

    manualRolling = false;

    const now = performance.now();

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    // Allow the remaining dice to settle gradually.
    for (let i = 0; i < 6; i++) {
        if (activeDice[i]) {
            stopTimes[i] = Math.min(
                stopTimes[i],
                now + (reduced ? 0 : ROLL_DURATION[i])
            );
        }
    }

    updateControls();
}

function stopDie(index) {
    if (!activeDice[index]) return;

    activeDice[index] = false;
    stopTimes[index] = 0;

    drawDie(index, result[index]);

    playClick();
}

function finishRoll() {
    rolling = false;
    manualRolling = false;

    stopSound();

    $('numbers').textContent =
        'Rolled: ' + result.join(' – ');

    if (collectWord) {
        showWord();
    }

    // Prevent the same roll being collected twice.
    collectWord = false;

    updateControls();
}


// ==========================================
// 10. INDIVIDUAL DICE
// ==========================================

function handleDieClick(index) {
    if (!ready) return;

    // Stop an individual die during an existing roll.
    if (rolling) {
        if (activeDice[index]) {
            stopDie(index);

            if (!activeDice.some(Boolean)) {
                if (animationId !== null) {
                    cancelAnimationFrame(animationId);
                    animationId = null;
                }

                finishRoll();
            }
        }

        return;
    }

    // Otherwise roll just this die in practice mode.
    result[index] = secureDie();

    rolling = true;
    manualRolling = false;

    // Individual rolls must not generate a passphrase word.
    collectWord = false;

    activeDice = Array(6).fill(false);
    activeDice[index] = true;

    stopTimes = Array(6).fill(0);

    const reduced = matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    stopTimes[index] =
        performance.now() + (reduced ? 0 : ROLL_DURATION[index]);

    $('numbers').textContent = 'Rolling individual die…';

    startSound();
    updateControls();
    startAnimation();
}


// ==========================================
// 11. RESET
// ==========================================

function reset() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    stopSound();

    rolling = false;
    manualRolling = false;
    collectWord = false;

    result = [1, 2, 3, 4, 5, 6];
    activeDice = Array(6).fill(false);
    stopTimes = Array(6).fill(0);

    passphrase = [];

    result.forEach((value, i) => drawDie(i, value));

    $('numbers').textContent = 'Ready to roll';

    updatePassphrase();

    if (ready) {
        updateControls();
    }
}


// ==========================================
// 12. INITIALISATION
// ==========================================

async function init() {
    for (let i = 0; i < 6; i++) {
        const die = svgElement('svg', {
            viewBox: '0 0 100 100',
            class: 'die',
            role: 'button',
            tabindex: '0'
        });

        dice.push(die);

        $('dice').append(die);

        drawDie(i, i + 1);

        die.addEventListener('click', () => {
            handleDieClick(i);
        });

        die.addEventListener('keydown', event => {
            if (event.code === 'Space' || event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();

                if (!event.repeat) {
                    handleDieClick(i);
                }
            }
        });
    }

    try {
        const response = await fetch('./words.txt');

        if (!response.ok) {
            throw Error('Cannot load words.txt');
        }

        const text = await response.text();

        for (const line of text.trim().split(/\r?\n/)) {
            const parts = line.trim().split(/\s+/);

            if (
                parts.length !== 2 ||
                !/^[1-6]{5}$/.test(parts[0]) ||
                !/^[a-z-]+$/.test(parts[1]) ||
                words.has(parts[0])
            ) {
                throw Error('Invalid word list');
            }

            words.set(parts[0], parts[1]);
        }

        if (
            words.size !== 7776 ||
            new Set(words.values()).size !== 7776
        ) {
            throw Error('Expected 7,776 unique words and keys');
        }

        ready = true;

        updateControls();

        $('status').textContent = '7,776 words loaded';

    } catch (error) {
        $('status').textContent =
            error.message +
            '. Add the EFF long word list as words.txt ' +
            'and serve this page over HTTP or HTTPS.';
    }
}


// ==========================================
// 13. EVENT LISTENERS
// ==========================================

function toggleRoll() {
    if (rolling) {
        stopRolling();
    } else {
        startRoll();
    }
}

rollButton.addEventListener('click', toggleRoll);

manualButton.addEventListener('click', () => {
    startRoll(true);
});

resetButton.addEventListener('click', reset);

$('sound').addEventListener('change', () => {
    if ($('sound').checked && rolling) {
        startSound();
    } else {
        stopSound();
    }
});

document.addEventListener('keydown', event => {
    if (
        event.repeat ||
        ['BUTTON', 'INPUT', 'TEXTAREA'].includes(event.target.tagName)
    ) {
        return;
    }

    if (event.code === 'Space') {
        event.preventDefault();
        toggleRoll();
    }

    else if (event.code === 'KeyS') {
        startRoll(true);
    }

    else if (event.code === 'KeyR') {
        reset();
    }
});

init();
