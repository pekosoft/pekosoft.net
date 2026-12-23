// Shared Audio Player and Video Player History wiring.
// All retained media stays in memory. History is never serialized as audio data.
function capturePlayerPlaylist(keepWorking = false) {
    return {
        kind: 'playlist',
        items: getCustomPlaylist().slice(),
        working: keepWorking && loadedAudioBuffer ? capturePlayerEdit(captureBufferSnapshot()) : null
    };
}

function capturePlayerEdit(snapshot) {
    return {
        kind: 'edit',
        item: currentPlaylistItem,
        snapshot,
        composite: compositeSession,
        position: audioPlayer.currentTime || 0,
        markersModified: markerChangesPending
    };
}

function recordPlayerEdit(label, icon, before) {
    if (!playerHistory || playerHistory.restoring) return;
    // Both before and after belong to the same source, even if playback advances later.
    const previous = capturePlayerEdit(before);
    if (before) {
        previous.position = before.position ?? previous.position;
        previous.markersModified = before.markersModified ?? previous.markersModified;
    }
    const next = capturePlayerEdit(captureBufferSnapshot());
    playerHistory.record(label, previous, next, { icon });
    updateActionButtonStates();
}

function recordPlayerPlaylist(label, icon, before) {
    if (!playerHistory || playerHistory.restoring) return;
    const after = capturePlayerPlaylist();
    if (before.items.length === after.items.length && before.items.every((item, i) => item.id === after.items[i].id)) return;
    playerHistory.record(label, before, after, { icon });
    updateActionButtonStates();
}

function canChangePlaylist() {
    if (playerHistory?.restoring || recordingPending || mediaRecorder?.state === 'recording' ||
        videoInstrument?.isRecording() || videoExportRunning) return false;
    if (getCustomPlaylist().some(item => item.mediaLoading)) {
        window.PekoStatus?.show('Wait for playlist files to finish loading.');
        return false;
    }
    return true;
}

function canRestorePlayerHistory() {
    return !recordingPending && !recordingStream && mediaRecorder?.state !== 'recording' &&
        !videoInstrument?.isRecording() && !videoInstrument?.isPreviewing() &&
        !videoExportRunning && !compositeRequest && playlistMediaWrites === 0 &&
        !getCustomPlaylist().some(item => item.mediaLoading);
}

function describePlayerHistory(state) {
    if (!state) return null;
    if (state.kind === 'playlist') return { tracks: state.items.map(({ id, name }) => ({ id, name })) };
    if (state.kind === 'tempo') return { track: state.id, bpm: state.manualBpm, source: state.manualBpmSource };
    return {
        track: state.item?.name || (state.composite ? 'Composite' : null),
        duration: state.snapshot?.buffer?.duration ?? 0,
        markers: state.snapshot?.markers ?? [],
        selection: [state.snapshot?.selectionStart ?? null, state.snapshot?.selectionEnd ?? null]
    };
}

async function restorePlayerEdit(state) {
    if (!state.snapshot) {
        clearLoadedTimelineAudio();
        renderPlaylist();
        return true;
    }
    const item = state.item;
    if (item) {
        const custom = getCustomPlaylist().find(track => track.id === item.id);
        const preset = presetPlaylist.find(track => track.id === item.id);
        if (!custom && !preset) return false;
        if (playlistView !== (preset ? 'presets' : 'custom')) setPlaylistView(preset ? 'presets' : 'custom');
        const target = custom || preset;
        if (!target.file && !target.preset) return false;
        if (isCompositeMode()) setPlaylistPlaybackMode('one');
        audioPlayer.pause();
        if (currentPlaylistItem !== target || !loadedAudioBuffer) {
            if (compositeSession || compositeRequest) disposeComposite();
            currentPlaylistItem = target;
            currentPlaylistIndex = playlist.indexOf(target);
            if (videoSession) {
                await playVideoItem(target, { autoplay: false });
                if (currentPlaylistItem !== target || !loadedAudioBuffer) return false;
            } else {
                beginPlayerWorkspace(target);
                displayFileInfo(target, state.snapshot.buffer);
            }
        }
    } else if (state.composite) {
        if (!sameCompositeMembers(state.composite.items)) return false;
        audioPlayer.pause();
        if (!isCompositeMode()) setPlaylistPlaybackMode('composite');
        compositeSession = state.composite;
        currentPlaylistItem = null;
        currentPlaylistIndex = -1;
        workspaceReady = false;
    } else {
        clearLoadedTimelineAudio();
    }
    audioPlayer.pause();
    markerChangesPending = state.markersModified;
    await restoreBufferSnapshot(state.snapshot);
    audioPlayer.currentTime = Math.max(0, Math.min(state.position, audioPlayer.duration || 0));
    if (currentPlaylistItem) {
        currentPlaylistItem.markers = timelineMarkers.slice();
        currentPlaylistItem.markersModified = markerChangesPending;
    }
    if (!isVideoPlayer) savePlayerWorkspace({ claim: true });
    playButton.classList.remove('button-on');
    syncVisualFreeze();
    renderPlaylist();
    window.refreshMarkerModule?.();
    updateActionButtonStates();
    return true;
}

// Change only membership/order represented by this entry. Entries added in
// another tab since the recorded action are not deleted or re-created.
function mergeHistoryPlaylist(current, target, opposite) {
    const targetIds = new Set(target.map(item => item.id));
    const oppositeIds = new Set(opposite.map(item => item.id));
    const currentById = new Map(current.map(item => [item.id, item]));
    const merged = target.flatMap(item => {
        const existing = currentById.get(item.id);
        return existing ? [existing] : oppositeIds.has(item.id) ? [] : [item];
    });
    return merged.concat(current.filter(item => !targetIds.has(item.id) && !oppositeIds.has(item.id)));
}

async function restorePlayerPlaylist(state, opposite) {
    const current = getCustomPlaylist().slice();
    const next = mergeHistoryPlaylist(current, state.items, opposite.items);
    const nextIds = new Set(next.map(item => item.id));
    const oldIds = new Set(current.map(item => item.id));
    const removed = current.filter(item => !nextIds.has(item.id));
    const added = next.filter(item => !oldIds.has(item.id));
    if (currentPlaylistItem && removed.some(item => item.id === currentPlaylistItem.id)) clearLoadedTimelineAudio();
    if (playlistView === 'custom') playlist = next;
    else {
        customPlaylist = next;
        setPlaylistView('custom');
    }
    currentPlaylistIndex = playlist.indexOf(currentPlaylistItem);
    // Preserve actual File objects when undoing a removal and save them back to
    // IndexedDB, rather than reconstructing dead metadata-only rows.
    if (removed.length) savePlaylistChanges(removed.map(createPlaylistRemoval));
    if (added.length) {
        const media = added.filter(item => item.file);
        const metadataOnly = added.filter(item => !item.file);
        if (media.length) saveAddedPlaylistFiles(media);
        if (metadataOnly.length) savePlaylistChanges(metadataOnly.map(createPlaylistAddition));
    }
    savePlaylistChanges([{ order: next.map(item => item.id) }]);
    renderPlaylist();
    if (state.working && nextIds.has(state.working.item?.id)) await restorePlayerEdit(state.working);
    updateActionButtonStates();
    return true;
}

async function restorePlayerHistory(state, { direction, entry }) {
    // Prevent overlapping user edits while a video source or audio working copy
    // is being restored. History navigation is locked by the shared controller.
    const modules = ['tool', 'controls', 'timeline', 'markers', 'playlist'].map(id => document.getElementById(id + '-container')).filter(Boolean);
    const inert = modules.map(module => module.inert);
    for (const module of modules) module.inert = true;
    try {
        if (state.kind === 'edit') return await restorePlayerEdit(state);
        if (state.kind === 'playlist') return await restorePlayerPlaylist(state, direction === 'undo' ? entry.after : entry.before);
        if (state.kind === 'tempo') {
            const item = getCustomPlaylist().find(track => track.id === state.id);
            if (!item) return false;
            item.manualBpm = state.manualBpm;
            item.manualBpmSource = state.manualBpmSource;
            savePlaylistMetadata(item, ['manualBpm', 'manualBpmSource']);
            if (item === currentPlaylistItem) setBpmValue(item.manualBpm ?? item.taggedBpm ?? 120);
            renderPlaylist();
            return true;
        }
        return false;
    } finally {
        if (playlistMediaWrites) {
            await new Promise(resolve => {
                const done = () => {
                    clearTimeout(timeout);
                    window.removeEventListener('player-playlist-idle', done);
                    resolve();
                };
                const timeout = setTimeout(done, 20000);
                window.addEventListener('player-playlist-idle', done, { once: true });
            });
        }
        modules.forEach((module, i) => module.inert = inert[i]);
    }
}

function initPlayerHistory() {
    const prefix = isVideoPlayer ? 'video_player' : 'player';
    playerHistory = new window.PekosoftHistory({
        tableBody: document.getElementById('player-history-table-body'),
        tableContainer: document.getElementById('player-history-table'),
        codeView: document.getElementById('player-history-code'),
        sortButton: document.getElementById('history-sort-button'),
        viewButton: document.getElementById('history-view-button'),
        undoButton: document.getElementById('history-undo-button'),
        redoButton: document.getElementById('history-redo-button'),
        sortStorageKey: prefix + '.history_sort',
        viewStorageKey: prefix + '.history_view',
        limit: MAX_BUFFER_HISTORY,
        asyncRestore: true,
        describeSnapshot: describePlayerHistory,
        restore: restorePlayerHistory,
        canRestore: canRestorePlayerHistory,
        onChange: () => updateActionButtonStates()
    });
}
