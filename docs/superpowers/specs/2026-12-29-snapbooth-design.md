# Snapbooth V1

Build an English photo booth for personal use on phones and computers.
Follow Mon Booth’s layout and visual style with Snapbooth branding.
Use React, TypeScript, Vite, Tailwind CSS, and the Canvas API.
Target GitHub Pages for static hosting.

## Workflow

1. Capture. Start the camera on request and show a live preview. Show a
   countdown before each shot. Let users upload images, review shots,
   and replace individual photos. If the camera fails, explain the problem
   and keep the upload option available.
2. Customize. Select a strip layout, frame, and filter. Update the preview
   after each change. Keep the originals so users can undo edits.
3. Export. Show the finished strip. Enable download when all slots are full.
   Render the same composition as an HD PNG. If export fails, keep the
   session active and offer a retry.

## Data and privacy

Keep source photos and edit choices in memory. Use one drawing routine for
preview and export. Stop the camera when leaving capture. Clear photos on
reset or reload. Never send photos to a server.

V1 excludes accounts, a backend, a database, payments, and remote sessions.

## Proposed defaults

- Three-second countdown.
- Three or four photos in a vertical strip.
- Original, monochrome, and warm filters. White and black frames.
- Export at 1200 pixels wide. Height follows the selected layout.

## Acceptance checks

Test on desktop and mobile. Complete a camera session and an upload-only
session with camera access denied. Retake one shot and verify that other
shots remain unchanged. Compare both downloaded layouts with their previews.
Check export dimensions, camera release, reset, and network traffic for
photo privacy.
