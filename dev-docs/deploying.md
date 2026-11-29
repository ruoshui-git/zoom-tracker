# Deploying

| Firebase target | When it deploys | Channel |
| --- | --- | --- |
| `www` | Push to `main` with changes in `www/` or shared deployment files, or a manual run of **Deploy public sites** | Live |
| `docs` | Push to `main` with changes in `docs/` or shared deployment files, or a manual run of **Deploy public sites** | Live |
| `www`, `docs` | Same-repository pull request with changes to the relevant site or shared deployment files. The workflow comments with each site's preview URL. Previews never include the desktop downloads. | Preview, expires seven days after the latest deploy |
| `app` | Push to `production`, or a manual run of **Deploy Zoom App** on `production`. The workflow runs the root tests before building. | Live |
| `install-api` and Cloud Functions | Run `pnpm deploy:functions` from the repository root when these services are ready to release. | Live |

A manual run of **Deploy public sites** deploys only from `main`; on any other branch its jobs are skipped. Shared deployment files include the root package manifest, workspace and lockfile, Firebase Hosting configuration, the relevant workflow, and the desktop downloads action.

## Release the Zoom App

After the checks pass on `main`, fetch and fast-forward your local `main` to the checked commit. From the repository root, run:

```bash
git push origin main:production
```

Check the **Deploy Zoom App** run in GitHub Actions for the deployment result.

## One-time setup

1. From the repository root, run `firebase init hosting:github` for Firebase project `zoom-tracker-backend` and GitHub repository `ruoshui-git/zoom-tracker`. This creates the deployment service account and stores its JSON key in the repository secret `FIREBASE_SERVICE_ACCOUNT_ZOOM_TRACKER_BACKEND`. Delete the workflow files the wizard generates, such as `.github/workflows/firebase-hosting-*.yml`.
2. From Git Bash or another shell that supports input redirection, store the full contents of the local `firebase.config.js` in GitHub Actions. The app workflow writes this file on the runner.

   ```bash
   gh secret set FIREBASE_WEB_CONFIG_JS < firebase.config.js
   ```

3. Create a private GitHub repository named `ruoshui-git/attendflow-downloads`. Create a release with tag `desktop-downloads` and attach the desktop ZIP as a release asset. Keep the filename used in `https://www.attendflow.org/downloads/<file>.zip` so Zoom reviewers can use the same link.
4. Create a fine-grained personal access token restricted to `ruoshui-git/attendflow-downloads` with **Contents: Read-only**. Store it as the `DOWNLOADS_REPO_TOKEN` Actions secret in `ruoshui-git/zoom-tracker`. Set the release tag from the `zoom-tracker` repository:

   ```bash
   gh variable set DESKTOP_DOWNLOADS_RELEASE --body desktop-downloads
   gh variable set DESKTOP_DOWNLOADS_FILES --body AttendFlowDesktop-0.1.0-x64.zip
   ```

   `DESKTOP_DOWNLOADS_FILES` lists (space-separated) the files that must be served, such as
   the zip named in the Zoom review test plan; the deploy fails if one is missing.
   `scripts/publish-download.ps1` in the AttendFlow Desktop repository builds the zip,
   uploads it to the release and starts this workflow.

Once the release tag is set, each live website deployment restores the release ZIPs before building. **An unset `DESKTOP_DOWNLOADS_RELEASE` fails the live `www` deploy**, so a deploy can never silently remove the reviewer download; set it to `none` to deploy without downloads on purpose. A live deploy replaces the site's files, so configure the release before deploying any version that must serve the reviewer ZIP. After updating the release assets, manually run **Deploy public sites** to publish the updated ZIPs.

## Roll back Hosting

In Firebase Console, open `zoom-tracker-backend` and go to **Hosting**. Select the affected site, find the previous working version in **Release history**, and choose **Rollback**.
