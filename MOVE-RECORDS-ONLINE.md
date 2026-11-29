# Moving your records from the Mac to Railway (one time)

## 1. Update the code on GitHub
1. Open your `sadina` repo on github.com. Click **Add file** > **Upload files**.
2. Open this new unzipped folder in Finder, select everything (Command+A), drag it onto the page, and click **Commit changes**.
   Files with the same name are replaced. Railway rebuilds by itself (2–3 minutes).

## 2. Switch moving-in on
In Railway, open the sadina service, then **Variables** > **New Variable**: name `ALLOW_IMPORT`, value `1`. Click **Add**, then **Deploy** if it asks.

## 3. Make the zip on the Mac
1. In the Terminal window where SaDina runs, press **Control+C** to stop it. **Don't start it again** after this,
   or anything recorded on the Mac from now on won't be in the online copy.
2. In Finder, press **Shift+Command+H**, right-click **SaDina-data** and choose **Compress "SaDina-data"**.
   You get **SaDina-data.zip** in your home folder.
   Only the records, receipts, photos and voice notes are taken from it. Your .env file is ignored.

## 4. Upload it
1. Open your Railway address and sign in as the admin (the online password you set on Railway).
2. In the same browser, go to the address with `/import.html` on the end, for example
   `https://sadina-production.up.railway.app/import.html`
3. Choose **SaDina-data.zip**, click **Upload and move in**, and confirm.
4. When it says **Done**, SaDina restarts with your records (about a minute). If it doesn't come back, click **Restart** on the service in Railway.

## 5. Check, then finish
1. Sign in with your **Mac** name and password. The online password from Railway no longer applies, because your Mac's people list has replaced it.
   Your old PIN was shared in a chat, so if SaDina asks you to set a new password, do it straight away. If it doesn't ask, change your password in Settings.
2. Check that people, records and a few receipt photos are all there.
3. In Railway **Variables**, delete `ALLOW_IMPORT` so nobody can replace the data again.
4. Now you can invite staff to the online address, and stop using the Mac copy.

The online data from before the move isn't deleted. It's kept on the Railway disk in a folder named `data-before-import-...`.
Your Mac's SaDina-data folder and the iCloud copy stay as they are, as a backup.
