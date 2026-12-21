# נקודות — family points tracker

Zero dependencies. Node 22.13+ (built-in SQLite). Data lives in `data/nekudot.db` on your Mac mini.

## Run

```bash
npm run build        # first time / after UI changes: installs web/ deps and builds into public/
npm start            # http://localhost:3410
```

## Frontend (React + Vite + Tailwind v4 + shadcn/ui + Motion)

Source is in `web/`; `npm run build` there writes the static app into `public/`, which the server serves.

```bash
cd web && npm install
npm run build        # rebuild public/ after any UI change
npm run dev          # hot-reload UI on :5173, proxies /api to the running server on :3410
```

After a server-side change: `launchctl kickstart -k gui/$(id -u)/com.nekudot`.

**First run:** open `http://localhost:3410` *on the Mac itself* and choose a passcode (setup is refused when the request arrives through the tunnel). Then both phones log in with that passcode.

## Cloudflare Tunnel

Add an ingress rule to your existing `~/.cloudflared/config.yml`:

```yaml
ingress:
  - hostname: nekudot.YOURDOMAIN.com
    service: http://localhost:3410
  - service: http_status:404
```

```bash
cloudflared tunnel route dns <TUNNEL_NAME> nekudot.YOURDOMAIN.com
```

Strongly recommended: add a **Cloudflare Access** policy (Zero Trust → Access → Applications) allowing only you and your wife's emails. That puts a login in front of the app, and the in-app passcode is a second layer.

## Keep it running (launchd)

Save as `~/Library/LaunchAgents/com.nekudot.plist` (fix the node path with `which node`):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.nekudot</string>
  <key>WorkingDirectory</key><string>/Users/ruslanelishaev/Desktop/projects/nekudot</string>
  <key>ProgramArguments</key><array><string>/usr/local/bin/node</string><string>server.js</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
</dict></plist>
```

```bash
launchctl load ~/Library/LaunchAgents/com.nekudot.plist
```

## Install on the phones

Open the URL in Safari → Share → **Add to Home Screen**.

## Notes

- Settings tab: kids (name, emoji, color, goal, reward), behaviors and point values (negative allowed), app name, passcode, JSON backup.
- Redeeming a reward resets that child's points to 0 (logged in history).
- The server binds to `127.0.0.1` only. Set `HOST=0.0.0.0` to allow LAN access.
- Backup: `data/nekudot.db` (or the in-app JSON export). Keep FileVault on for encryption at rest.
- Tests: `npm test`.
