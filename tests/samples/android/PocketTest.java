package invalid.pocket;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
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
    public static class Pocket extends Activity {
        EditText draft;
        TextView selected;
        ScrollView list;
        boolean stopped, resumed;
        int anchor;

        boolean broken() { return getIntent().getBooleanExtra("broken", false); }

        @Override protected void onCreate(Bundle state) {
            super.onCreate(state);
            LinearLayout notes = new LinearLayout(this);
            notes.setOrientation(LinearLayout.VERTICAL);
            selected = new TextView(this);
            draft = new EditText(this);
            notes.addView(selected);
            notes.addView(draft);
            for (int i = 1; i <= 50; i++) {
                TextView note = new TextView(this);
                note.setText("Note-" + i);
                note.setOnClickListener(v -> selected.setText(note.getText()));
                notes.addView(note, -1, 100);
            }
            list = new ScrollView(this);
            list.addView(notes);
            setContentView(list);
            selected.setText(state == null ? "Inbox" : state.getString("note", "Inbox"));
            draft.setText(state == null ? "Empty" : state.getString("draft", "Empty"));
            anchor = state == null ? 0 : state.getInt("anchor");
            list.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob) -> {
                if (anchor > 0) {
                    list.scrollTo(0, anchor);
                    anchor = 0;
                }
            });
        }

        @Override protected void onSaveInstanceState(Bundle state) {
            super.onSaveInstanceState(state);
            if (broken()) return;
            state.putString("note", selected.getText().toString());
            state.putString("draft", draft.getText().toString());
            state.putInt("anchor", list.getScrollY());
        }

        @Override protected void onStop() {
            super.onStop();
            stopped = true;
            resumed = false;
            if (broken()) draft.setText("Empty");
        }

        @Override protected void onResume() {
            super.onResume();
            resumed = true;
        }

        void layoutList() {
            Configuration config = getResources().getConfiguration();
            int exact = View.MeasureSpec.EXACTLY;
            list.measure(View.MeasureSpec.makeMeasureSpec(config.screenWidthDp, exact),
                         View.MeasureSpec.makeMeasureSpec(config.screenHeightDp, exact));
            list.layout(0, 0, list.getMeasuredWidth(), list.getMeasuredHeight());
        }
    }

    private Intent intent(boolean broken) {
        return new Intent(RuntimeEnvironment.getApplication(), Pocket.class).putExtra("broken", broken);
    }

    @Test @Config(qualifiers = "sw360dp-w360dp-h800dp-port-mdpi")
    public void phoneResume() {
        for (boolean broken : new boolean[]{true, false}) {
            try (var controller = Robolectric.buildActivity(Pocket.class, intent(broken)).setup()) {
                Pocket phone = controller.get();
                assertEquals(360, phone.getResources().getConfiguration().screenWidthDp);
                phone.draft.setText("Shopping");
                controller.pause().stop();
                boolean backgrounded = phone.stopped && !phone.resumed;
                controller.restart().start().resume();
                String task = phone.draft.getText().toString();
                assertTrue(backgrounded && phone.resumed);
                assertEquals(broken ? "Empty" : "Shopping", task);
                System.out.printf("%nPOCKET phone %b %b %b %s%n", broken, backgrounded, phone.resumed, task);
            }
        }
    }

    @Test public void brokenTablet() { rotate(true); }
    @Test public void repairedTablet() { rotate(false); }

    private void rotate(boolean broken) {
        RuntimeEnvironment.setQualifiers("sw800dp-w800dp-h1200dp-port-mdpi");
        try (var controller = Robolectric.buildActivity(Pocket.class, intent(broken)).setup()) {
            Pocket before = controller.get();
            before.layoutList();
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
            Pocket after = controller.get();
            assertNotSame(before, after);
            after.layoutList();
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
