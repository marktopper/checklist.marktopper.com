package invalid.pocket;

import android.app.Activity;
import android.os.Bundle;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class Pocket extends Activity {
    EditText draft;
    TextView selected;
    ScrollView list;
    boolean stopped, resumed;
    int anchor, recreations, stops;
    TextView status;

    void updateStatus() {
        String mode = broken() ? "Broken" : "Repaired";
        status.setText(mode + " · recreated " + recreations + " · stops " + stops + " · " + list.getScrollY() + " px");
    }

    boolean broken() { return getPackageName().endsWith(".broken"); }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout notes = new LinearLayout(this);
        notes.setOrientation(LinearLayout.VERTICAL);
        selected = new TextView(this);
        draft = new EditText(this);
        draft.setHint("Synthetic draft");
        draft.setImportantForAutofill(EditText.IMPORTANT_FOR_AUTOFILL_NO);
        draft.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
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
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        recreations = state == null ? 0 : state.getInt("recreations") + 1;
        status = new TextView(this);
        updateStatus();
        list.setOnScrollChangeListener((v,x,y,oldX,oldY) -> updateStatus());
        root.addView(status);
        root.addView(list, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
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
        state.putInt("recreations", recreations);
        if (broken()) return;
        state.putString("note", selected.getText().toString());
        state.putString("draft", draft.getText().toString());
        state.putInt("anchor", list.getScrollY());
    }

    @Override protected void onStop() {
        super.onStop();
        stops++;
        stopped = true;
        resumed = false;
        if (broken()) draft.setText("Empty");
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        updateStatus();
    }

}
