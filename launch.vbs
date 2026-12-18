Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = appDir

Function IsServerReady()
  On Error Resume Next
  Dim http
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 400, 400, 400, 400
  http.Open "GET", "http://localhost:5177/api/mpv-status", False
  http.Send
  IsServerReady = (Err.Number = 0 And http.Status = 200)
  Err.Clear
End Function

' Start Vite server silently if not responding yet, then wait until ready (max ~15s)
If Not IsServerReady() Then
  WshShell.Run "cmd /c cd /d """ & appDir & """ && npm run dev", 0, False
  For i = 1 To 50
    WScript.Sleep 300
    If IsServerReady() Then Exit For
  Next
End If

' Open in Firefox when installed, otherwise fall back to system default browser
firefoxPath = "C:\Program Files\Mozilla Firefox\firefox.exe"
If fso.FileExists(firefoxPath) Then
  WshShell.Run """" & firefoxPath & """ ""http://localhost:5177""", 0, False
Else
  WshShell.Run "cmd /c start """" ""http://localhost:5177""", 0, False
End If
