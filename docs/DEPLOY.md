# Deploying ED Log to GitHub Pages

One-time setup. After this, every push to `main` builds, tests and deploys automatically.

1. Install the GitHub command-line tool (Terminal):
   `brew install gh`
2. Log in:
   `gh auth login` → choose **GitHub.com** → **HTTPS** → **Yes** (authenticate Git) →
   **Login with a web browser** → copy the 8-character code → press Enter → paste the code in the
   browser page that opens → **Authorize**.
3. Create the public repo (code only, never patient data) without pushing yet:
   `gh repo create ed-log --public --source ~/Developer/ed-log --remote origin`
4. Turn on Pages: open https://github.com/manavhuman/ed-log/settings/pages →
   **Build and deployment** → **Source** → choose **GitHub Actions**. (Nothing else to set.)
5. Push:
   `git -C ~/Developer/ed-log push -u origin main`
6. Open https://github.com/manavhuman/ed-log/actions and wait for the green tick (about 2 minutes).
   The app is then live at https://manavhuman.github.io/ed-log/

If step 5 ran before step 4 and the workflow failed: do step 4, then on the Actions page open the
failed run → **Re-run all jobs**.
