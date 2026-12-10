'use strict';
const COLORS = ['#bf160d','#076e20','#3c67c9','#dce62e','#ffffff','#d49324'];
const PIPS = {1:[[0,0]],2:[[-30,-30],[30,30]],3:[[-30,-30],[0,0],[30,30]],4:[[-30,-30],[30,-30],[-30,30],[30,30]],5:[[-30,-30],[30,-30],[0,0],[-30,30],[30,30]],6:[[-30,-30],[30,-30],[-30,0],[30,0],[-30,30],[30,30]]};
const $ = id => document.getElementById(id);
const rollButton = $('roll');
const words = new Map();
let rolling = false;
let ready = false;
let result = null;
let passphrase = []
const dice = [];
const NS = 'http://www.w3.org/2000/svg';
function svgElement(name, attrs) {
    const el = document.createElementNS(NS, name);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    return el;
}
function drawDie(index, value, x=0, y=0) {
    const die = dice[index];
    die.replaceChildren(svgElement('rect',{x:0,y:0,width:100,height:100,rx:18,fill:COLORS[index]}));
    for (const [dx,dy] of PIPS[value]) {
        die.append(svgElement('circle',{cx:50+dx,cy:50+dy,r:11,fill:'#19191e'}));
    }
    die.style.transform = `translate(${x}px,${y}px)`;
}
// Rejection sampling avoids modulo bias: 252 is divisible by six.
function secureDie() {
    const byte = new Uint8Array(1);
    do { crypto.getRandomValues(byte); } while (byte[0] >= 252);
    return byte[0] % 6 + 1;
}
function rollDice() { return Array.from({length:6}, secureDie); }
function showWord() {
    if (!result || rolling) return;
    const key = result.slice(0,5).join('');
    let word = words.get(key);
    passphrase.push(word);
    if ($('capital').checked && result[5]>=4) word = word[0].toUpperCase()+word.slice(1);
    $('word').textContent = passphrase;
}
function startRoll() {
    if (!ready || rolling) return;
    // Select the final secure result before starting cosmetic animation.
    result = rollDice();
    rolling = true;
    rollButton.disabled = true;
    $('capital').disabled = true;
    $('word').textContent = 'Rolling…';
    $('numbers').textContent = 'Rolling…';
    const start = performance.now();
    const durations = [20,30,40,50,60,70].map(n=>n*1000/60);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastFrame = -Infinity;
    function frame(now) {
        const elapsed = now-start;
        if (reduced || elapsed>=durations[5]) {
            result.forEach((value,i)=>drawDie(i,value));
            rolling = false;
            rollButton.disabled = false;
            $('capital').disabled = false;
            $('numbers').textContent = 'Rolled: '+result.join(' – ');
            showWord();
            return;
        }
        if (now-lastFrame>=16) {
            for (let i=0;i<6;i++) {
                if (elapsed>=durations[i]) drawDie(i,result[i]);
                // Math.random is only for visual effects, never the final result.
                else drawDie(i,1+Math.floor(Math.random()*6),Math.random()*10-5,Math.random()*10-5);
            }
            lastFrame=now;
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}
async function init() {
    for(let i=0;i<6;i++) {
        const die=svgElement('svg',{viewBox:'0 0 100 100',class:'die'});
        dice.push(die); $('dice').append(die); drawDie(i,i+1);
    }
    try {
        const response=await fetch('./words.txt');
        if(!response.ok) throw Error('Cannot load words.txt');
        for(const line of (await response.text()).trim().split(/\r?\n/)) {
            const parts=line.trim().split(/\s+/);
            if(parts.length!==2 || !/^[1-6]{5}$/.test(parts[0]) || !/^[a-z-]+$/.test(parts[1]) || words.has(parts[0])) throw Error('Invalid word list');
            words.set(parts[0],parts[1]);
        }
        if(words.size!==7776 || new Set(words.values()).size!==7776) throw Error('Expected 7,776 unique words and keys');
        ready=true; rollButton.disabled=false; $('status').textContent='7,776 words loaded';
    } catch(error) { $('status').textContent=error.message+'. Add the EFF long word list as words.txt and serve this page over HTTP or HTTPS.'; }
}
rollButton.addEventListener('click',startRoll);
$('capital').addEventListener('change',showWord);
document.addEventListener('keydown',event=>{
    if(event.code==='Space' && !event.repeat && !['BUTTON','INPUT'].includes(event.target.tagName)) {event.preventDefault();startRoll();}
});
init();
