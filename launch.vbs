Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)

' Check if port 5177 is already listening; if not, start Vite server silently
WshShell.Run "cmd /c netstat -ano | findstr :5177 >nul || start /b npm run dev", 0, False

WScript.Sleep 1500

' Open in Firefox when installed, otherwise fall back to system default browser
firefoxPath = "C:\Program Files\Mozilla Firefox\firefox.exe"
If fso.FileExists(firefoxPath) Then
  WshShell.Run """" & firefoxPath & """ ""http://localhost:5177""", 0, False
Else
  WshShell.Run "cmd /c start """" ""http://localhost:5177""", 0, False
End If
