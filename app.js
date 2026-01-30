// DOM Elements
const appContainer = document.getElementById('app-container');
const idleState = document.getElementById('idle-state');
const recordingState = document.getElementById('recording-state');
const cameraRecordingState = document.getElementById('camera-recording-state');
const finishedState = document.getElementById('finished-state');

const startRecordBtn = document.getElementById('start-record-btn');
const pauseBtn = document.getElementById('pause-btn');
const stopBtn = document.getElementById('stop-btn');
const cameraStopBtn = document.getElementById('camera-stop-btn');
const downloadBtn = document.getElementById('download-btn');
const newRecordingBtn = document.getElementById('new-recording-btn');

const includeAudioCheckbox = document.getElementById('include-audio');
const includeCameraCheckbox = document.getElementById('include-camera');
const cameraOptions = document.getElementById('camera-options');
const previewVideo = document.getElementById('preview-video');
const playbackVideo = document.getElementById('playback-video');
const cameraFullscreenVideo = document.getElementById('camera-fullscreen-video');
const recordingTimeEl = document.getElementById('recording-time');
const cameraRecordingTimeEl = document.getElementById('camera-recording-time');
const finalDurationEl = document.getElementById('final-duration');
const fileSizeEl = document.getElementById('file-size');
const cameraCountdown = document.getElementById('camera-countdown');
const cameraCountdownNumber = document.getElementById('camera-countdown-number');

// Shape buttons
const shapeCircleBtn = document.getElementById('shape-circle');
const shapeRoundedBtn = document.getElementById('shape-rounded');

// Position buttons
const posTLBtn = document.getElementById('pos-tl');
const posTRBtn = document.getElementById('pos-tr');
const posBLBtn = document.getElementById('pos-bl');
const posBRBtn = document.getElementById('pos-br');

// Track if recording with camera
let recordingWithCamera = false;

// Recording State
let mediaRecorder = null;
let recordedChunks = [];
let screenStream = null;
let cameraStream = null;
let recordingStartTime = null;
let recordingDuration = 0;
let timerInterval = null;
let isPaused = false;
let recordedBlob = null;

// Pending recording settings (saved when countdown starts)
let pendingRecordingSettings = null;

// Camera settings
let cameraShape = 'circle'; // 'circle' or 'rounded'
let cameraPosition = 'pos-bl'; // 'pos-tl', 'pos-tr', 'pos-bl', 'pos-br'

// Original popup position (to restore after recording)
let originalPopupPosition = null;

// Initialize
async function init() {
    // Initialize Webfuse popup if available
    if (typeof browser !== 'undefined' && browser.browserAction) {
        browser.browserAction.openPopup();
        browser.browserAction.detachPopup();
        browser.browserAction.resizePopup(300, 400);
        browser.browserAction.setPopupStyles({ 
            borderRadius: '16px', 
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            overflow: 'hidden',
            padding: '0px',
            margin: '0px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
        });
        browser.browserAction.setPopupPosition({ bottom: '20px', right: '20px' });
    }

    // Listen for messages from background script
    if (typeof browser !== 'undefined' && browser.runtime) {
        browser.runtime.onMessage.addListener((message) => {
            switch (message.type) {
                case 'COUNTDOWN_UPDATE':
                    // Update countdown display on camera view
                    if (recordingWithCamera && cameraCountdown && cameraCountdownNumber) {
                        cameraCountdownNumber.textContent = message.count;
                        cameraCountdown.classList.remove('hidden');
                    }
                    break;
                case 'COUNTDOWN_FINISHED':
                    // Hide countdown and start actual recording
                    if (cameraCountdown) {
                        cameraCountdown.classList.add('hidden');
                    }
                    startActualRecording();
                    break;
                case 'STOP_RECORDING':
                    // Icon was clicked while recording - stop it
                    stopRecording();
                    break;
            }
        });

        // Check if we're currently recording (popup state is preserved in Webfuse)
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            showRecordingUI();
        }
    }

    // Event Listeners
    startRecordBtn.addEventListener('click', initiateRecording);
    pauseBtn.addEventListener('click', togglePause);
    stopBtn.addEventListener('click', stopRecording);
    cameraStopBtn.addEventListener('click', stopRecording);
    downloadBtn.addEventListener('click', downloadRecording);
    newRecordingBtn.addEventListener('click', resetToIdle);

    // Camera toggle
    includeCameraCheckbox.addEventListener('change', () => {
        if (includeCameraCheckbox.checked) {
            cameraOptions.classList.remove('hidden');
        } else {
            cameraOptions.classList.add('hidden');
        }
    });

    // Shape selection
    shapeCircleBtn.addEventListener('click', () => {
        cameraShape = 'circle';
        shapeCircleBtn.classList.add('active');
        shapeRoundedBtn.classList.remove('active');
        updateCameraPreviewStyle();
    });

    shapeRoundedBtn.addEventListener('click', () => {
        cameraShape = 'rounded';
        shapeRoundedBtn.classList.add('active');
        shapeCircleBtn.classList.remove('active');
        updateCameraPreviewStyle();
    });

    // Position selection
    const posButtons = [posTLBtn, posTRBtn, posBLBtn, posBRBtn];
    posButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            posButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            cameraPosition = btn.id;
            updateCameraPreviewStyle();
        });
    });

    // Initialize draggable popup
    initDraggable();
}

function updateCameraPreviewStyle() {
    // Camera preview settings are saved but not used in popup anymore
    // They could be used for an on-page overlay in the future
}

// Show camera recording UI (circular camera feed)
async function showCameraRecordingUI() {
    if (typeof browser === 'undefined' || !browser.browserAction) return;
    
    // Save original position before changing
    try {
        originalPopupPosition = await browser.browserAction.getPopupPosition();
    } catch (e) {
        originalPopupPosition = { bottom: '20px', right: '20px' };
    }
    
    const margin = '20px';
    
    // Style popup with transparent background (video will be circular in center)
    browser.browserAction.setPopupStyles({ 
        backgroundColor: 'transparent',
        overflow: 'visible',
        padding: '0px',
        margin: '0px',
        boxShadow: 'none'
    });
    
    // Resize popup - min width is 300, so use 300x200 with centered 200x200 video
    browser.browserAction.resizePopup(300, 200);
    
    // Set position based on camera position setting
    const positionMap = {
        'pos-tl': { top: margin, left: margin },
        'pos-tr': { top: margin, right: margin },
        'pos-bl': { bottom: margin, left: margin },
        'pos-br': { bottom: margin, right: margin }
    };
    const position = positionMap[cameraPosition] || positionMap['pos-br'];
    browser.browserAction.setPopupPosition(position);
    
    // Show camera feed
    cameraFullscreenVideo.srcObject = cameraStream;
    showState('camera-recording');
}

// Show recording UI with appropriate state (used when popup reopens during recording)
function showRecordingUI() {
    // Update timer display if we have start time
    if (recordingStartTime) {
        recordingDuration = Math.floor((Date.now() - recordingStartTime) / 1000);
        const timeStr = formatTime(recordingDuration);
        recordingTimeEl.textContent = timeStr;
        cameraRecordingTimeEl.textContent = timeStr;
        // Restart timer interval
        startTimer();
    }
    
    // Show appropriate recording state based on camera mode
    if (recordingWithCamera && cameraStream) {
        cameraFullscreenVideo.srcObject = cameraStream;
        showState('camera-recording');
    } else {
        // Set up screen preview if available
        if (screenStream) {
            previewVideo.srcObject = screenStream;
        }
        showState('recording');
    }
}

// Called when user clicks the record button - starts countdown
async function initiateRecording() {
    try {
        const includeAudio = includeAudioCheckbox.checked;
        const includeCamera = includeCameraCheckbox.checked;
        
        // Track if recording with camera for later UI decisions
        recordingWithCamera = includeCamera;
        
        // Request screen capture FIRST (requires user gesture)
        const displayMediaOptions = {
            video: {
                displaySurface: 'browser',
                cursor: 'always'
            },
            audio: includeAudio,
            preferCurrentTab: true,
            selfBrowserSurface: 'include',
            systemAudio: 'include'
        };

        screenStream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);

        // If audio is requested but not available from screen, try to get microphone
        if (includeAudio && !screenStream.getAudioTracks().length) {
            try {
                const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                audioStream.getAudioTracks().forEach(track => {
                    screenStream.addTrack(track);
                });
            } catch (audioErr) {
                console.log('Could not get microphone audio:', audioErr);
            }
        }

        // Handle stream ending (user clicks "Stop sharing")
        screenStream.getVideoTracks()[0].onended = () => {
            if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                stopRecording();
            }
        };

        // Set up camera if enabled
        if (includeCamera) {
            try {
                cameraStream = await navigator.mediaDevices.getUserMedia({ 
                    video: { 
                        width: { ideal: 640 },
                        height: { ideal: 480 },
                        facingMode: 'user'
                    },
                    audio: false
                });
            } catch (camErr) {
                console.log('Could not get camera:', camErr);
                recordingWithCamera = false;
            }
        }

        // Save settings for after countdown
        pendingRecordingSettings = {
            includeAudio,
            includeCamera: recordingWithCamera
        };

        // If camera is enabled, show camera feed immediately during countdown
        if (recordingWithCamera && cameraStream) {
            await showCameraRecordingUI();
        } else {
            // Close popup during countdown for non-camera flow
            if (typeof browser !== 'undefined' && browser.browserAction) {
                browser.browserAction.closePopup();
            }
        }

        // Tell background to start countdown (pass camera mode so it knows whether to close popup)
        if (typeof browser !== 'undefined' && browser.runtime) {
            browser.runtime.sendMessage({ 
                type: 'START_COUNTDOWN',
                withCamera: recordingWithCamera 
            });
        }

    } catch (err) {
        console.error('Error initiating recording:', err);
        if (err.name === 'NotAllowedError') {
            alert('Screen recording permission was denied. Please allow screen sharing to record.');
        } else {
            alert('Failed to start recording: ' + err.message);
        }
    }
}

// Called after countdown finishes
async function startActualRecording() {
    try {
        if (!screenStream) {
            console.error('No screen stream available');
            return;
        }

        // Determine best supported MIME type
        const mimeType = getSupportedMimeType();
        
        // Create MediaRecorder
        const options = { mimeType };
        mediaRecorder = new MediaRecorder(screenStream, options);
        recordedChunks = [];

        mediaRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                recordedChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = () => {
            handleRecordingStopped();
        };

        // Start recording
        mediaRecorder.start(1000);
        recordingStartTime = Date.now();
        recordingDuration = 0;
        
        // Start timer (for internal tracking)
        startTimer();

        // Notify background that recording started
        if (typeof browser !== 'undefined' && browser.runtime) {
            browser.runtime.sendMessage({ type: 'RECORDING_STARTED' });
        }

        // Handle UI based on camera mode
        if (recordingWithCamera && cameraStream) {
            // Camera UI is already shown during countdown, just ensure it's visible
            // (camera feed was displayed when countdown started)
        } else {
            // No camera: Keep popup closed, user can click icon to open and stop
            // Just prepare the recording state UI for when they do open it
            previewVideo.srcObject = screenStream;
            showState('recording');
        }

    } catch (err) {
        console.error('Error starting recording:', err);
    }
}

function getSupportedMimeType() {
    const types = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4'
    ];
    
    for (const type of types) {
        if (MediaRecorder.isTypeSupported(type)) {
            return type;
        }
    }
    
    return 'video/webm';
}

function togglePause() {
    if (!mediaRecorder) return;

    if (isPaused) {
        mediaRecorder.resume();
        isPaused = false;
        pauseBtn.classList.remove('paused');
        pauseBtn.querySelector('.material-icons-round').textContent = 'pause';
        pauseBtn.title = 'Pause';
        startTimer();
    } else {
        mediaRecorder.pause();
        isPaused = true;
        pauseBtn.classList.add('paused');
        pauseBtn.querySelector('.material-icons-round').textContent = 'play_arrow';
        pauseBtn.title = 'Resume';
        stopTimer();
    }
}

function stopRecording() {
    // Notify background that recording stopped (updates icon)
    if (typeof browser !== 'undefined' && browser.runtime) {
        browser.runtime.sendMessage({ type: 'RECORDING_STOPPED' });
    }

    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    }
    
    stopTimer();
    
    // Stop all tracks
    if (screenStream) {
        screenStream.getTracks().forEach(track => track.stop());
    }
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
    }
    
    // Clean up video elements
    cameraFullscreenVideo.srcObject = null;
}

function handleRecordingStopped() {
    // Create blob from recorded chunks
    const mimeType = mediaRecorder.mimeType || 'video/webm';
    recordedBlob = new Blob(recordedChunks, { type: mimeType });
    
    // Set up playback
    const videoUrl = URL.createObjectURL(recordedBlob);
    playbackVideo.src = videoUrl;
    
    // Update info
    finalDurationEl.textContent = formatTime(recordingDuration);
    fileSizeEl.textContent = formatFileSize(recordedBlob.size);
    
    // Reset popup to normal styles and restore original position
    if (typeof browser !== 'undefined' && browser.browserAction) {
        browser.browserAction.resizePopup(300, 400);
        browser.browserAction.setPopupStyles({ 
            borderRadius: '16px', 
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            overflow: 'hidden',
            padding: '0px',
            margin: '0px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
        });
        
        // Restore original position
        if (originalPopupPosition) {
            browser.browserAction.setPopupPosition(originalPopupPosition);
            originalPopupPosition = null;
        } else {
            // Default position
            browser.browserAction.setPopupPosition({ bottom: '20px', right: '20px' });
        }
    }
    
    // Switch to finished state
    showState('finished');
}

function downloadRecording() {
    if (!recordedBlob) return;
    
    const mimeType = recordedBlob.type;
    const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const filename = `snapfuse-${timestamp}.${extension}`;
    
    const url = URL.createObjectURL(recordedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function resetToIdle() {
    // Clean up
    recordedChunks = [];
    recordedBlob = null;
    mediaRecorder = null;
    screenStream = null;
    cameraStream = null;
    isPaused = false;
    recordingDuration = 0;
    pendingRecordingSettings = null;
    recordingWithCamera = false;
    
    // Reset UI
    previewVideo.srcObject = null;
    cameraFullscreenVideo.srcObject = null;
    playbackVideo.src = '';
    recordingTimeEl.textContent = '00:00';
    cameraRecordingTimeEl.textContent = '00:00';
    pauseBtn.classList.remove('paused');
    pauseBtn.querySelector('.material-icons-round').textContent = 'pause';
    
    // Switch to idle state
    showState('idle');
}

function showState(state) {
    idleState.classList.add('hidden');
    recordingState.classList.add('hidden');
    cameraRecordingState.classList.add('hidden');
    finishedState.classList.add('hidden');
    
    switch (state) {
        case 'idle':
            appContainer.classList.remove('hidden');
            idleState.classList.remove('hidden');
            break;
        case 'recording':
            appContainer.classList.remove('hidden');
            recordingState.classList.remove('hidden');
            break;
        case 'camera-recording':
            // Hide app container, show fullscreen camera
            appContainer.classList.add('hidden');
            cameraRecordingState.classList.remove('hidden');
            break;
        case 'finished':
            appContainer.classList.remove('hidden');
            finishedState.classList.remove('hidden');
            break;
    }
}

function startTimer() {
    stopTimer();
    
    const updateTimer = () => {
        if (!isPaused && recordingStartTime) {
            const elapsed = Date.now() - recordingStartTime;
            recordingDuration = Math.floor(elapsed / 1000);
            const timeStr = formatTime(recordingDuration);
            recordingTimeEl.textContent = timeStr;
            cameraRecordingTimeEl.textContent = timeStr;
        }
    };
    
    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// Make popup draggable
function initDraggable() {
    if (typeof browser === 'undefined' || !browser.browserAction) return;

    let isDragging = false;
    let dragState = null;

    const startDrag = async (e) => {
        // Don't drag if clicking on buttons or interactive elements
        if (e.target.closest('button, input, label, video')) return;

        isDragging = true;
        document.body.style.cursor = 'grabbing';

        try {
            const currentPosition = await browser.browserAction.getPopupPosition();
            const startLeft = parseInt(currentPosition.left) || 0;
            const startTop = parseInt(currentPosition.top) || 0;

            dragState = {
                startScreenX: e.screenX,
                startScreenY: e.screenY,
                startLeft: startLeft,
                startTop: startTop,
            };
            
            e.preventDefault();
        } catch (err) {
            isDragging = false;
            document.body.style.cursor = '';
        }
    };

    // Make entire document draggable
    document.body.addEventListener('mousedown', startDrag);

    document.addEventListener('mousemove', (e) => {
        if (!isDragging || !dragState) return;

        const deltaX = e.screenX - dragState.startScreenX;
        const deltaY = e.screenY - dragState.startScreenY;

        const newLeft = Math.max(0, dragState.startLeft + deltaX);
        const newTop = Math.max(0, dragState.startTop + deltaY);

        try {
            browser.browserAction.setPopupPosition({
                left: `${newLeft}px`,
                top: `${newTop}px`
            });
        } catch (e) {
            // Ignore errors during drag
        }
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            dragState = null;
            document.body.style.cursor = '';
        }
    });
}

// Initialize on load
init();
