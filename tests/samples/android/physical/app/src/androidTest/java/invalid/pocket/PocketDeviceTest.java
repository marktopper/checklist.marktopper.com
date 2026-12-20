package invalid.pocket;

import android.accessibilityservice.AccessibilityService;
import android.app.Activity;
import android.app.Instrumentation;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.widget.LinearLayout;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry;
import androidx.test.runner.lifecycle.Stage;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class PocketDeviceTest {
    private final Instrumentation runner = InstrumentationRegistry.getInstrumentation();
    private final String app = runner.getTargetContext().getPackageName();
    private final ComponentName component = new ComponentName(app, Pocket.class.getName());
    private Pocket original;

    private <T> T onMain(Supplier<T> read) {
        AtomicReference<T> value = new AtomicReference<>();
        runner.runOnMainSync(() -> value.set(read.get()));
        return value.get();
    }

    private void await(String description, Supplier<Boolean> condition) {
        long end = SystemClock.elapsedRealtime() + 15000;
        while (SystemClock.elapsedRealtime() < end) {
            if (onMain(condition)) return;
            SystemClock.sleep(100);
        }
        fail("No observation for " + description);
    }

    private Pocket foreground() {
        for (Activity a : ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED)) {
            if (a instanceof Pocket && a.hasWindowFocus()) return (Pocket)a;
        }
        return null;
    }

    @Before public void launch() {
        assertTrue(app.equals("invalid.pocket.checklist.broken") || app.equals("invalid.pocket.checklist.repaired"));
        Intent start = Intent.makeMainActivity(component).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        original = (Pocket) runner.startActivitySync(start);
        await("initial layout", () -> foreground() == original && original.list.getHeight() > 0);
        runner.runOnMainSync(() -> {
            ((LinearLayout)original.list.getChildAt(0)).getChildAt(4).performClick();
            original.draft.setText("Shopping");
            original.draft.clearFocus();
        });
        assertEquals("Note-3", onMain(() -> original.selected.getText().toString()));
        assertEquals("Shopping", onMain(() -> original.draft.getText().toString()));
    }

    @After public void close() {
        runner.runOnMainSync(() -> {
            Pocket current = foreground();
            if (current != null) current.finish();
            else if (original != null && !original.isDestroyed()) original.finish();
        });
        runner.waitForIdleSync();
    }

    @Test public void draftSurvivesHome() throws IOException {
        assertTrue("Home action unavailable", runner.getUiAutomation()
            .performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME));
        await("stopped by Home", () -> original.stops > 0 && !original.resumed);
        // Reopen this sample's existing launcher task from outside the background app.
        String launch = "am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "
            + "-f 0x10200000 -n " + component.flattenToString();
        try (ParcelFileDescriptor.AutoCloseInputStream input = new ParcelFileDescriptor.AutoCloseInputStream(
                runner.getUiAutomation().executeShellCommand(launch))) {
            byte[] buffer = new byte[512];
            while (input.read(buffer) != -1) { /* wait for Activity Manager */ }
        }
        await("same instance resumed", () -> foreground() == original && original.resumed);
        assertEquals("draft after Home", "Shopping", onMain(() -> original.draft.getText().toString()));
    }

    @Test public void stateSurvivesRotation() {
        int initial = onMain(() -> original.getResources().getConfiguration().orientation);
        boolean portrait = initial == Configuration.ORIENTATION_PORTRAIT;
        int target = portrait ? Configuration.ORIENTATION_LANDSCAPE : Configuration.ORIENTATION_PORTRAIT;
        runner.runOnMainSync(() -> original.list.scrollTo(0, 240));
        runner.waitForIdleSync();
        assertEquals(240, (int)onMain(() -> original.list.getScrollY()));
        runner.runOnMainSync(() -> original.setRequestedOrientation(portrait
            ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
        await("new instance after orientation change", () -> {
            Pocket current = foreground();
            return current != null && current != original && current.recreations > original.recreations
                && current.getResources().getConfiguration().orientation == target && current.list.getHeight() > 0;
        });
        runner.waitForIdleSync();
        String failure = onMain(() -> {
            Pocket current = foreground();
            if (current == null || current == original || current.recreations <= original.recreations ||
                    current.getResources().getConfiguration().orientation != target) {
                return "No stable foreground after rotation";
            }
            String draft = current.draft.getText().toString();
            String selection = current.selected.getText().toString();
            int offset = current.list.getScrollY();
            int delta = Math.abs(240 - offset);
            String observed = "selection=" + selection + ", draft=" + draft + ", offset=" + offset + ", delta=" + delta;
            android.util.Log.i("PocketTest", observed);
            return "Note-3".equals(selection) && "Shopping".equals(draft) && delta <= 2 ? null : observed;
        });
        if (failure != null) fail(failure);
    }
}
