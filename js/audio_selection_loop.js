// Audio Player selection loops use the audio clock, not media timeupdate seeks.
window.PekoAudioSelectionLoop = (() => {
    function create({ media, getContext, getDestination }) {
        let range = null;
        let active = null;
        let timer = null;
        const emit = name => media.dispatchEvent(new Event(name));
        const position = () => {
            if (!active) return media.currentTime;
            const { start, end, offset, clock, context } = active;
            return start + ((offset - start + Math.max(0, context.currentTime - clock)) % (end - start));
        };

        function stopNode() {
            if (!active) return;
            active.node.stop();
            active.node.disconnect();
            active = null;
            window.clearInterval(timer);
            timer = null;
        }

        function startAt(time) {
            const context = getContext();
            const destination = getDestination();
            if (!range || media.playbackRate !== 1 || !context || !destination) return false;
            const { buffer, start, end } = range;
            const offset = Number.isFinite(time) && time >= start && time < end ? time : start;
            stopNode();
            const node = context.createBufferSource();
            node.buffer = buffer;
            node.loop = true;
            node.loopStart = start;
            node.loopEnd = end;
            node.connect(destination);
            media.pause();
            const clock = context.currentTime;
            node.start(clock, offset);
            active = { node, start, end, offset, clock, context };
            timer = window.setInterval(() => emit('timeupdate'), 50);
            emit('timeupdate');
            return true;
        }

        function handBack(keepPlaying) {
            if (!active) return;
            const time = position();
            stopNode();
            media.currentTime = time;
            if (keepPlaying) {
                media.play().catch(error => {
                    if (error?.name !== 'AbortError') console.warn('Could not resume Audio Player:', error);
                    if (media.paused) emit('pause');
                });
            } else {
                emit('timeupdate');
                emit('pause');
            }
        }

        function clearSource() {
            stopNode();
            range = null;
        }

        const transport = new Proxy(media, {
            get(target, key) {
                if (key === 'paused' && active) return false;
                if (key === 'ended' && active) return false;
                if (key === 'currentTime') return position();
                if (key === 'play') return async () => {
                    if (active) return;
                    if (startAt(media.currentTime)) emit('play');
                    else await media.play();
                };
                if (key === 'pause') return () => {
                    if (active) handBack(false);
                    else media.pause();
                };
                if (key === 'load') return () => {
                    clearSource();
                    media.load();
                };
                if (key === 'removeAttribute') return name => {
                    if (name === 'src') clearSource();
                    media.removeAttribute(name);
                };
                const value = Reflect.get(target, key, target);
                return typeof value === 'function' ? value.bind(target) : value;
            },
            set(target, key, value) {
                if (key === 'src') clearSource();
                if (key === 'currentTime' && active) {
                    startAt(Number(value));
                    emit('seeked');
                    return true;
                }
                const written = Reflect.set(target, key, value, target);
                // The media element preserves pitch when Speed is changed.
                // Keep that behavior rather than pitch-shifting a buffer loop.
                if (key === 'playbackRate') {
                    if (active && media.playbackRate !== 1) handBack(true);
                    else if (!active && range && !media.paused && media.playbackRate === 1) {
                        startAt(media.currentTime);
                    }
                }
                return written;
            }
        });

        function setSelection(buffer, selection) {
            const rate = buffer?.sampleRate || 1;
            const frame = time => Math.min(buffer?.length || 0, Math.max(0, Math.round(time * rate)));
            const first = frame(selection?.start);
            const last = frame(selection?.end);
            const next = buffer && selection && last - first > 1
                ? { buffer, start: first / rate, end: last / rate } : null;
            if (next?.buffer === range?.buffer && next?.start === range?.start && next?.end === range?.end) return;
            const time = position();
            const playing = Boolean(active) || !media.paused;
            range = next;
            if (playing && range && startAt(time)) return;
            if (active) handBack(playing);
        }

        return { transport, setSelection, get active() { return Boolean(active); } };
    }

    return { create };
})();
