package com.attendx.app;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private Uri cameraUri;
    private byte[] pendingWorkbook;
    private static final int PICK = 10, SAVE = 11;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setDatabaseEnabled(true);
        web.addJavascriptInterface(new FileActions(), "AttendXFiles");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = params.getAcceptTypes();
                String type = types != null && types.length == 1 && !types[0].isEmpty() ? types[0] : "*/*";
                pick.setType(type);
                Intent launch = Intent.createChooser(pick, "Choose a file");
                if (type.startsWith("image/") || params.isCaptureEnabled()) {
                    try {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Images.Media.DISPLAY_NAME, "AttendX-" + System.currentTimeMillis() + ".jpg");
                        values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                        if (cameraUri != null) {
                            Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                            camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            launch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
                        }
                    } catch (Exception ignored) { cameraUri = null; }
                }
                try { startActivityForResult(launch, PICK); }
                catch (Exception e) { chooser.onReceiveValue(null); chooser = null; }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    public class FileActions {
        @JavascriptInterface public void setReminders(String json) {
            ReminderScheduler.update(getApplicationContext(), json);
        }
        @JavascriptInterface public void requestNotifications() {
            runOnUiThread(() -> {
                if (android.os.Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 42);
                } else toast("Notifications are enabled.");
            });
        }
        @JavascriptInterface public void scanTimetable(String encoded, String mime, String requestId) {
            java.io.File temp = null;
            try {
                temp = java.io.File.createTempFile("timetable-", "image/png".equals(mime) ? ".png" : "image/webp".equals(mime) ? ".webp" : "image/heic".equals(mime) ? ".heic" : ".jpg", getCacheDir());
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(temp)) {
                    out.write(Base64.decode(encoded, Base64.DEFAULT));
                }
                com.google.mlkit.vision.common.InputImage image =
                    com.google.mlkit.vision.common.InputImage.fromFilePath(MainActivity.this, Uri.fromFile(temp));
                com.google.mlkit.vision.text.TextRecognizer reader =
                    com.google.mlkit.vision.text.TextRecognition.getClient(
                        com.google.mlkit.vision.text.latin.TextRecognizerOptions.DEFAULT_OPTIONS);
                final java.io.File imageFile = temp;
                reader.process(image).addOnSuccessListener(result -> {
                    StringBuilder tsv = new StringBuilder("level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n");
                    for (com.google.mlkit.vision.text.Text.TextBlock block : result.getTextBlocks()) {
                        for (com.google.mlkit.vision.text.Text.Line line : block.getLines()) {
                            for (com.google.mlkit.vision.text.Text.Element word : line.getElements()) {
                                android.graphics.Rect box = word.getBoundingBox();
                                if (box == null) continue;
                                tsv.append("5\t1\t1\t1\t1\t1\t").append(box.left).append('\t')
                                    .append(box.top).append('\t').append(box.width()).append('\t')
                                    .append(box.height()).append("\t90\t")
                                    .append(word.getText().replace('\t', ' ').replace('\n', ' ')).append('\n');
                            }
                        }
                    }
                    sendScanResult(requestId, tsv.toString(), result.getText(), null);
                }).addOnFailureListener(error -> sendScanResult(requestId, null, null, "Image reader could not process this image."))
                  .addOnCompleteListener(task -> { reader.close(); imageFile.delete(); });
            } catch (Exception e) {
                if (temp != null) temp.delete();
                sendScanResult(requestId, null, null, "Could not open the timetable image.");
            }
        }
        @JavascriptInterface public String ocrAsset(String name) {
            if (!name.equals("worker-bundle.js") && !name.equals("eng.traineddata.gz")) return "";
            try (java.io.InputStream in = getAssets().open("ocr/" + name);
                 java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192]; int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void saveExcel(String name, String encoded) {
            try {
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                runOnUiThread(() -> {
                    pendingWorkbook = bytes;
                    Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                    save.setType(name.endsWith(".json") ? "application/json" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                    save.putExtra(Intent.EXTRA_TITLE, name);
                    try { startActivityForResult(save, SAVE); }
                    catch (Exception e) { pendingWorkbook = null; toast("Could not open file picker"); }
                });
            } catch (Exception ignored) {}
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 42) toast(results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED
            ? "Notifications enabled." : "Notifications are disabled.");
    }

    private void sendScanResult(String id, String tsv, String text, String error) {
        String js = "window.attendxOcrResult && window.attendxOcrResult(" +
            org.json.JSONObject.quote(id) + "," + org.json.JSONObject.quote(tsv == null ? "" : tsv) + "," +
            org.json.JSONObject.quote(text == null ? "" : text) + "," +
            (error == null ? "null" : org.json.JSONObject.quote(error)) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    private void toast(String message) { Toast.makeText(this, message, Toast.LENGTH_SHORT).show(); }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK && chooser != null) {
            Uri chosen = result == RESULT_OK ? (data != null && data.getData() != null ? data.getData() : cameraUri) : null;
            chooser.onReceiveValue(chosen != null ? new Uri[]{chosen} : null);
            chooser = null;
            if (cameraUri != null && !cameraUri.equals(chosen)) {
                try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) {}
            }
            cameraUri = null;
        }
        if (request == SAVE) {
            if (result == RESULT_OK && data != null && data.getData() != null && pendingWorkbook != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out == null) throw new Exception();
                    out.write(pendingWorkbook);
                    toast("File saved");
                } catch (Exception e) { toast("Could not save Excel file"); }
            }
            pendingWorkbook = null;
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){const d=document.querySelector('#dialog');if(d&&d.open){d.close();return true}if(typeof page!=='undefined'&&page!=='dashboard'&&page!=='login'){page='dashboard';render();return true}return false})()", value -> {
            if (!"true".equals(value)) MainActivity.super.onBackPressed();
        });
    }
}
