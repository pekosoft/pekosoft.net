// Edited time maps to ranges of the original video. The browser clocks the
// picture and audio together on one media element, including across edits.
(function (root) {
    'use strict';

    const durationOf = (segments) => segments.reduce((duration, { start, end }) => duration + end - start, 0);
    const makeSegment = (start, end, gain = 1) => gain === 1 ? { start, end } : { start, end, gain };
    const cloneSegments = (segments) => segments.map(({ start, end, gain }) => makeSegment(start, end, gain));
    const clampTime = (time, duration) => Math.max(0, Math.min(duration, Number(time) || 0));

    function sliceSegments(segments, start, end) {
        let offset = 0;
        const result = [];
        for (const segment of segments) {
            const next = offset + segment.end - segment.start;
            const from = Math.max(start, offset);
            const to = Math.min(end, next);
            if (to - from > 1e-8) result.push(makeSegment(
                segment.start + from - offset, segment.start + to - offset, segment.gain
            ));
            offset = next;
        }
        return result;
    }

    function mergeSegments(segments) {
        const result = [];
        for (const segment of cloneSegments(segments)) {
            const previous = result.at(-1);
            if (previous && previous.gain === segment.gain && Math.abs(previous.end - segment.start) < 1e-8) {
                previous.end = segment.end;
            } else result.push(segment);
        }
        return result;
    }

    function replaceSegments(segments, start, end, inserted = []) {
        return mergeSegments([...sliceSegments(segments, 0, start), ...inserted,
            ...sliceSegments(segments, end, durationOf(segments))]);
    }

    function applyGainToSegments(segments, start, end, gain) {
        const adjusted = sliceSegments(segments, start, end).map(segment =>
            makeSegment(segment.start, segment.end, (segment.gain ?? 1) * gain));
        return replaceSegments(segments, start, end, adjusted);
    }

    function locateTime(segments, time) {
        const target = clampTime(time, durationOf(segments));
        let offset = 0;
        for (let index = 0; index < segments.length; index++) {
            const { start, end } = segments[index];
            const next = offset + end - start;
            if (target < next - 1e-8 || index === segments.length - 1) {
                return { index, offset, sourceTime: start + target - offset };
            }
            offset = next;
        }
        return { index: 0, offset: 0, sourceTime: 0 };
    }

    function createTransport(video) {
        let edits = null;
        let segments = null; // Picture continuity ignores audio gain boundaries.
        let gainSchedule = null;
        let hasGainEdits = false;
        let waiting = false;
        let position = { index: 0, offset: 0 };
        let loop = false;
        let finished = false;
        let frameId = null;
        let seekingTo = null;

        function setTime(time) {
            finished = false;
            if (!segments?.length) {
                if (segments) return;
                video.currentTime = Number(time) || 0;
                return;
            }
            position = locateTime(segments, time);
            const target = clampTime(position.sourceTime, video.duration);
            if (Math.abs(video.currentTime - target) > 1e-5 || video.seeking) {
                seekingTo = target;
                video.currentTime = target;
            } else {
                seekingTo = null;
            }
            syncGain();
        }

        function getTime() {
            if (segments === null) return video.currentTime;
            if (!segments.length) return 0;
            const segment = segments[position.index];
            return position.offset + clampTime((seekingTo ?? video.currentTime) - segment.start, segment.end - segment.start);
        }

        function syncGain() {
            if (!gainSchedule) return;
            if (!hasGainEdits) { gainSchedule(1, []); return; }
            const time = getTime();
            const { index, offset } = locateTime(edits, time);
            const gain = edits[index].gain ?? 1;
            const upcoming = [];
            if (!video.paused && !video.seeking && seekingTo === null && !finished && !waiting) {
                let boundary = offset;
                const rate = video.playbackRate || 1;
                for (let i = index; i < edits.length - 1; i++) {
                    const edit = edits[i];
                    const next = edits[i + 1];
                    boundary += edit.end - edit.start;
                    // A discontinuity is handled after seeking to the next picture range.
                    if (Math.abs(edit.end - next.start) >= 1e-8) break;
                    if (edit.gain !== next.gain && boundary > time) {
                        upcoming.push({ gain: next.gain ?? 1, delay: (boundary - time) / rate });
                    }
                }
            }
            gainSchedule(gain, upcoming);
        }

        function advance() {
            if (!segments?.length || video.seeking || seekingTo !== null || finished) return false;
            const current = segments[position.index];
            if (!video.ended && video.currentTime < current.end - 0.001) return false;
            if (position.index < segments.length - 1) {
                const ended = video.ended;
                setTime(position.offset + current.end - current.start);
                if (ended) video.play().catch(() => {});
                return true;
            }
            if (loop) {
                const ended = video.ended;
                setTime(0);
                if (ended) video.play().catch(() => {});
                return true;
            }
            finished = true;
            if (!video.ended) {
                video.pause();
                video.dispatchEvent(new Event('ended'));
            }
            return false;
        }

        video.addEventListener('seeked', () => {
            if (!video.seeking) {
                seekingTo = null;
                syncGain();
            }
        });
        video.addEventListener('waiting', () => { waiting = true; syncGain(); });
        video.addEventListener('playing', () => { waiting = false; syncGain(); });
        for (const event of ['pause', 'ended', 'ratechange', 'seeking']) {
            video.addEventListener(event, syncGain);
        }
        video.addEventListener('timeupdate', () => {
            if (!video.paused && !video.ended && !advance() && hasGainEdits) syncGain();
        });
        video.addEventListener('ended', (event) => {
            if (event.isTrusted && advance()) event.stopImmediatePropagation();
        }, true);
        function scheduleFrames() {
            if (frameId !== null || typeof video.requestVideoFrameCallback !== 'function' || video.paused) return;
            frameId = video.requestVideoFrameCallback(() => {
                frameId = null;
                if (!video.paused) advance();
                scheduleFrames();
            });
        }
        video.addEventListener('playing', scheduleFrames);
        function cancelFrames() {
            if (frameId === null) return;
            video.cancelVideoFrameCallback(frameId);
            frameId = null;
        }
        video.addEventListener('pause', cancelFrames);
        video.addEventListener('emptied', cancelFrames);

        function replace(next, time = getTime()) {
            edits = next === null ? null : cloneSegments(next);
            hasGainEdits = Boolean(edits?.some(segment => segment.gain !== undefined));
            segments = edits === null ? null : mergeSegments(edits.map(({ start, end }) => ({ start, end })));
            position = { index: 0, offset: 0 };
            finished = false;
            seekingTo = null;
            if (segments?.length) setTime(time);
            else {
                if (segments) video.pause();
                syncGain();
            }
        }

        const transport = new Proxy(video, {
            get(target, key) {
                if (key === 'duration') return segments === null ? (Number.isFinite(video.duration) ? video.duration : NaN) : durationOf(segments);
                if (key === 'currentTime') return getTime();
                if (key === 'ended') return finished || video.ended;
                if (key === 'loop') return loop;
                if (key === 'play') return async () => {
                    if (segments && !segments.length) return;
                    if (finished || (segments?.length && getTime() >= durationOf(segments) - 0.001)) setTime(0);
                    return video.play();
                };
                const value = Reflect.get(target, key, target);
                return typeof value === 'function' ? value.bind(target) : value;
            },
            set(target, key, value) {
                if (key === 'currentTime') { setTime(value); return true; }
                if (key === 'loop') { loop = Boolean(value); return true; }
                if (key === 'src') { waiting = false; replace(null); }
                return Reflect.set(target, key, value, target);
            }
        });
        return { transport, replace, isEmpty: () => segments?.length === 0,
            read: () => edits === null ? null : cloneSegments(edits),
            setGainSchedule(callback) { gainSchedule = callback; syncGain(); } };
    }

    const api = { createTransport, durationOf, sliceSegments, replaceSegments, locateTime, cloneSegments, applyGainToSegments };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PekoVideoPlayerAdapter = api;
})(globalThis);
