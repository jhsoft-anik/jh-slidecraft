package com.jhsoft.slidecraft;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * In-app updater: downloads the release APK into the app cache and hands it
 * to the system installer through the FileProvider.
 *
 * Flow: download({ url }) → progress events → install({ path }).
 * Android 8+ requires REQUEST_INSTALL_PACKAGES; when the user has not granted
 * it yet, install() opens the per-app "install unknown apps" toggle and
 * returns { needsPermission: true } so the UI can ask them to retry.
 */
@CapacitorPlugin(name = "ApkUpdate")
public class ApkUpdatePlugin extends Plugin {

    private static final String APK_NAME = "jh-slidecraft-update.apk";
    private static final String MIME = "application/vnd.android.package-archive";
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;

    private volatile boolean cancelled = false;

    private File apkFile() {
        return new File(getContext().getCacheDir(), APK_NAME);
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("invalid_url", "An https release URL is required.");
            return;
        }
        cancelled = false;
        final File target = apkFile();

        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                connection.setReadTimeout(READ_TIMEOUT_MS);
                connection.setInstanceFollowRedirects(true);
                connection.connect();

                int code = connection.getResponseCode();
                // GitHub release assets redirect (302) — HttpURLConnection
                // only follows same-protocol hops automatically, so handle
                // the cross-protocol case explicitly.
                if (code == 302 || code == 301) {
                    String location = connection.getHeaderField("Location");
                    if (location != null && location.startsWith("https://")) {
                        connection.disconnect();
                        connection = (HttpURLConnection) new URL(location).openConnection();
                        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                        connection.setReadTimeout(READ_TIMEOUT_MS);
                        connection.connect();
                        code = connection.getResponseCode();
                    }
                }
                if (code != 200) {
                    call.reject("http_" + code, "Download failed with HTTP " + code + ".");
                    return;
                }

                long total = connection.getContentLength();
                File parent = target.getParentFile();
                if (parent != null && !parent.exists()) parent.mkdirs();
                if (target.exists() && !target.delete()) {
                    call.reject("io", "Could not replace the previous download.");
                    return;
                }

                long received = 0;
                int lastPercent = -1;
                try (InputStream in = connection.getInputStream();
                     FileOutputStream out = new FileOutputStream(target)) {
                    byte[] buffer = new byte[64 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        if (cancelled) {
                            out.close();
                            //noinspection ResultOfMethodCallIgnored
                            target.delete();
                            call.reject("cancelled", "Download cancelled.");
                            return;
                        }
                        out.write(buffer, 0, read);
                        received += read;
                        if (total > 0) {
                            int percent = (int) (received * 100 / total);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                JSObject data = new JSObject();
                                data.put("percent", percent);
                                data.put("received", received);
                                data.put("total", total);
                                notifyListeners("downloadProgress", data);
                            }
                        }
                    }
                }

                // A release APK is a zip: reject HTML error pages etc.
                if (received < 100_000 || !isZip(target)) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                    call.reject("bad_file", "The downloaded file is not a valid APK.");
                    return;
                }

                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                result.put("size", received);
                call.resolve(result);
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                target.delete();
                call.reject("download_failed", e.getMessage() == null ? "Download failed." : e.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        }, "apk-download").start();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        String path = call.getString("path");
        File file = path != null ? new File(path) : apkFile();
        if (!file.exists() || !isZip(file)) {
            call.reject("missing", "No downloaded update found.");
            return;
        }

        // Android 8+: the per-app "install unknown apps" grant is required.
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O
                && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
            );
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            // Application context: NEW_TASK is required to start activities.
            getContext().startActivity(settings);
            JSObject result = new JSObject();
            result.put("needsPermission", true);
            call.resolve(result);
            return;
        }

        try {
            Uri uri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    file
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, MIME);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject result = new JSObject();
            result.put("needsPermission", false);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("install_failed", e.getMessage() == null ? "Could not start the installer." : e.getMessage());
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        File file = apkFile();
        if (file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
        call.resolve();
    }

    private static boolean isZip(File file) {
        try (java.io.RandomAccessFile raf = new java.io.RandomAccessFile(file, "r")) {
            byte[] magic = new byte[2];
            if (raf.read(magic) != 2) return false;
            return magic[0] == 'P' && magic[1] == 'K';
        } catch (Exception e) {
            return false;
        }
    }
}
