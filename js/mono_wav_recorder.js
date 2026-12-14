// Shared mono WAV capture for instruments. The supplied source is post-Volume
// and before speaker mute. No microphone or speaker output is recorded.
window.bindMonoWavRecorder = function ({ button, getSource, filename, onStatus }) {
  if (!button) return;
  const idleTitle = button.title;
  let audioRecording = null;
  let pcmModule = null;
  function setAudioRecording(active) {
    button.classList.toggle('button-on', active);
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Stop and download WAV' : idleTitle;
  }

  function downloadRecording(chunks, frames, rate) {
    const header = new DataView(new ArrayBuffer(44));
    for (const [offset, tag] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']]) {
      for (let i = 0; i < tag.length; i++) header.setUint8(offset + i, tag.charCodeAt(i));
    }
    header.setUint32(4, 36 + frames * 2, true);
    header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); // PCM
    header.setUint16(22, 1, true); // Mono
    header.setUint32(24, rate, true);
    header.setUint32(28, rate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    header.setUint32(40, frames * 2, true);
    const url = URL.createObjectURL(new Blob([header, ...chunks], { type: 'audio/wav' }));
    const link = Object.assign(document.createElement('a'), {
      href: url,
      download: filename + '_' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.wav'
    });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  button.addEventListener('click', async event => {
    if (event.ctrlKey || event.metaKey) return;
    button.disabled = true;
    if (audioRecording) {
      audioRecording.port.postMessage('stop');
      return;
    }
    try {
      const { audio, source } = getSource() || {};
      if (!audio?.audioWorklet || !source) throw new Error('WAV recording is unavailable in this browser.');
      if (audio.state !== 'running') await audio.resume();
      await (pcmModule ??= audio.audioWorklet.addModule(button.dataset.pcmWorkletUrl)
        .catch(error => { pcmModule = null; throw error; }));
      const node = new AudioWorkletNode(audio, 'pcm-recorder', {
        outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit',
        processorOptions: { channelCount: 1 }
      });
      const chunks = [];
      let frames = 0;
      const maxFrames = audio.sampleRate * 60 * 15;
      function finish(error) {
        if (audioRecording !== node) return;
        source.disconnect(node);
        node.disconnect();
        node.port.close();
        audioRecording = null;
        setAudioRecording(false);
        button.disabled = false;
        if (error) onStatus(error);
        else if (frames) downloadRecording(chunks, frames, audio.sampleRate);
        else onStatus('No audio captured. Record for a little longer.');
      }
      node.onprocessorerror = () => finish('Audio recording stopped unexpectedly.');
      node.port.onmessage = ({ data }) => {
        if (data.type === 'stop') return finish();
        if (data.type !== 'data' || frames >= maxFrames) return;
        const input = data.channels[0];
        const count = Math.min(input.length, maxFrames - frames);
        const pcm = new DataView(new ArrayBuffer(count * 2));
        for (let i = 0; i < count; i++) {
          const sample = Math.max(-1, Math.min(1, input[i]));
          pcm.setInt16(i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
        }
        chunks.push(pcm);
        frames += count;
        if (frames === maxFrames && !button.disabled) {
          button.disabled = true;
          node.port.postMessage('stop');
        }
      };
      // Tap post-Volume, before the speaker mute. The worklet output is silent.
      source.connect(node);
      node.connect(audio.destination);
      audioRecording = node;
      setAudioRecording(true);
      node.port.postMessage('start');
    } catch (error) {
      onStatus(error.message || 'Could not start audio recording.');
    }
    button.disabled = false;
  });
};
