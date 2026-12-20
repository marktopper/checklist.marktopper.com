[Setup]
AppId={#SampleId}
AppName=Pocket Checklist Sample
AppVersion={#Build}
DefaultDirName={localappdata}\{#SampleId}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
UsePreviousAppDir=no
OutputDir=.
OutputBaseFilename=setup-{#Build}
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
[Files]
Source: "Pocket.exe"; DestDir: "{app}"; Flags: ignoreversion
