package invalid.pocket;

import android.content.Intent;
import android.content.res.Configuration;
import android.view.View;
import android.widget.LinearLayout;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;

import static org.junit.Assert.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, manifest = Config.NONE)
public class PocketTest {
    public static class Sample extends Pocket {
        @Override boolean broken() { return getIntent().getBooleanExtra("broken", false); }

        void layoutList() {
            Configuration config = getResources().getConfiguration();
            int exact = View.MeasureSpec.EXACTLY;
            list.measure(View.MeasureSpec.makeMeasureSpec(config.screenWidthDp, exact),
                         View.MeasureSpec.makeMeasureSpec(config.screenHeightDp, exact));
            list.layout(0, 0, list.getMeasuredWidth(), list.getMeasuredHeight());
        }
    }

    private Intent intent(boolean broken) {
        return new Intent(RuntimeEnvironment.getApplication(), Sample.class).putExtra("broken", broken);
    }

    @Test @Config(qualifiers = "sw360dp-w360dp-h800dp-port-mdpi")
    public void phoneResume() {
        for (boolean broken : new boolean[]{true, false}) {
            try (var controller = Robolectric.buildActivity(Sample.class, intent(broken)).setup()) {
                Pocket phone = controller.get();
                assertEquals(360, phone.getResources().getConfiguration().screenWidthDp);
                phone.draft.setText("Shopping");
                controller.pause().stop();
                boolean backgrounded = phone.stopped && !phone.resumed;
                controller.restart().start().resume();
                String task = phone.draft.getText().toString();
                assertTrue(backgrounded && phone.resumed);
                assertTrue(phone.status.getText().toString().contains("stops 1"));
                assertEquals(broken ? "Empty" : "Shopping", task);
                System.out.printf("%nPOCKET phone %b %b %b %s%n", broken, backgrounded, phone.resumed, task);
            }
        }
    }

    @Test public void brokenTablet() { rotate(true); }
    @Test public void repairedTablet() { rotate(false); }

    private void rotate(boolean broken) {
        RuntimeEnvironment.setQualifiers("sw800dp-w800dp-h1200dp-port-mdpi");
        try (var controller = Robolectric.buildActivity(Sample.class, intent(broken)).setup()) {
            Sample before = controller.get();
            before.layoutList();
            assertTrue(before.status.getText().toString().contains("recreated 0"));
            ((LinearLayout)before.list.getChildAt(0)).getChildAt(4).performClick();
            before.draft.setText("Shopping");
            before.list.scrollTo(0, 240);
            int scroll = before.list.getScrollY();
            assertEquals(240, scroll);
            assertEquals("Note-3", before.selected.getText().toString());
            assertEquals(800, before.list.getWidth());
            assertEquals(1200, before.list.getHeight());
            RuntimeEnvironment.setQualifiers("sw800dp-w1200dp-h800dp-land-mdpi");
            controller.recreate();
            Sample after = controller.get();
            assertNotSame(before, after);
            after.layoutList();
            assertTrue(after.status.getText().toString().contains("recreated 1"));
            assertEquals(Configuration.ORIENTATION_LANDSCAPE, after.getResources().getConfiguration().orientation);
            String selection = after.selected.getText().toString();
            String draft = after.draft.getText().toString();
            int delta = Math.abs(after.list.getScrollY() - scroll);
            assertEquals(1200, after.list.getWidth());
            assertEquals(800, after.list.getHeight());
            assertEquals(broken ? "Inbox" : "Note-3", selection);
            assertEquals(broken ? "Empty" : "Shopping", draft);
            assertEquals(broken ? 240 : 0, delta);
            System.out.printf("%nPOCKET tablet %b %d %d %s %s %d%n", broken,
                after.list.getWidth(), after.list.getHeight(), selection, draft, delta);
        }
    }
}
