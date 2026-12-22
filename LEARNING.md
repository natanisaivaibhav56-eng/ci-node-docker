# Learning container CI with this repo

The Python repo taught the basics (triggers, jobs, steps, matrix, cache). This repo adds
what most real pipelines do next: **package the app as a Docker image, prove it works,
check it for vulnerabilities, and publish it.**

## 1. CI vs CD in this pipeline

| Stage | Question it answers | Runs on PRs? | Runs on `main`? |
|---|---|---|---|
| `test` | Does the code work? | Yes | Yes |
| Build image | Does it package? | Yes | Yes |
| Smoke test | Does the container actually start? | Yes | Yes |
| Trivy scan | Is the image safe enough to ship? | Yes | Yes |
| Push to GHCR | Make the image available to deploy | **No** | Yes |

Everything up to the scan is **Continuous Integration**. Pushing a versioned image to a
registry is the first step of **Continuous Delivery**: it gives a deploy tool (Argo CD,
ECS, Kubernetes) a tested artifact to run.

## 2. New concepts in `ci.yml`

1. **`npm ci` vs `npm install`.** `npm ci` installs exactly what `package-lock.json` lists and
   fails if the lockfile and `package.json` disagree. CI should be reproducible, so always use `npm ci`.
2. **Job-level `permissions`.** The `test` job can only read code. Only `build-scan-push`
   gets `packages: write`, because only it pushes an image. Give each job the least it needs.
3. **`GITHUB_TOKEN`.** GitHub creates a short-lived token for every run. It is used to log in to
   `ghcr.io`, so you don't need to create or store any password.
4. **`docker/metadata-action`.** Works out the image tags for you:
   - `sha-<short commit>` on every build, so every image can be traced to a commit.
   - `latest` only on the default branch (`enable={{is_default_branch}}`).
5. **Build once, then test and scan the same image.** `load: true` keeps the built image on
   the runner, so the smoke test and Trivy check exactly what will be pushed.
6. **Build cache (`type=gha`).** Docker layers are cached in GitHub Actions, so unchanged layers
   are reused and later builds are much faster.
7. **Smoke test.** Unit tests passing doesn't prove the container starts. This step runs it and
   calls `/health`. It catches mistakes like a wrong `CMD`, a missing file or a wrong port.
8. **Security gate (Trivy).** It scans OS packages and libraries in the image for known CVEs.
   `exit-code: 1` with `severity: CRITICAL,HIGH` fails the build, and `ignore-unfixed: true`
   only blocks on problems that have a fix available.
9. **`if: github.event_name != 'pull_request'`.** PRs (including from forks) never push images.
   Only reviewed code that reached `main` gets published.

## 3. The Dockerfile

- **Multi-stage build.** Stage 1 installs dependencies. Stage 2 copies only what is needed to
  run, so build tools don't end up in the final image.
- **npm removed from the runtime image.** It is only needed to install packages, not to run
  the app. Removing it makes the image smaller with fewer things to scan.
- **`USER node`.** The app doesn't run as root, so a compromise does less damage.
- **`apk upgrade`.** Installs OS security fixes released after the base image was published.
- **`HEALTHCHECK`.** Docker and orchestrators can tell whether the app is healthy. It uses
  Node's built-in `fetch` instead of busybox `wget` (see section 4).
- **`.dockerignore`.** Keeps `.git`, tests and docs out of the image.

## 4. A real security-gate failure (this happened on this repo)

The first full run of this pipeline **failed at the Trivy scan**:

```
Total: 3 (HIGH: 3, CRITICAL: 0)
busybox  CVE-2026-124747  HIGH  installed 1.38.0-r9  fixed 1.38.0-r12
        heap buffer overflow in wget
```

Tests and the smoke test were green, so the app itself was fine. The problem was in the
**base image** (`node:22-alpine`): Alpine had already released a fixed busybox, but the official
Node image hadn't been rebuilt with it yet. The image was never pushed, which is the point of a gate.

The fix, which is what you would do at work:

1. **Patch at build time.** `RUN apk upgrade --no-cache` pulls in the fixed busybox.
2. **Remove the need for the vulnerable tool.** The `HEALTHCHECK` used busybox `wget`, so it
   now uses Node's `fetch` instead.
3. **Don't just raise the threshold or ignore the CVE.** Ignoring (`.trivyignore`) is only
   acceptable when the vulnerable code can't be reached and there is no fix, and it should be
   written down with a reason.

One catch: Docker layer caching can keep an old `apk upgrade` layer. Teams usually also rebuild
images on a schedule (for example a nightly `schedule:` trigger with caching off) so new fixes are
picked up even when the code hasn't changed.

## 5. Exercises

1. **Green run.** Push to `main`. After it finishes, find the image under the repo's **Packages**.
2. **PR behaviour.** Open a PR with any small change. Confirm that the **Push image** step is
   *skipped*, while test, build, smoke test and scan still run.
3. **Break the container, not the code.** In the `Dockerfile`, change the `CMD` to
   `["node", "src/missing.js"]`. Tests stay green but the **smoke test fails**. This is why
   smoke tests exist.
4. **Trigger the security gate.** Change both `FROM node:22-alpine` lines to an old image such
   as `node:16-alpine`. Trivy should find HIGH or CRITICAL CVEs and fail the build. Revert afterwards.
5. **Watch the cache.** Run the workflow twice without changes and compare the time of the
   **Build image** step.
6. **Pull and run your image.**
   `docker run -p 8080:8080 ghcr.io/natanisaivaibhav56-eng/ci-node-docker:latest`
   then open `http://localhost:8080/version`. It shows the commit SHA of the build.
7. **Add a Node version.** Add `24` to the test matrix.

## 6. Interview questions you can now answer

- Why build the image once and then test and scan that same image?
- What does a smoke test catch that unit tests miss?
- How do you stop pull requests from publishing images?
- How do you tag images so you can trace them back to a commit?
- What is `GITHUB_TOKEN`, and why prefer it to a stored password?
- What is a multi-stage Dockerfile, and why run as a non-root user?
- Your scan fails on a CVE in the base image. What do you do?
