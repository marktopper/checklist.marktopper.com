using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

#if BASELINE
[assembly: AssemblyVersion("1.0.0.0")]
#else
[assembly: AssemblyVersion("1.1.0.0")]
#endif

class Pocket {
    [STAThread]
    static void Main(string[] args) {
        string profile = Environment.GetEnvironmentVariable("POCKET_TEST_HOME");
        Directory.CreateDirectory(profile);
        string file = Path.Combine(profile, "theme.txt");
        string theme = File.Exists(file) ? File.ReadAllText(file) : "default";
#if BROKEN
        theme = "default";
#endif
        using (var window = new Form()) {
            window.Text = "Notes";
            var picker = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
            picker.Items.AddRange(new string[] { "default", "blue" });
            picker.SelectedItem = theme;
            picker.SelectedIndexChanged += delegate { File.WriteAllText(file, picker.Text); };
            window.Controls.Add(picker);
            window.Shown += delegate {
                if (args.Length == 1 && args[0] == "save") picker.SelectedItem = "blue";
                if (!window.Visible || !picker.Visible || !picker.Enabled) throw new Exception("Unavailable UI");
                Console.WriteLine("{0}|{1}|{2}|{3}", window.Text, picker.Text,
                    Assembly.GetExecutingAssembly().GetName().Version.ToString(2),
                    Environment.Is64BitProcess ? "x64" : "x86");
                window.Close();
            };
            Application.Run(window);
        }
    }
}
