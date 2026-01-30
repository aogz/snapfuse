# Snapfuse

A Loom-style screen recording extension for [Webfuse](https://www.webfuse.com). Record your screen with camera overlay, preview instantly, and download — all from a sleek floating popup.


https://github.com/user-attachments/assets/791d2cfe-6aa8-449c-8be3-f53c4c463a5a


## Features

- **One-click recording** — Start capturing your screen instantly
- **Camera overlay** — Add a circular or rounded webcam bubble to your recordings
- **Audio capture** — Record system audio and/or microphone input
- **Live preview** — See what you're recording in real-time
- **Pause & resume** — Take breaks during longer recordings
- **3-second countdown** — Get ready before recording starts
- **Draggable popup** — Position the widget anywhere on screen
- **Instant download** — Save recordings as WebM or MP4

## Installation

1. Upload this extension to your Webfuse Space
2. The Snapfuse popup will be available to all users in that Space

## Usage

1. Click the Snapfuse icon to open the popup
2. Configure your recording:
   - **Camera overlay** — Toggle webcam feed on/off
   - **Shape** — Circle or rounded rectangle
   - **Position** — Place camera bubble in any corner
   - **Audio** — Include system/microphone audio
3. Click the red record button
4. Select the screen, window, or tab to capture
5. After the countdown, recording begins
6. Click stop when finished
7. Preview and download your recording

## File Structure

```
snapfuse/
├── manifest.json    # Webfuse extension manifest (v3)
├── index.html       # Popup UI
├── app.js           # Main application logic
├── background.js    # Service worker for state management
├── style.css        # Styles
├── icon.svg         # Default extension icon
└── icon-stop.svg    # Recording state icon
```

## Webfuse APIs Used

- `browser.browserAction.openPopup()` / `closePopup()` — Control popup visibility
- `browser.browserAction.detachPopup()` — Detach popup from toolbar
- `browser.browserAction.resizePopup()` — Dynamic popup sizing
- `browser.browserAction.setPopupStyles()` — Custom popup styling (transparency, shadows)
- `browser.browserAction.setPopupPosition()` — Position popup on screen
- `browser.browserAction.getPopupPosition()` — Get current position for dragging
- `browser.browserAction.setPopupIcon()` — Switch icons based on recording state
- `browser.browserAction.setPopupBadgeText()` — Show countdown badge
- `browser.runtime.sendMessage()` / `onMessage` — Communication between popup and background

## Output Formats

Recordings are saved in the best supported format:
- **WebM** (VP9/VP8 + Opus) — Default
- **MP4** — Fallback

## License

MIT
