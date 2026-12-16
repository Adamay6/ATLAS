Option Explicit
Dim shell, fs, folder, chrome, file, port, profile, i, http, ready, cmd
Set shell=CreateObject("WScript.Shell")
Set fs=CreateObject("Scripting.FileSystemObject")
folder=fs.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory=folder
file="index.html"
port="4179"
If fs.FileExists("ATLAS.html") Then
  file="ATLAS.html"
  port="4178"
End If
profile=""
If WScript.Arguments.Count>0 Then
  If WScript.Arguments(0)="Profile 1" Then profile=" --profile-directory=""Profile 1"""
End If
On Error Resume Next
shell.Run "node.exe server.mjs --desktop",0,False
If Err.Number<>0 Then
  Err.Clear
  shell.Run """" & folder & "\" & file & """",1,False
  WScript.Quit
End If
Set http=CreateObject("WinHttp.WinHttpRequest.5.1")
ready=False
For i=1 To 30
  WScript.Sleep 180
  Err.Clear
  http.Open "HEAD","http://127.0.0.1:" & port & "/",False
  http.SetProxy 1
  http.SetTimeouts 200,200,300,300
  http.Send
  If Err.Number=0 Then
    If http.GetResponseHeader("X-Atlas-Local")="2" And Err.Number=0 Then ready=True
  End If
  If ready Then Exit For
Next
If Not ready Then
  If WScript.Arguments.Count>0 Then
    If WScript.Arguments(0)="--check" Then WScript.Quit 1
  End If
  MsgBox "Fermez le serveur ATLAS precedent ou verifiez Node.js, puis relancez ATLAS.",48,"ATLAS"
  WScript.Quit
End If
chrome=shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"
If Not fs.FileExists(chrome) Then chrome=shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Google\Chrome\Application\chrome.exe"
cmd="http://127.0.0.1:" & port & "/"
If WScript.Arguments.Count>0 Then
  If WScript.Arguments(0)="--check" Then WScript.Quit 0
End If
If fs.FileExists(chrome) Then cmd="""" & chrome & """" & profile & " --app=" & cmd
shell.Run cmd,1,False
