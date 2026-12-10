// Shared audio format availability for browser tools.
window.getAudioRecordingFormats = (Recorder = window.MediaRecorder) => [
    { value: 'wav', label: 'WAV (PCM)', mimeType: 'audio/wav', extension: 'wav' },
    { value: 'webm', label: 'WebM (Opus)', mimeType: 'audio/webm;codecs=opus', extension: 'webm' },
    { value: 'ogg', label: 'Ogg (Opus)', mimeType: 'audio/ogg;codecs=opus', extension: 'ogg' },
    { value: 'mp4', label: 'MP4 (AAC)', mimeType: 'audio/mp4;codecs=mp4a.40.2', extension: 'm4a' }
].filter(format => format.value === 'wav'
    || (Recorder?.isTypeSupported?.(format.mimeType)));
