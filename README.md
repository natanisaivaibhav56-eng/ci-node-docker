# ci-node-docker

![Node Docker CI](https://github.com/natanisaivaibhav56-eng/ci-node-docker/actions/workflows/ci.yml/badge.svg)

A tiny Node.js API used to learn a **build → test → scan → ship** container pipeline with GitHub Actions.

| Endpoint | Example | Response |
|---|---|---|
| `GET /health` | `/health` | `{"status": "ok"}` |
| `GET /version` | `/version` | `{"version": "<git sha>"}` |
| `GET /slugify` | `/slugify?text=Build Test Ship` | `{"slug": "build-test-ship"}` |

## Run it locally

```bash
npm ci
npm test                   # run tests
npm start                  # http://localhost:8080

docker build -t ci-node-docker .
docker run -p 8080:8080 ci-node-docker
```

## The pipeline

```
push / pull request
        │
        ▼
┌──────────────────┐     ┌──────────────────────────────────────────────────────────┐
│ test (Node 20,22)│ ──► │ build image → smoke test → Trivy scan → push to ghcr.io* │
└──────────────────┘     └──────────────────────────────────────────────────────────┘
                                                   * only on push to main, never on PRs
```

After a push to `main`, the image appears under **Packages** on the repository page:
`ghcr.io/natanisaivaibhav56-eng/ci-node-docker:latest`

See [LEARNING.md](LEARNING.md) for how it works and hands-on exercises.
