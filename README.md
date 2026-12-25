# Dimitrios Devliotis

Personal portfolio at [azzurre.github.io](https://azzurre.github.io/). Serve this directory on a static HTTP server. All browser assets are checked in.

## Editing

- Edit the introduction, case studies, experience and contact links in `index.html`.
- The public CV lives in `assets/resume.pdf` and the social image in `assets/preview.png`.
- `assets/site.js` handles navigation, case studies and preferences. The page pause button saves its setting. Visitors who prefer reduced motion get still artwork.

## GitHub activity

`assets/github-data.js` checks Azzurre’s public repositories on load, then every five minutes while visible. It reuses recent browser data and requests fresh default-branch history for changed repositories. A visitor can also refresh manually. The commit total includes all contributors and merges in the selected repositories. Forks may share history with their upstream repositories.

`assets/repositories.js` displays, sorts and filters these results. `assets/repo-snapshot.js` provides a public fallback when GitHub is unreachable. No credentials are used. After a rate limit the feed waits until GitHub allows another request.

## Motion

`assets/guide.js` moves the articulated hand between section anchors and responds to pointer and focus changes. WebGL 2 renders the rig in real time. The WebP files in `assets/hand` are alternate poses for browsers without WebGL. The code layer, blue sculpture and reading progress are in `codefield.js`, `sculpture.js` and `story.js`.

To change the 3D model, edit `tools/rig.js`. Only changes to that file require rebuilding the checked-in bundle. From the project directory, run

```sh
npm install --no-save --package-lock=false three@0.188.0 esbuild@0.28.2
npx esbuild tools/rig.js --bundle --minify --format=iife --global-name=HandRig --outfile=assets/rig.min.js
```

The local Inter font and Three.js are distributed under the licenses in `assets/inter-LICENSE.txt` and `assets/three-LICENSE.txt`.
