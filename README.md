# Snapbooth

## Android

Use JDK 21, Android SDK platform 36 and the Gradle wrapper in `android`.
Set `JAVA_HOME` and `ANDROID_HOME` and run `npm ci` then `npm run android:debug`
on Linux. For Android Studio, run `npm run android:sync` and open `android/`.
The debug APK is `android/app/build/outputs/apk/debug/app-debug.apk`.
It bundles the local `dist` folder, including the background model. It does
not connect to the Wi-Fi preview server. Browser and app drafts are separate.
The version is in package.json and shows at the bottom of the page. Before you
share a new APK, run `npm version 1.2.0 --no-git-tag-version` with a higher
number. Android does not install a lower version over a higher one.

The app saves PNG and GIF files to Pictures/Snapbooth, videos to
Movies/Snapbooth and PDF files to Download/Snapbooth. Android 9 and older ask you to select a folder.
The Back button closes one screen at a time. On the main screen, it moves the
app to the background. Android can still close background apps, so save a draft
if you want to continue later.
The camera works offline after you allow camera access. Test on an emulator
with `-gpu host`, open the app, then run `node tests/android.mjs`. Software
rendering crashed emulator 36.4.9 during live video.
Rebuild after changing web code. Keep the same signing key for updates.

## Browser

Run `npm ci` and `npm run dev`. Open the local URL and allow camera
access, or select multiple photos at once. The first replaces the selected
slot. The rest fill empty slots in order. Use HTTPS outside localhost.

Tap the expand icon beside the timer to enter full screen. Rotate your
phone sideways for a larger preview. The camera keeps the 4:3 crop.
Use the same button or Escape to return. Closing the camera or completing
the strip also exits full screen. Browsers without native full screen
use the available window.
Choose three or four slots. Select a thumbnail to replace it. Select
Customize to change the filter and frame, then download the PNG.
Back to photos keeps the styling. Undo and Redo cover recent photo and
design changes (up to 20 steps, fewer for large photos). Reset or reload
clears the working session and history.

Save draft stores your project in this browser at the current site address.
It includes original photos, any hidden fourth slot, crops, backgrounds
and styling. Anyone using this browser profile can open it. To resume,
open the same address, select Drafts, and open one. You can keep many
drafts. Save draft changes the open draft, and Save as new makes a copy.
Each draft can be renamed or deleted. Reset clears the open session but
does not delete drafts. Clearing site data removes all drafts.

Drag thumbnails or use the arrows to reorder. Photo adjustments apply
to the selected photo. Customize shows sample templates using your first
two photos. There are 26 templates in four groups. You can change:

- the title, subtitle and colors of a template
- the layout, photo corners and filter
- the caption, its font and its colors
- up to 20 shapes, emoji or your own pictures: drag them on the picture, then set size and rotation

PNG saves the full composition. GIF cycles through individual photos
with your template, caption, stickers and filter at 850 ms per frame.

The Android app also saves the open session automatically. If Android closes
the app, select Continue at the next start. Reset removes this copy. The
website does not do this, because other people can use the same browser.

Turn on Video clip at the camera to record the last 3 seconds before each
photo. Customize then shows Download video and Share video. The clips play
together in the strip, with your crops, colors and background, and stop on
the finished photos. The video is an MP4 without sound. It needs a browser
with WebCodecs. Clips stay on your device and are saved in drafts.

Select Share via WhatsApp to open the device share menu with the finished
PNG. Choose WhatsApp and a recipient, then confirm in WhatsApp. This needs
a secure browser context and file sharing support. If WhatsApp is missing,
download the PNG and attach it to a chat. No public photo link is created.

In Customize, open Print layout. Choose 4R (4 × 6 inches), 5R (5 × 7
inches), or A4. Preview one, two, or four copies with optional cut marks.
Download the PDF and print at actual size on matching paper. Snapbooth
selects the page orientation and reserves 8 mm margins around the photos.

Run `npm test`, `npm run build`, then `npm run preview` to check the build.
For GitHub Pages, use the Pages static site workflow with `npm ci` and
`npm run build` before upload. Set the artifact path to `dist`.
No hosting or repository credentials are required for local use.

Use Take all to fill the remaining empty slots with a 3, 5 or 10 second timer
per photo. Cancel keeps completed shots. Select a photo to drag, zoom,
or change its background. For low-light selfies, switch Flash on in the
front camera preview. It shows a white screen for about half a second
before each shot. It does not change device brightness or use the rear LED.
Select Original to restore the background.
Changes apply after capture. AI can miss hair, small faces, or dark clothing.

The optional local model comes from [MediaPipe Selfie Segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite).
The build copies the local vision runtime into `public/vision`.
Background images: Unsplash [beach](https://images.unsplash.com/photo-1507525428034-b723cf961d3e),
[lake](https://images.unsplash.com/photo-1470770841072-f978cf4d019e),
[flowers](https://images.unsplash.com/photo-1490750967868-88aa4486c946).
