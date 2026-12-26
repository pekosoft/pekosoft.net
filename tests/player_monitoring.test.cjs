const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/player.js'), 'utf8');
const functions = source.slice(source.indexOf('function createMonitoringOutput('),
    source.indexOf('\nreconnectOutputChain();', source.indexOf('function createMonitoringOutput(')));

function setup(saved) {
    const nodes = [];
    const calls = [];
    const storage = new Map([['player.monitoring', saved]]);
    const select = { value: '', addEventListener(type, handler) { this[type] = handler; } };
    const makeNode = kind => {
        const node = {
            kind,
            connections: [],
            connect(destination, from = 0, to = 0) { this.connections.push({ destination, from, to }); },
            gain: {
                value: 1,
                cancelScheduledValues() {},
                setValueAtTime(value) { this.value = value; },
                setTargetAtTime(value, time, constant) {
                    this.value = value;
                    calls.push({ time, constant });
                }
            }
        };
        nodes.push(node);
        return node;
    };
    const context = {
        currentTime: 1,
        createGain: () => makeNode('gain'),
        createChannelSplitter: () => makeNode('splitter'),
        createChannelMerger: () => makeNode('merger')
    };
    const input = makeNode('input');
    const output = makeNode('output');
    const scope = { context, input, output, monitoringSelect: select, STORAGE: { monitoring: 'player.monitoring' },
        localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } };
    vm.runInNewContext(functions + '\nconst monitoringOutput = createMonitoringOutput(context, input, output); initMonitoring();', scope);
    const stereoInput = input.connections[0].destination;
    const splitter = stereoInput.connections[0].destination;
    const merger = nodes.find(node => node.kind === 'merger');
    function monitor(left, right) {
        const result = [0, 0];
        for (const { destination, from } of splitter.connections) {
            const connection = destination.connections[0];
            assert.equal(connection.destination, merger);
            result[connection.to] += [left, right][from] * destination.gain.value;
        }
        return result;
    }
    return { select, storage, monitor, stereoInput, merger, output, calls };
}

test('monitoring controls speaker channel routing, preserves unity stereo, and changes in place', () => {
    const { select, storage, monitor, stereoInput, merger, output, calls } = setup(null);
    assert.equal(select.value, 'stereo');
    assert.equal(stereoInput.channelCount, 2);
    assert.equal(stereoInput.channelCountMode, 'explicit');
    assert.equal(stereoInput.channelInterpretation, 'speakers');
    assert.equal(merger.connections[0].destination, output);
    for (const [mode, expected] of Object.entries({
        stereo: [0.8, 0.2], mono: [0.5, 0.5], left: [0.8, 0.8],
        right: [0.2, 0.2], mid: [0.5, 0.5], side: [0.3, 0.3]
    })) {
        select.value = mode;
        select.change();
        assert.equal(storage.get('player.monitoring'), mode);
        monitor(0.8, 0.2).forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-9));
    }
    assert.deepEqual(monitor(0.5, 0.5), [0, 0]);
    assert.deepEqual(monitor(0.5, -0.5), [0.5, 0.5]);
    assert.equal(calls.length, 24);
    assert.ok(calls.every(call => call.constant === 0.005));
});

test('monitoring restores the chosen mode and falls back safely for invalid settings', () => {
    const saved = setup('right');
    assert.equal(saved.select.value, 'right');
    assert.deepEqual(saved.monitor(0.8, 0.2), [0.2, 0.2]);
    const invalid = setup('constructor');
    assert.equal(invalid.select.value, 'stereo');
    assert.deepEqual(invalid.monitor(0.8, 0.2), [0.8, 0.2]);
    assert.match(source, /createMonitoringOutput\(mainAudioContext, postAnalyser, masterGain\)/);
    assert.doesNotMatch(source, /postAnalyser\.connect\(masterGain\)/);
    assert.match(source, /monitoring: 'player\.monitoring'/);
    assert.match(source, /initPlayerKnobs\(\);\s*initMonitoring\(\);/);
});

test('both shared Player Controls and Help provide the same Monitoring choices', () => {
    const markup = fs.readFileSync(path.join(root, 'tools/audio_player.php'), 'utf8');
    const block = markup.match(/<label for="monitoring-select"[^>]*>Monitoring:<\/label>\s*<select id="monitoring-select">([\s\S]*?)<\/select>/)[1];
    assert.deepEqual(Array.from(block.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g), m => [m[1], m[2]]),
        ['Stereo', 'Mono', 'Left', 'Right', 'Mid', 'Side'].map(label => [label.toLowerCase(), label]));
    assert.match(fs.readFileSync(path.join(root, 'tools/video_player.php'), 'utf8'), /audio_player\.php/);
    for (const tool of ['audio_player', 'video_player']) {
        const help = fs.readFileSync(path.join(root, 'help', tool + '.php'), 'utf8');
        assert.match(help, /<h1>Monitoring <span class="object">menu<\/span><\/h1>/);
    }
});
