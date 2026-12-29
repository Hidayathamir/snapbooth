package com.snapbooth.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Saves and shares exports, because a WebView has no downloads or share menu. */
@CapacitorPlugin(name = "Files")
public class FilesPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String name = safeName(call);
        String type = call.getString("type");
        if (name == null || type == null || call.getString("data") == null) {
            call.reject("Missing file");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Older versions need a storage permission for shared folders. Let the user pick a place instead.
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type)
                .putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(call, intent, "documentCreated");
            return;
        }
        boolean image = type.startsWith("image/");
        boolean video = type.startsWith("video/");
        String folder =
            (image ? Environment.DIRECTORY_PICTURES : video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS) +
            "/Snapbooth";
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, type);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = null;
        try {
            uri = resolver.insert(
                image
                    ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    : video
                        ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                values
            );
            write(call, uri);
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
            saved(call, folder);
        } catch (Exception e) {
            if (uri != null) resolver.delete(uri, null, null);
            call.reject("Could not save the file", e);
        }
    }

    @ActivityCallback
    private void documentCreated(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null) {
            saved(call, "");
            return;
        }
        try {
            write(call, data.getData());
            saved(call, "the selected folder");
        } catch (Exception e) {
            call.reject("Could not save the file", e);
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        String name = safeName(call);
        String type = call.getString("type");
        if (name == null || type == null || call.getString("data") == null) {
            call.reject("Missing file");
            return;
        }
        try {
            File folder = new File(getContext().getCacheDir(), "shared");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No cache folder");
            // Keep recent files, because the receiving app can still be reading them.
            File[] old = folder.listFiles();
            long limit = System.currentTimeMillis() - 60 * 60 * 1000;
            if (old != null) for (File file : old) if (file.lastModified() < limit) file.delete();
            File file = new File(folder, name);
            try (OutputStream out = new FileOutputStream(file)) {
                out.write(bytes(call));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType(type)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(android.content.ClipData.newRawUri(name, uri));
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not share the file", e);
        }
    }

    private static String safeName(PluginCall call) {
        String name = call.getString("name");
        return name != null && name.matches("[A-Za-z0-9][A-Za-z0-9._-]*") ? name : null;
    }

    private static byte[] bytes(PluginCall call) {
        return Base64.decode(call.getString("data"), Base64.DEFAULT);
    }

    private void write(PluginCall call, Uri uri) throws IOException {
        if (uri == null) throw new IOException("No destination");
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("No output stream");
            out.write(bytes(call));
        }
    }

    private static void saved(PluginCall call, String folder) {
        JSObject result = new JSObject();
        result.put("folder", folder);
        call.resolve(result);
    }
}
