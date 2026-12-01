"""Casos de Windows para el hook guardián (PowerShell, cmd y Git Bash). Uso: python3 probar-guardia-windows.py
Se pueden correr en cualquier sistema: solo simulan el aviso que manda Claude Code."""
import os
import json,subprocess,sys
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cmd=json.load(open(os.path.join(RAIZ,'hooks','hooks.json')))["hooks"]["PreToolUse"][0]["hooks"][0]["command"].replace("${CLAUDE_PLUGIN_ROOT}", RAIZ)
casos=[
 ("PowerShell","Remove-Item -Recurse -Force C:\\","deny"),
 ("PowerShell","Remove-Item C:\\Users -Recurse -Force","deny"),
 ("PowerShell","rm -r -fo $HOME","deny"),
 ("PowerShell","Remove-Item -Recurse -Force $env:USERPROFILE","deny"),
 ("PowerShell","cmd /c rd /s /q C:\\","deny"),
 ("PowerShell","Format-Volume -DriveLetter D","deny"),
 ("PowerShell","format D: /q","deny"),
 ("PowerShell","diskpart","ask"),
 ("PowerShell","Remove-Item -Recurse -Force .\\node_modules","allow"),
 ("PowerShell","Remove-Item -Recurse C:\\Users\\yo\\proyectos\\app\\dist","allow"),
 ("PowerShell","Get-ChildItem C:\\ -Recurse","allow"),
 ("PowerShell","git status","allow"),
 ("PowerShell","git push --force origin main","ask"),
 ("PowerShell","npm run format","allow"),
 ("Bash","rm -rf /c/","deny"),
 ("Bash","rm -rf /c/Users","deny"),
 ("Bash","rm -rf /c/Users/yo/proyectos/app/node_modules","allow"),
 ("Bash","rm -rf ./dist","allow"),
 ("Bash","rd /s /q C:\\","deny"),
]
ok=0
for herr,c,esp in casos:
    p=json.dumps({"hook_event_name":"PreToolUse","tool_name":herr,"cwd":"/tmp","tool_input":{"command":c}})
    r=subprocess.run(["sh","-c",cmd],input=p,capture_output=True,text=True)
    got="allow"
    if r.stdout.strip(): got=json.loads(r.stdout)["hookSpecificOutput"]["permissionDecision"]
    bien = got==esp and r.returncode==0
    ok+=bien
    if not bien: print("FALLA",herr,repr(c),"esperado",esp,"obtuve",got,r.returncode,r.stderr[:100])
print(f"{ok}/{len(casos)} casos de Windows pasan")
sys.exit(0 if ok==len(casos) else 1)
