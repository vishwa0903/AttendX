# AttendX

A mobile-friendly personal attendance tracker with an emerald panda logo, projects, subjects, academic calendar, timetable image and Excel export.

## Web app

Serve this directory with a static web server. For iPhone use, host it over HTTPS, open it in Safari, then choose Share → Add to Home Screen.

The web app stores data on the device. Email entry identifies a local profile and does not verify Google identity. Cloud synchronization is not configured.

## Android

AttendX.apk is a debug/test build. Android may ask for permission to install it. The Android Studio project is in android/. Build with JDK 17 and Android SDK 35 using Gradle 8.9 and the assembleDebug task.
