// Background service worker for Snapfuse
// Manages recording state, badge updates, and icon state

let isRecording = false;
let countdownInterval = null;

// Listen for messages from popup
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
        case 'START_COUNTDOWN':
            startCountdown(message.withCamera);
            break;
        case 'RECORDING_STARTED':
            setRecordingState(true);
            break;
        case 'RECORDING_STOPPED':
            setRecordingState(false);
            break;
        case 'GET_STATE':
            // Return recording state to popup
            sendResponse({ isRecording });
            return true; // Keep channel open for async response
    }
});

function startCountdown(withCamera) {
    let count = 3;
    
    // Only close popup if not showing camera feed
    if (!withCamera) {
        browser.browserAction.closePopup();
    }
    
    // Set initial countdown badge
    browser.browserAction.setPopupBadgeText(count.toString());
    browser.browserAction.setPopupBadgeBackgroundColor('#f59e0b'); // Warning yellow
    
    // Send initial countdown to popup (for camera overlay)
    if (withCamera) {
        browser.runtime.sendMessage({ type: 'COUNTDOWN_UPDATE', count });
    }
    
    countdownInterval = setInterval(() => {
        count--;
        
        if (count > 0) {
            browser.browserAction.setPopupBadgeText(count.toString());
            // Send countdown update to popup (for camera overlay)
            if (withCamera) {
                browser.runtime.sendMessage({ type: 'COUNTDOWN_UPDATE', count });
            }
        } else {
            // Countdown finished
            clearInterval(countdownInterval);
            countdownInterval = null;
            
            // Clear badge and notify popup to start actual recording
            browser.browserAction.setPopupBadgeText('');
            browser.runtime.sendMessage({ type: 'COUNTDOWN_FINISHED' });
        }
    }, 1000);
}

function setRecordingState(recording) {
    isRecording = recording;
    
    if (recording) {
        // Change icon to stop icon
        browser.browserAction.setPopupIcon('icon-stop.svg');
        // Popup stays open showing recording preview
    } else {
        // Reset to default icon
        browser.browserAction.setPopupIcon('icon.svg');
        // Clear any badge
        browser.browserAction.setPopupBadgeText('');
    }
}
