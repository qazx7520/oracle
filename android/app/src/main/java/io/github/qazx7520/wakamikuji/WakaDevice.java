package io.github.qazx7520.wakamikuji;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "WakaDevice")
public class WakaDevice extends Plugin {
    private static final int MAX_BASE64_LENGTH = 16_000_000;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String mimeType = call.getString("mimeType", "");
        String data = call.getString("data", "");
        boolean validType = ("image/webp".equals(mimeType) && name.endsWith(".webp"))
            || ("application/json".equals(mimeType) && name.endsWith(".json"));
        if (!name.matches("[A-Za-z0-9_.-]{1,80}") || !validType || data.isEmpty() || data.length() > MAX_BASE64_LENGTH) {
            call.reject("Invalid file");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.setType(mimeType);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "afterSave");
        } catch (android.content.ActivityNotFoundException ex) {
            call.reject("No document picker available");
        }
    }

    @ActivityCallback
    private void afterSave(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || destination == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        if (!"content".equals(destination.getScheme())) {
            call.reject("Invalid document location");
            return;
        }
        getBridge().execute(() -> writeDocument(call, destination));
    }

    private void writeDocument(PluginCall call, Uri destination) {
        try (OutputStream output = getContext().getContentResolver().openOutputStream(destination, "wt")) {
            if (output == null) throw new IOException("Document not writable");
            output.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException | SecurityException ex) {
            call.reject("Could not save document");
            return;
        }
        call.resolve(new JSObject().put("saved", true));
    }
}
